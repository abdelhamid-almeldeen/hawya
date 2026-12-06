# Deployment

## Target

Vercel. The app is a standard Next.js application; no special configuration is
required beyond environment variables.

## Environments

| Environment | Branch | Purpose |
| --- | --- | --- |
| Preview | Pull requests | Automatic preview deployments via Vercel Git integration |
| Production | `main` | Production deployment |

## Build

```bash
npm ci
npm run build
```

The build runs TypeScript type checking and lints as part of `next build`.

## Environment variables

Set these in the Vercel project settings (and locally in `.env.local`):

- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only)
- `SECRET_ENCRYPTION_KEY_ID` (server-only)
- `SENTRY_DSN` (optional)
- `STRUCTURED_LOGGING` (optional)

The build does **not** require real infrastructure credentials. Placeholders are
used in CI.

## Production checklist

Before deploying to production:

1. Set all required environment variables.
2. Run `supabase db push` to apply migrations.
3. Create the private `brand-assets` storage bucket.
4. Configure Supabase Auth (email provider, redirect URLs).
5. Set a real `SECRET_ENCRYPTION_KEY_ID` (KMS/Vault).
6. Enable Sentry and configure the DSN.
7. Replace the in-memory queue and rate limiter with production implementations.

## Rollback

Vercel keeps deployment history. Roll back to a previous deployment from the
Vercel dashboard. Database migrations should be reversible; write migrations
with a corresponding rollback in mind.
