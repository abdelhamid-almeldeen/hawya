# Security Design

Security is a first-class architectural requirement. This document describes
the patterns the codebase enforces. The migration
(`supabase/migrations/20261016000000_init_v1.sql`) implements the database
controls.

## Authentication and sessions

- Identity is delegated to **Supabase Auth**. The application never stores
  passwords.
- Sessions are read from cookies via the RLS-scoped server client
  (`createSupabaseServerClient`).
- The service-role client is restricted to trusted server-side operations and
  is never exposed to the browser.

## Authorization

- **Server-side authorization on every protected operation.** A module service
  resolves the caller's workspace role before acting.
- **Workspace-level data isolation.** Every tenant table carries `workspace_id`.
- **Supabase Row Level Security.** Policies restrict all access to workspace
  members. RLS is the primary enforcement mechanism; the application adds
  `assertWorkspaceAccess` as defense in depth.
- Role hierarchy: `viewer < member < admin < owner`. Helpers in
  `src/server/security/authorization.ts` encode the policy.

## Storage

- Brand assets live in a **private** Supabase Storage bucket.
- Access is granted only through **short-lived signed URLs** created by the
  `StoragePort`. The anon key alone cannot read or list objects.
- Uploads are validated for size and content type before a signed upload URL is
  issued.

## Provider credentials

- Raw API keys are **never** stored in application tables, logs, browser
  storage, URLs, or analytics events.
- The application stores only a `secret_ref` returned by `SecretsPort.encrypt`.
- The production `SecretsPort` implementation must use a managed KMS or a
  dedicated secrets store. The scaffold ships a clearly-labeled, non-secure
  development adapter that is disabled in production.
- Credentials are masked in the UI and redacted in logs.

## Input validation and rate limiting

- All external input is validated with **Zod** at the boundary.
- Sensitive endpoints are rate-limited. The scaffold uses an in-memory limiter
  (`InMemoryRateLimiter`); multi-instance deployments move this to a shared
  store behind the same interface.

## Error handling and logging

- Errors are translated to public error codes at the boundary. Provider
  internals are never exposed to clients.
- Logging is structured and **redacting**: sensitive keys are replaced with
  `[redacted]` before output.

## Audit events

Security-relevant operations (connection created/removed, generation requested,
role changed, export performed, etc.) are recorded as `audit_events` and/or
emitted through the audit port.

## Environment validation

Environment variables are validated with Zod at the execution boundary
(`src/server/config/env.ts`). The build never requires real infrastructure
credentials.

## Account and data deletion

- Deleting a workspace cascades to all of its data.
- Deleting an auth user cascades to the profile.
- Provider connections can be disconnected and their secret references deleted
  explicitly.

## What is scaffolded now

RLS policies, workspace isolation helpers, the secrets boundary, the audit
port, the rate limiter, redacted logging, and Zod validation. What is **not**
claimed: a production KMS integration, a production email provider, or a
production queue. Those are documented extension points.
