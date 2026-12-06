# Directory Structure

```
hawya/
├── apps/
│   └── web/                      # Next.js application (the only app)
│       ├── src/
│       │   ├── app/              # App Router routes
│       │   │   ├── (marketing)/  # Public marketing site (/)
│       │   │   ├── (auth)/       # Auth routes (/login)
│       │   │   ├── dashboard/    # Authenticated app shell (/dashboard)
│       │   │   └── api/          # Route handlers (/api/health)
│       │   ├── modules/          # Feature modules (V1)
│       │   ├── components/       # ui/, layout/, shared/
│       │   ├── lib/              # utils/, constants/, errors/
│       │   └── server/           # application, domain, infrastructure, security, jobs, observability, config
│       ├── tests/                # unit, integration, architecture, fixtures
│       ├── public/
│       ├── package.json
│       ├── next.config.ts
│       └── tsconfig.json
├── packages/
│   ├── shared/                   # @hawya/shared: Zod schemas, types, constants, error codes
│   └── config/                   # @hawya/config: shared tsconfig base
├── supabase/
│   ├── migrations/               # SQL migrations
│   ├── seed/                     # Local dev seed
│   └── config.toml
├── docs/                         # product, architecture, development, operations
├── tests/                        # (reserved) — tests live in apps/web/tests and packages/shared/tests
├── scripts/                      # verify.sh
├── .github/workflows/            # ci.yml, preview-checks.yml
├── .env.example
├── .gitignore
├── .editorconfig
├── .npmrc
├── .prettierrc.json
├── eslint.config.mjs
├── package.json
└── package-lock.json
```

## Notes and deviations from the target structure

- **Single test location.** The target structure listed both `apps/web/tests`
  and a root `tests/`. To avoid two runners and ambiguous ownership, all tests
  live in `apps/web/tests` (app) and `packages/shared/tests` (shared package).
  The root `tests/` directory is intentionally not created.
- **`packages/config` is not a runtime package.** It contains only
  `tsconfig.base.json`, consumed via `extends`. It has no build step and no
  scripts.
- **Deferred modules are documented, not scaffolded.** `templates`,
  `campaigns`, `billing`, `teams`, `publishing`, and `analytics` are described
  in `docs/architecture/extension-points.md` rather than created as empty
  directories.
- **Route groups.** `(marketing)` and `(auth)` are route groups. The dashboard
  uses a literal `dashboard/` segment because two route groups with a `page.tsx`
  would both resolve to `/` and conflict.
