# Supabase seed

`seed.sql` is a local-development seed. It creates a demo workspace for the
first signed-in user and is safe to run repeatedly.

Run it with the Supabase CLI:

```bash
supabase db reset        # applies migrations, then seed
# or
supabase db push         # apply migrations only
psql "$DATABASE_URL" -f supabase/seed/seed.sql
```

Production data is created through the application, not through seeds.
