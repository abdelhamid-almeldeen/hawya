# Feature modules

Each module is a feature slice. A module owns:

- `schemas/` — Zod schemas that validate every external input at the boundary.
- `services/` — application services, ports, and in-memory implementations for tests.
- `components/` — React components (client or server) when the feature has UI.
- `actions/` — Next.js Server Actions for form-driven mutations.
- `index.ts` — public barrel.

## Convention

- Validate with Zod at the boundary; never trust external input.
- Services depend on port interfaces, not on Supabase, AI vendors, or React.
- In-memory repositories are first-class: they are used by tests and local
  development, and are never presented as production persistence.
- Components receive typed props; they do not fetch data directly.

## V1 modules

`auth`, `workspaces`, `brands`, `creative-briefs`, `ai-providers`, `generations`,
`composition`, `projects`, `assets`.

## Deferred modules

The following are intentionally **not** implemented. They are documented in
`docs/architecture/extension-points.md` and represented by contracts and ADRs,
not by empty directories:

- `templates`
- `campaigns`
- `billing`
- `teams`
- `publishing`
- `analytics`

Do not add placeholder modules for these until their milestone is approved.
