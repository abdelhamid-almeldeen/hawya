-- Hawya V1 initial schema.
--
-- Scope: brand setup, structured creative briefs, provider connections, static
-- image generation, deterministic composition, project history, and export.
-- Deferred domains (templates, campaigns, billing, teams, publishing,
-- analytics) are intentionally NOT created here; see docs/architecture/data-model.md.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enum types
-- ---------------------------------------------------------------------------
create type public.workspace_role as enum ('owner', 'admin', 'member', 'viewer');
create type public.project_status as enum ('draft', 'in_progress', 'ready', 'archived');
create type public.generation_status as enum (
  'pending', 'queued', 'running', 'succeeded', 'failed', 'canceled', 'unknown'
);
create type public.provider_capability as enum (
  'text', 'image_generation', 'image_editing', 'reference_understanding', 'video_generation'
);
create type public.provider_kind as enum (
  'openai', 'anthropic', 'google', 'replicate', 'fal', 'stability', 'other'
);
create type public.asset_kind as enum (
  'logo', 'product_image', 'reference_image', 'generated_image', 'font'
);
create type public.platform as enum (
  'instagram_post', 'instagram_story', 'instagram_reel',
  'facebook_post', 'facebook_story',
  'x_post', 'linkedin_post', 'pinterest_pin', 'tiktok_video'
);

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Workspaces and membership
-- ---------------------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.workspace_role not null default 'member',
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Brand management
-- ---------------------------------------------------------------------------
create table public.brand_kits (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  primary_color text check (primary_color ~ '^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$'),
  secondary_color text check (secondary_color ~ '^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$'),
  accent_color text check (accent_color ~ '^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$'),
  tone_of_voice text,
  guidelines text check (char_length(guidelines) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.brand_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  brand_kit_id uuid references public.brand_kits (id) on delete set null,
  kind public.asset_kind not null,
  storage_path text not null check (char_length(storage_path) between 1 and 1024),
  file_name text not null check (char_length(file_name) between 1 and 255),
  content_type text not null check (char_length(content_type) between 1 and 120),
  byte_size integer not null check (byte_size >= 0),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- AI provider connections
-- ---------------------------------------------------------------------------
create table public.provider_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  provider public.provider_kind not null,
  label text not null check (char_length(label) between 1 and 120),
  -- Reference to an encrypted secret (KMS/Vault). NEVER store a raw API key.
  secret_ref text not null check (char_length(secret_ref) between 1 and 256),
  capabilities public.provider_capability[] not null default '{}',
  model text,
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Creative briefs
-- ---------------------------------------------------------------------------
create table public.creative_briefs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  brand_kit_id uuid references public.brand_kits (id) on delete set null,
  title text not null check (char_length(title) between 1 and 160),
  objective text,
  audience text,
  offer text,
  platform public.platform not null,
  aspect_ratio text,
  language text not null default 'en',
  headline text,
  call_to_action text,
  visual_direction text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Projects and design versions
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  brand_kit_id uuid references public.brand_kits (id) on delete set null,
  brief_id uuid references public.creative_briefs (id) on delete set null,
  name text not null check (char_length(name) between 1 and 160),
  status public.project_status not null default 'draft',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.design_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  background_asset_id uuid references public.brand_assets (id) on delete set null,
  composition jsonb not null default '{}'::jsonb,
  version integer not null check (version > 0),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (project_id, version)
);

-- ---------------------------------------------------------------------------
-- Generations
-- ---------------------------------------------------------------------------
create table public.generations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  provider_connection_id uuid references public.provider_connections (id) on delete set null,
  capability public.provider_capability not null,
  status public.generation_status not null default 'pending',
  prompt text not null check (char_length(prompt) between 1 and 4000),
  negative_prompt text,
  parameters jsonb not null default '{}'::jsonb,
  provider_request_id text,
  output_asset_id uuid references public.brand_assets (id) on delete set null,
  error jsonb,
  idempotency_key text not null unique,
  correlation_id text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Audit events
-- ---------------------------------------------------------------------------
create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(action) between 1 and 120),
  target_type text not null check (char_length(target_type) between 1 and 120),
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index workspaces_owner_idx on public.workspaces (owner_id);
create index workspace_members_user_idx on public.workspace_members (user_id);
create index brand_kits_workspace_idx on public.brand_kits (workspace_id);
create index brand_assets_workspace_idx on public.brand_assets (workspace_id);
create index provider_connections_workspace_idx on public.provider_connections (workspace_id);
create index creative_briefs_workspace_idx on public.creative_briefs (workspace_id);
create index projects_workspace_idx on public.projects (workspace_id);
create index design_versions_project_idx on public.design_versions (project_id);
create index generations_workspace_idx on public.generations (workspace_id);
create index generations_status_idx on public.generations (status);
create index audit_events_workspace_idx on public.audit_events (workspace_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.brand_kits enable row level security;
alter table public.brand_assets enable row level security;
alter table public.provider_connections enable row level security;
alter table public.creative_briefs enable row level security;
alter table public.projects enable row level security;
alter table public.design_versions enable row level security;
alter table public.generations enable row level security;
alter table public.audit_events enable row level security;

-- Security-definer helpers with a pinned search_path.
create or replace function public.is_workspace_member(_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = _workspace_id and user_id = auth.uid()
  );
$$;

create or replace function public.has_workspace_role(_workspace_id uuid, _role public.workspace_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = _workspace_id and user_id = auth.uid() and role = _role
  );
$$;

-- Profiles: users can read and update only their own row.
create policy profiles_select_own on public.profiles
  for select using (id = auth.uid());
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Workspaces: members can read; only the owner can create/update/delete.
create policy workspaces_select_member on public.workspaces
  for select using (public.is_workspace_member(id));
create policy workspaces_insert_owner on public.workspaces
  for insert with check (owner_id = auth.uid());
create policy workspaces_update_owner on public.workspaces
  for update using (public.has_workspace_role(id, 'owner'));
create policy workspaces_delete_owner on public.workspaces
  for delete using (public.has_workspace_role(id, 'owner'));

-- Membership: members can read; owners can manage.
create policy members_select_member on public.workspace_members
  for select using (public.is_workspace_member(workspace_id));
create policy members_insert_owner on public.workspace_members
  for insert with check (public.has_workspace_role(workspace_id, 'owner'));
create policy members_update_owner on public.workspace_members
  for update using (public.has_workspace_role(workspace_id, 'owner'));
create policy members_delete_owner on public.workspace_members
  for delete using (public.has_workspace_role(workspace_id, 'owner'));

-- Workspace-scoped resources: any member can read/write within the workspace.
create policy brand_kits_member on public.brand_kits
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));
create policy brand_assets_member on public.brand_assets
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));
create policy provider_connections_member on public.provider_connections
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));
create policy creative_briefs_member on public.creative_briefs
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));
create policy projects_member on public.projects
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));
create policy design_versions_member on public.design_versions
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));
create policy generations_member on public.generations
  for all using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));
create policy audit_events_member on public.audit_events
  for select using (public.is_workspace_member(workspace_id));
