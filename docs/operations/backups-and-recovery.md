# Backups and Recovery

## Database

- **Supabase Postgres** includes automated backups (point-in-time recovery on
  paid plans). Verify the backup schedule in the Supabase dashboard.
- **Retention:** align with the business's recovery-point objective.
- **Restoration:** use Supabase's time-based restore to a new project, then
  promote it after validation.

## Storage

- Brand assets live in Supabase Storage. Enable versioning on the
  `brand-assets` bucket where appropriate.
- Deletion is cascading by design; ensure the application enforces soft-delete
  or confirmation before destructive operations.

## Secrets

- Provider credentials are stored as encrypted references. Back up the KMS/Vault
  configuration and key material according to your provider's procedures.
- Losing the encryption key material makes stored credentials unrecoverable;
  document the recovery procedure.

## Testing restores

- Periodically test a full restore into a scratch project.
- Verify that RLS policies and storage buckets are recreated correctly.

## Recovery runbook

1. Provision a new Supabase project.
2. Apply migrations: `supabase db push`.
3. Restore the latest backup.
4. Recreate the `brand-assets` bucket and storage configuration.
5. Update environment variables to point at the new project.
6. Verify with `curl /api/health` and a smoke test of sign-in and generation.
