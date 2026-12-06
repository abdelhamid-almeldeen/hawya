# Local Setup

## Prerequisites

- Node.js `>=20.9.0` (Node 22 recommended).
- npm (bundled with Node).
- The Supabase CLI (optional, for local Postgres/Storage) — or use a hosted
  Supabase project.

## Install

```bash
npm ci
```

This installs all workspaces (`apps/web`, `packages/shared`, `packages/config`)
and writes `package-lock.json`.

## Environment

Copy the template and fill in values:

```bash
cp .env.example .env.local
```

For local development without Supabase, the app runs with a stub auth service
and no database. To enable Supabase, set:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPAB_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
SECRET_ENCRYPTION_KEY_ID=<kms-or-vault-key-id>
```

## Run

```bash
npm run dev
```

The app is available at `http://localhost:3000`.

- `/` — marketing site
- `/login` — sign in
- `/dashboard` — app shell
- `/api/health` — health check

## Database (optional)

If you have the Supabase CLI and a local project:

```bash
supabase start
supabase db reset   # applies migrations and the local seed
```

Or apply migrations to a hosted project:

```bash
supabase db push
```

## Verify

```bash
./scripts/verify.sh
```

Runs format check, lint, typecheck, tests, and a production build.
