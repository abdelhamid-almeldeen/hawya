# Architecture Overview

## Summary

Hawya is a **modular monolith**: a single Next.js application with clearly
separated domain boundaries. It is not a microservices system, and it does not
need Kubernetes or a distributed datastore at this stage. The boundaries are
designed so that individual modules can later be extracted into services if and
only if a concrete scaling or team-ownership need justifies it.

## Guiding principles

1. **Domain logic is pure.** Business rules live in `src/server/domain` and
   depend only on `@hawya/shared`. They never import Supabase, an AI vendor SDK,
   React, or Next.js.
2. **Application use cases orchestrate.** `src/server/application` contains use
   cases and port interfaces. It depends on domain types and on abstractions,
   never on concrete infrastructure.
3. **Infrastructure is swappable.** `src/server/infrastructure` holds adapters
   for Supabase, AI providers, storage, email, payments, and monitoring. Each
   adapter implements a port defined in the application layer.
4. **Feature modules are the delivery unit.** `src/modules/*` group the schemas,
   services, components, and actions for a business capability. Modules depend
   on the server layers; the server layers do not depend on modules.
5. **Validation at the boundary.** All external input is validated with Zod
   before it reaches application or domain code.
6. **Security is structural.** Row Level Security, workspace isolation, secret
   references, and redacted logging are built in, not bolted on.

## Layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| Presentation | `src/app`, `src/components` | Routes, pages, UI primitives |
| Feature modules | `src/modules/*` | Schemas, services, components, actions per capability |
| Application | `src/server/application` | Use cases and port interfaces |
| Domain | `src/server/domain` | Entities, value objects, domain errors, status rules |
| Infrastructure | `src/server/infrastructure` | Supabase, AI providers, storage, email, payments, monitoring |
| Security | `src/server/security` | Authorization, workspace isolation, secrets, audit, rate limiting |
| Observability | `src/server/observability` | Structured logging, correlation IDs |
| Jobs | `src/server/jobs` | Background job types and the in-process queue |
| Shared | `packages/shared` | Zod schemas, types, constants, error codes |

## Dependency direction

```
app / components
   ↓
modules
   ↓
application  ──depends on──▶  domain
   ↓                            ↑
infrastructure ──implements── ports (application)
```

- `domain` imports only `@hawya/shared`.
- `application` imports `domain` and `@hawya/shared`.
- `infrastructure` implements `application` ports.
- `modules` import `application`, `domain`, and `infrastructure` types.
- `app` imports `modules` and `components`.

The architecture test (`tests/architecture/boundaries.test.ts`) enforces the
domain and application rules automatically.

## Request flow (example: generation)

1. A Server Action or route handler validates input with a Zod schema.
2. A module service authorizes the caller against the workspace.
3. The application use case selects a provider adapter through the registry,
   checks capability support, and enforces idempotency.
4. The adapter translates the normalized request into a vendor call and maps the
   result back to a normalized shape.
5. The use case records the generation and enqueues a background job.
6. Errors are translated to public error codes at the boundary; internals are
   logged in redacted form only.

## What is intentionally not built

- Microservices, service mesh, Kubernetes.
- A real message queue (the scaffold uses an in-process queue behind a port).
- Payment SDKs, video SDKs, and social-publishing SDKs.
- Placeholder UI that appears functional but does nothing.

See `docs/architecture/extension-points.md` for the planned boundaries for these.
