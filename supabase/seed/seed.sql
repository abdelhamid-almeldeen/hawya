-- Local development seed.
--
-- Creates a demo workspace for the first signed-in user, if one does not
-- already exist. Safe to run multiple times. This seed is for local
-- development only; production data is created through the application.

do $$
declare
  target_user uuid;
begin
  select id into target_user from public.profiles order by created_at limit 1;

  if target_user is null then
    return;
  end if;

  if not exists (select 1 from public.workspaces where owner_id = target_user) then
    insert into public.workspaces (name, slug, owner_id)
    values ('Demo Workspace', 'demo-workspace', target_user);
  end if;
end $$;
