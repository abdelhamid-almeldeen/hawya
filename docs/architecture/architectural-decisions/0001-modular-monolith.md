# ADR-0001: Modular monolith with clean boundaries

- Status: Accepted
- Date: 2026-10-17

## Context

Hawya is a new product with a broad roadmap (brand setup, briefs, generation,
composition, projects, export, and later billing, publishing, analytics, and a
public API). The team is small and the product is pre-launch. We need an
architecture that can grow without a rewrite.

## Decision

Build a **modular monolith**: one Next.js application with clearly separated
domain boundaries, following pragmatic Clean Architecture. Do not introduce
microservices, Kubernetes, or distributed infrastructure at this stage.

Layers: presentation (`app`, `components`), feature modules (`modules`),
application use cases and ports (`server/application`), domain (`server/domain`),
infrastructure adapters (`server/infrastructure`), security, observability, and
jobs. Domain logic depends only on `@hawya/shared`.

## Consequences

- **Positive:** fast iteration, simple deployment (Vercel), low operational
  overhead, and boundaries that can be extracted later if needed.
- **Negative:** a single deployable means a fault in one module can affect the
  whole; this is mitigated by module isolation and the architecture tests.
- **Risk:** boundaries can erode over time. Mitigated by
  `tests/architecture/boundaries.test.ts`, which fails the build if domain or
  application code imports infrastructure or frameworks.
