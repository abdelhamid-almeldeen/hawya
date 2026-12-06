-- RLS & Migration Verification Suite for Hawya V1.
-- Run inside a transaction against a local Supabase Postgres instance; rolls back at end.

begin;

do $$
declare
  _owner_id uuid := '11111111-1111-4111-8111-111111111111';
  _member_id uuid := '22222222-2222-4222-8222-222222222222';
  _viewer_id uuid := '33333333-3333-4333-8333-333333333333';
  _outsider_id uuid := '44444444-4444-4444-8444-444444444444';
  _ws1 uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  _ws2 uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  _auth_ws uuid;
  _kit_id uuid;
  _updated_at timestamptz;
  _count integer;
begin
  -- 1. Verify auth.users -> profiles trigger
  insert into auth.users (id, email, raw_user_meta_data)
  values
    (_owner_id, 'owner@example.com', '{"full_name": "Owner User"}'::jsonb),
    (_member_id, 'member@example.com', '{"full_name": "Member User"}'::jsonb),
    (_viewer_id, 'viewer@example.com', '{"full_name": "Viewer User"}'::jsonb),
    (_outsider_id, 'outsider@example.com', '{"full_name": "Outsider User"}'::jsonb);

  select count(*) into _count
  from public.profiles
  where id in (_owner_id, _member_id, _viewer_id, _outsider_id);
  if _count <> 4 then
    raise exception 'Expected 4 auto-created profiles, got %', _count;
  end if;

  -- 2. Verify workspaces -> workspace_members owner bootstrap trigger
  insert into public.workspaces (id, name, slug, owner_id)
  values
    (_ws1, 'Workspace One', 'ws-one', _owner_id),
    (_ws2, 'Workspace Two', 'ws-two', _outsider_id);

  if not exists (
    select 1 from public.workspace_members
    where workspace_id = _ws1 and user_id = _owner_id and role = 'owner'
  ) then
    raise exception 'Owner was not automatically added to workspace_members';
  end if;

  -- Add member and viewer to ws1
  insert into public.workspace_members (workspace_id, user_id, role)
  values
    (_ws1, _member_id, 'member'),
    (_ws1, _viewer_id, 'viewer');

  -- 3. Verify workspace-scoped idempotency_key allows same key across distinct workspaces
  insert into public.generations (workspace_id, capability, prompt, idempotency_key, correlation_id)
  values
    (_ws1, 'image_generation', 'Prompt A', 'shared-key', 'corr-1'),
    (_ws2, 'image_generation', 'Prompt B', 'shared-key', 'corr-2');

  -- 4. Verify private brand-assets bucket exists and is not public
  if not exists (
    select 1 from storage.buckets where id = 'brand-assets' and public = false
  ) then
    raise exception 'brand-assets bucket must exist and be private';
  end if;

  -- 5. Verify viewer cannot insert brand_kits under RLS
  perform set_config('request.jwt.claim.sub', _viewer_id::text, true);
  perform set_config('role', 'authenticated', true);
  begin
    insert into public.brand_kits (workspace_id, name, heading_font, body_font)
    values (_ws1, 'Viewer Kit', 'Inter', 'Inter');
    raise exception 'Viewer should not be allowed to insert brand_kits';
  exception when insufficient_privilege then
    null;
  end;

  -- 6. Verify member can insert brand_kits but cannot insert provider_connections
  perform set_config('request.jwt.claim.sub', _member_id::text, true);
  insert into public.brand_kits (workspace_id, name, heading_font, body_font)
  values (_ws1, 'Member Kit', 'Inter', 'Merriweather')
  returning id into _kit_id;

  begin
    insert into public.provider_connections (workspace_id, provider, label, secret_ref, capabilities)
    values (_ws1, 'openai', 'Member Key', 'enc:v1:abc', array['image_generation']::public.provider_capability[]);
    raise exception 'Member should not be allowed to insert provider_connections';
  exception when insufficient_privilege then
    null;
  end;

  -- 7. Verify cross-workspace denial
  select count(*) into _count from public.workspaces where id = _ws2;
  if _count <> 0 then
    raise exception 'Cross-workspace read should return 0 rows';
  end if;

  -- 8. Verify storage prefix isolation helper and storage.objects RLS
  if public.storage_workspace_id(_ws1::text || '/asset-1/logo.png') <> _ws1 then
    raise exception 'storage_workspace_id did not extract valid workspace uuid';
  end if;
  if public.storage_workspace_id('not-a-uuid/asset-1/logo.png') is not null then
    raise exception 'storage_workspace_id must return null for non-uuid prefix';
  end if;

  -- Viewer cannot insert into storage.objects
  perform set_config('request.jwt.claim.sub', _viewer_id::text, true);
  begin
    insert into storage.objects (bucket_id, name)
    values ('brand-assets', _ws1::text || '/asset-v/logo.png');
    raise exception 'Viewer should not be allowed to insert storage objects';
  exception when insufficient_privilege then
    null;
  end;

  -- Member cannot insert into another workspace prefix
  perform set_config('request.jwt.claim.sub', _member_id::text, true);
  begin
    insert into storage.objects (bucket_id, name)
    values ('brand-assets', _ws2::text || '/asset-x/logo.png');
    raise exception 'Member should not be allowed to write into another workspace storage prefix';
  exception when insufficient_privilege then
    null;
  end;

  -- 8b. Verify authenticated user can create a workspace with RETURNING * and become owner
  perform set_config('request.jwt.claim.sub', _owner_id::text, true);
  insert into public.workspaces (name, slug, owner_id)
  values ('Auth Created WS', 'auth-created-ws', _owner_id)
  returning id into _auth_ws;
  if _auth_ws is null or not exists (
    select 1 from public.workspace_members
    where workspace_id = _auth_ws and user_id = _owner_id and role = 'owner'
  ) then
    raise exception 'Authenticated workspace creation failed or did not bootstrap owner membership';
  end if;

  -- Verify updated_at trigger resets timestamp back to now() on update inside the transaction
  update public.brand_kits set updated_at = now() - interval '1 hour' where id = _kit_id;
  update public.brand_kits set name = 'Member Kit Updated' where id = _kit_id;
  select updated_at into _updated_at from public.brand_kits where id = _kit_id;
  if _updated_at <= now() - interval '30 minutes' then
    raise exception 'updated_at trigger did not maintain timestamp on update';
  end if;

  -- 9. Verify record_audit_event RPC works for member and rejects outsider
  perform public.record_audit_event(_ws1, 'brand_kit.created', 'brand_kit', _kit_id, '{}'::jsonb);
  perform set_config('request.jwt.claim.sub', _outsider_id::text, true);
  begin
    perform public.record_audit_event(_ws1, 'brand_kit.created', 'brand_kit', _kit_id, '{}'::jsonb);
    raise exception 'Outsider should not be allowed to record audit event in ws1';
  exception when insufficient_privilege then
    null;
  end;
end;
$$;

rollback;
