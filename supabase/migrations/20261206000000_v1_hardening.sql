-- Hawya V1 foundation hardening migration.
--
-- Fixes onboarding & workspace owner bootstrap triggers, updated_at triggers,
-- brand kit typography columns, workspace-scoped generation idempotency,
-- widened secret_ref length for envelope encryption, role-aware RLS, safe
-- audit event RPC, and private `brand-assets` storage bucket + RLS policies.

-- ---------------------------------------------------------------------------
-- 1. Shared updated_at trigger function & triggers on mutable tables
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists workspaces_set_updated_at on public.workspaces;
create trigger workspaces_set_updated_at
  before update on public.workspaces
  for each row execute function public.set_updated_at();

drop trigger if exists brand_kits_set_updated_at on public.brand_kits;
create trigger brand_kits_set_updated_at
  before update on public.brand_kits
  for each row execute function public.set_updated_at();

drop trigger if exists provider_connections_set_updated_at on public.provider_connections;
create trigger provider_connections_set_updated_at
  before update on public.provider_connections
  for each row execute function public.set_updated_at();

drop trigger if exists creative_briefs_set_updated_at on public.creative_briefs;
create trigger creative_briefs_set_updated_at
  before update on public.creative_briefs
  for each row execute function public.set_updated_at();

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists generations_set_updated_at on public.generations;
create trigger generations_set_updated_at
  before update on public.generations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Auth user -> profile bootstrap trigger
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 3. Workspace -> owner membership bootstrap trigger
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_workspace()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.workspace_members (workspace_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (workspace_id, user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_workspace_created on public.workspaces;
create trigger on_workspace_created
  after insert on public.workspaces
  for each row execute function public.handle_new_workspace();

-- ---------------------------------------------------------------------------
-- 4. Brand kit typography columns
-- ---------------------------------------------------------------------------
alter table public.brand_kits
  add column if not exists heading_font text
    check (heading_font is null or char_length(heading_font) between 1 and 120),
  add column if not exists body_font text
    check (body_font is null or char_length(body_font) between 1 and 120),
  add column if not exists heading_font_asset_id uuid
    references public.brand_assets (id) on delete set null,
  add column if not exists body_font_asset_id uuid
    references public.brand_assets (id) on delete set null;

-- ---------------------------------------------------------------------------
-- 5. Widen provider_connections.secret_ref for AES-256-GCM envelope refs
-- ---------------------------------------------------------------------------
do $$
declare
  _constraint_name text;
begin
  for _constraint_name in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'provider_connections'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%secret_ref%'
  loop
    execute format('alter table public.provider_connections drop constraint %I', _constraint_name);
  end loop;
end;
$$;

alter table public.provider_connections
  add constraint provider_connections_secret_ref_check
  check (char_length(secret_ref) between 1 and 1024);

-- ---------------------------------------------------------------------------
-- 6. Workspace-scoped idempotency key on generations
-- ---------------------------------------------------------------------------
alter table public.generations
  drop constraint if exists generations_idempotency_key_key;

alter table public.generations
  drop constraint if exists generations_workspace_idempotency_key_unique;

alter table public.generations
  add constraint generations_workspace_idempotency_key_unique
  unique (workspace_id, idempotency_key);

-- ---------------------------------------------------------------------------
-- 7. Role-aware RLS helpers & policies
-- ---------------------------------------------------------------------------
create or replace function public.workspace_role_rank(_role public.workspace_role)
returns integer
language sql
immutable
as $$
  select case _role
    when 'viewer' then 0
    when 'member' then 1
    when 'admin' then 2
    when 'owner' then 3
  end;
$$;

create or replace function public.has_min_workspace_role(
  _workspace_id uuid,
  _min_role public.workspace_role
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members
    where workspace_id = _workspace_id
      and user_id = auth.uid()
      and public.workspace_role_rank(role) >= public.workspace_role_rank(_min_role)
  );
$$;

-- Allow workspace owners to read their newly inserted workspace during INSERT ... RETURNING *
-- before the AFTER INSERT bootstrap trigger inserts their workspace_members row.
drop policy if exists workspaces_select_member on public.workspaces;
create policy workspaces_select_member on public.workspaces
  for select using (owner_id = auth.uid() or public.is_workspace_member(id));

-- Replace broad "for all" policies on creative tables (viewer read-only, member+ write).
drop policy if exists brand_kits_member on public.brand_kits;
create policy brand_kits_select_member on public.brand_kits
  for select using (public.is_workspace_member(workspace_id));
create policy brand_kits_insert_member on public.brand_kits
  for insert with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy brand_kits_update_member on public.brand_kits
  for update
  using (public.has_min_workspace_role(workspace_id, 'member'))
  with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy brand_kits_delete_member on public.brand_kits
  for delete using (public.has_min_workspace_role(workspace_id, 'member'));

drop policy if exists brand_assets_member on public.brand_assets;
create policy brand_assets_select_member on public.brand_assets
  for select using (public.is_workspace_member(workspace_id));
create policy brand_assets_insert_member on public.brand_assets
  for insert with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy brand_assets_update_member on public.brand_assets
  for update
  using (public.has_min_workspace_role(workspace_id, 'member'))
  with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy brand_assets_delete_member on public.brand_assets
  for delete using (public.has_min_workspace_role(workspace_id, 'member'));

drop policy if exists creative_briefs_member on public.creative_briefs;
create policy creative_briefs_select_member on public.creative_briefs
  for select using (public.is_workspace_member(workspace_id));
create policy creative_briefs_insert_member on public.creative_briefs
  for insert with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy creative_briefs_update_member on public.creative_briefs
  for update
  using (public.has_min_workspace_role(workspace_id, 'member'))
  with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy creative_briefs_delete_member on public.creative_briefs
  for delete using (public.has_min_workspace_role(workspace_id, 'member'));

drop policy if exists projects_member on public.projects;
create policy projects_select_member on public.projects
  for select using (public.is_workspace_member(workspace_id));
create policy projects_insert_member on public.projects
  for insert with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy projects_update_member on public.projects
  for update
  using (public.has_min_workspace_role(workspace_id, 'member'))
  with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy projects_delete_member on public.projects
  for delete using (public.has_min_workspace_role(workspace_id, 'member'));

drop policy if exists design_versions_member on public.design_versions;
create policy design_versions_select_member on public.design_versions
  for select using (public.is_workspace_member(workspace_id));
create policy design_versions_insert_member on public.design_versions
  for insert with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy design_versions_update_member on public.design_versions
  for update
  using (public.has_min_workspace_role(workspace_id, 'member'))
  with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy design_versions_delete_member on public.design_versions
  for delete using (public.has_min_workspace_role(workspace_id, 'member'));

drop policy if exists generations_member on public.generations;
create policy generations_select_member on public.generations
  for select using (public.is_workspace_member(workspace_id));
create policy generations_insert_member on public.generations
  for insert with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy generations_update_member on public.generations
  for update
  using (public.has_min_workspace_role(workspace_id, 'member'))
  with check (public.has_min_workspace_role(workspace_id, 'member'));
create policy generations_delete_member on public.generations
  for delete using (public.has_min_workspace_role(workspace_id, 'member'));

-- Provider connections: members can view masked rows; only admin/owner can manage.
drop policy if exists provider_connections_member on public.provider_connections;
create policy provider_connections_select_member on public.provider_connections
  for select using (public.is_workspace_member(workspace_id));
create policy provider_connections_insert_admin on public.provider_connections
  for insert with check (public.has_min_workspace_role(workspace_id, 'admin'));
create policy provider_connections_update_admin on public.provider_connections
  for update
  using (public.has_min_workspace_role(workspace_id, 'admin'))
  with check (public.has_min_workspace_role(workspace_id, 'admin'));
create policy provider_connections_delete_admin on public.provider_connections
  for delete using (public.has_min_workspace_role(workspace_id, 'admin'));

-- Audit events: read-only for members; writes go exclusively through security-definer RPC.
create or replace function public.record_audit_event(
  _workspace_id uuid,
  _action text,
  _target_type text,
  _target_id uuid default null,
  _metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _event_id uuid;
begin
  if auth.uid() is null or not public.is_workspace_member(_workspace_id) then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  insert into public.audit_events (
    workspace_id,
    actor_id,
    action,
    target_type,
    target_id,
    metadata
  )
  values (
    _workspace_id,
    auth.uid(),
    _action,
    _target_type,
    _target_id,
    coalesce(_metadata, '{}'::jsonb)
  )
  returning id into _event_id;

  return _event_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Private `brand-assets` storage bucket & prefix-isolated RLS policies
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('brand-assets', 'brand-assets', false)
on conflict (id) do update set public = false;

create or replace function public.storage_workspace_id(object_name text)
returns uuid
language plpgsql
immutable
as $$
declare
  _prefix text;
begin
  _prefix := (storage.foldername(object_name))[1];
  if _prefix is null or _prefix !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return null;
  end if;
  return _prefix::uuid;
end;
$$;

drop policy if exists brand_assets_storage_select on storage.objects;
create policy brand_assets_storage_select on storage.objects
  for select
  using (
    bucket_id = 'brand-assets'
    and public.is_workspace_member(public.storage_workspace_id(name))
  );

drop policy if exists brand_assets_storage_insert on storage.objects;
create policy brand_assets_storage_insert on storage.objects
  for insert
  with check (
    bucket_id = 'brand-assets'
    and public.has_min_workspace_role(public.storage_workspace_id(name), 'member')
  );

drop policy if exists brand_assets_storage_update on storage.objects;
create policy brand_assets_storage_update on storage.objects
  for update
  using (
    bucket_id = 'brand-assets'
    and public.has_min_workspace_role(public.storage_workspace_id(name), 'member')
  )
  with check (
    bucket_id = 'brand-assets'
    and public.has_min_workspace_role(public.storage_workspace_id(name), 'member')
  );

drop policy if exists brand_assets_storage_delete on storage.objects;
create policy brand_assets_storage_delete on storage.objects
  for delete
  using (
    bucket_id = 'brand-assets'
    and public.has_min_workspace_role(public.storage_workspace_id(name), 'member')
  );
