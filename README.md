# Hawya

**AI-powered brand content workspace for small businesses.**

Hawya helps small businesses create consistent, on-brand marketing content with
AI — without requiring professional design skills or prompt-engineering
expertise.

> This repository is the **foundation** of Hawya. It contains a documented,
> scalable architecture and a runnable Next.js application. Many product
> capabilities are scaffolded (contracts, schemas, and logic) but not yet wired
> into complete UI flows. See [Scope — V1](docs/product/scope-v1.md) and the
> [Roadmap](docs/product/roadmap.md).

## What is implemented

- Modular monolith with clean domain / application / infrastructure boundaries.
- Provider-agnostic AI adapter contracts, registry, and error taxonomy.
- Supabase schema with Row Level Security for the V1 data model.
- Runnable Next.js app: marketing site, auth, dashboard, and a health API.
- Zod validation, structured redacting logging, correlation IDs, rate limiting,
  and a secrets boundary.
- Unit, integration, and architecture tests — all passing.

## Stack

| Concern         | Choice                                     |
| --------------- | ------------------------------------------ |
| Framework       | Next.js (App Router) + TypeScript (strict) |
| Package manager | npm (workspaces)                           |
| Deployment      | Vercel                                     |
| Database        | PostgreSQL via Supabase                    |
| Auth            | Supabase Auth                              |
| Storage         | Supabase Storage (private bucket)          |
| Styling         | Tailwind CSS                               |
| UI              | shadcn-style primitives (hand-rolled)      |
| Validation      | Zod                                        |
| Testing         | Vitest                                     |
| CI              | GitHub Actions                             |
| AI              | Provider-agnostic server-side adapters     |
| Payments        | Deferred                                   |

## Prerequisites

- Node.js `>=20.9.0` (Node 22 recommended)
- npm

## Install

```bash
npm ci
```

## Environment

```bash
cp .env.example .env.local
```

Fill in real values for Supabase and your AI providers. The app runs locally
without Supabase using a stub auth service.

## Develop

```bash
npm run dev
```

Open `http://localhost:3000`.

## Test and build

```bash
npm run test        # unit + integration + architecture tests
npm run typecheck   # strict TypeScript
npm run lint        # ESLint
npm run build       # production build
npm run verify      # all of the above, in order
```

## Repository structure

```
apps/web/            # Next.js application
  src/app/           # routes (marketing, auth, dashboard, api)
  src/modules/       # feature modules (V1)
  src/server/        # application, domain, infrastructure, security, jobs
  src/components/    # ui, layout, shared
  src/lib/           # utils, constants, errors
  tests/             # unit, integration, architecture, fixtures
packages/shared/     # @hawya/shared (schemas, types, constants, errors)
packages/config/     # @hawya/config (tsconfig base)
supabase/            # migrations, seed, config
docs/                # product, architecture, development, operations
```

See [Directory Structure](docs/architecture/directory-structure.md) for details
and documented deviations.

## Security

- Supabase Row Level Security enforces workspace isolation.
- Provider credentials are stored as encrypted references, never raw keys.
- All external input is validated with Zod.
- Logs are structured and redacting.
- Rate limiting and audit events are built in.

Read the [Security Design](docs/architecture/security.md) and
[SECURITY.md](SECURITY.md).

## Deployment

The app deploys to Vercel. Preview deployments are created automatically for
pull requests. See [Deployment](docs/development/deployment.md).

## Documentation

- [Product Vision](docs/product/vision.md)
- [Roadmap](docs/product/roadmap.md)
- [Scope — V1](docs/product/scope-v1.md)
- [Architecture Overview](docs/architecture/overview.md)
- [Directory Structure](docs/architecture/directory-structure.md)
- [Provider Adapters](docs/architecture/provider-adapters.md)
- [Data Model](docs/architecture/data-model.md)
- [Security Design](docs/architecture/security.md)
- [Extension Points](docs/architecture/extension-points.md)
- [ADRs](docs/architecture/architectural-decisions/README.md)
- [Local Setup](docs/development/local-setup.md)
- [Coding Standards](docs/development/coding-standards.md)
- [Testing](docs/development/testing.md)
- [Deployment](docs/development/deployment.md)
- [Monitoring](docs/operations/monitoring.md)
- [Incident Response](docs/operations/incident-response.md)
- [Backups and Recovery](docs/operations/backups-and-recovery.md)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).
