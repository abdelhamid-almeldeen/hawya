# Data Model

The authoritative schema is `supabase/migrations/20261016000000_init_v1.sql`.
This document explains the design; the migration is the source of truth.

## Scope

The V1 migration creates the smallest set of tables required for the active
milestone: brand setup, structured briefs, provider connections, static image
generation, deterministic composition, project history, and export.

Deferred tables (templates, campaigns, subscriptions, teams, publishing,
analytics) are **not** created. They are planned in
`docs/architecture/extension-points.md`.

## Entities

| Table | Purpose | Owner | Deletion |
| --- | --- | --- | --- |
| `profiles` | Application user, linked to `auth.users` | user | cascade on auth user delete |
| `workspaces` | Top-level container | `owner_id` → profiles | restrict (reassign first) |
| `workspace_members` | Membership + role | workspace | cascade |
| `brand_kits` | Brand identity (colors, tone, guidelines) | workspace | cascade |
| `brand_assets` | Logos, product images, reference images, fonts, generated images | workspace | cascade |
| `provider_connections` | AI provider config + encrypted secret reference | workspace | cascade |
| `creative_briefs` | Structured content goals | workspace | cascade |
| `projects` | Project lifecycle | workspace | cascade |
| `design_versions` | Versioned compositions | project | cascade |
| `generations` | Generation requests, status, provider metadata | workspace | cascade |
| `audit_events` | Security-relevant events | workspace | cascade |

## Relationships

- `profiles.id` references `auth.users(id)` (one-to-one).
- `workspaces.owner_id` → `profiles.id`.
- `workspace_members` joins `workspaces` and `profiles` with a `role`.
- `brand_kits`, `brand_assets`, `provider_connections`, `creative_briefs`,
  `projects`, `generations`, `audit_events` all reference `workspaces`.
- `design_versions` references `projects` and optionally a background
  `brand_assets` row.
- `generations` optionally references `projects`, `provider_connections`, and
  an output `brand_assets` row.

## Workspace isolation

Every tenant-owned table carries a `workspace_id`. Row Level Security policies
restrict all access to members of that workspace. The application layer also
calls `assertWorkspaceAccess` for defense in depth.

## Indexing

Indexes exist on all `workspace_id` columns, on `workspace_members(user_id)`,
on `generations(status)`, and on `design_versions(project_id)`. Add further
indexes only when query patterns justify them.

## Credentials

`provider_connections.secret_ref` stores a **reference** to an encrypted
secret (KMS/Vault), never a raw API key. The application encrypts via the
`SecretsPort` before persisting and decrypts only at the moment of a provider
request.

## Deletion behavior

- Deleting a workspace cascades to all of its data.
- Deleting a brand kit sets `brand_kit_id` to null on briefs/projects and
  `brand_kit_id` to null on assets (assets are retained unless explicitly
  deleted).
- Deleting a provider connection sets `provider_connection_id` to null on
  generations (history is retained).
- Audit events are retained for the lifetime of the workspace.
