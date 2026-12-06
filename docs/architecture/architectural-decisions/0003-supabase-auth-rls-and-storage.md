# ADR-0003: Supabase Auth, RLS, and private storage

- Status: Accepted
- Date: 2026-10-17

## Context

Hawya is a multi-tenant SaaS. It needs authentication, a database, and file
storage for brand assets. Tenants must be isolated from each other.

## Decision

Use **Supabase** for PostgreSQL, Auth, and Storage.

- **Auth:** Supabase Auth owns identity and sessions. The application never
  stores passwords.
- **Authorization:** Supabase **Row Level Security** is the primary enforcement
  mechanism. Every tenant table carries `workspace_id`, and policies restrict
  access to workspace members. The application adds `assertWorkspaceAccess`
  for defense in depth.
- **Storage:** brand assets live in a private bucket, accessed only through
  short-lived signed URLs.

## Consequences

- **Positive:** a fully managed stack with built-in auth and RLS; fast time to
  market; easy local development.
- **Positive:** RLS provides database-enforced tenant isolation that is hard to
  accidentally bypass.
- **Negative:** the product is coupled to Supabase. Mitigated by keeping
  Supabase access behind repository and port interfaces so a future migration
  is possible.
- **Rule:** never store raw provider secrets; store only encrypted references.
