# ADR-0005: Testing strategy — Vitest + architecture tests

- Status: Accepted
- Date: 2026-10-17

## Context

The codebase must stay correct as it grows. We need fast feedback on logic,
integration between layers, and architectural boundaries.

## Decision

Use **Vitest** as the single test runner for both the app and the shared
package. Three test categories:

1. **Unit tests** — pure domain rules, schemas, services, and security helpers.
2. **Integration tests** — use cases composed with in-memory adapters
   (repositories, queue, providers) to verify orchestration without external
   infrastructure.
3. **Architecture tests** — `tests/architecture/boundaries.test.ts` scans source
   files and fails if domain or application code imports infrastructure or
   framework packages.

Tests run in jsdom (so component tests work) with `server-only`/`client-only`
neutralized via aliases.

## Consequences

- **Positive:** one runner, fast feedback, no external services required for
  tests, and architectural drift is caught in CI.
- **Positive:** in-memory adapters are first-class and reused across tests.
- **Negative:** jsdom is slower than node for pure logic; acceptable at this
  scale.
- **Rule:** every new module ships with unit tests for its rules and an
  integration test for its primary use case.
