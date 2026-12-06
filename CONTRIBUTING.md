# Contributing

Thanks for contributing to Hawya. This guide keeps the codebase coherent and
the architecture intact.

## Getting started

1. Read the [Architecture Overview](docs/architecture/overview.md) and
   [Coding Standards](docs/development/coding-standards.md).
2. Set up the project with [Local Setup](docs/development/local-setup.md).
3. Run `./scripts/verify.sh` to confirm a clean baseline.

## Making changes

1. Create a branch from `main`.
2. Make one logical change per commit.
3. Validate external input with Zod at the boundary.
4. Add or update tests:
   - Unit tests for domain rules and pure services.
   - Integration tests for use cases (use in-memory adapters).
   - Component tests for UI.
5. Run `./scripts/verify.sh` and ensure everything passes.
6. Open a pull request.

## Architectural rules

These are enforced by `tests/architecture/boundaries.test.ts` and by review:

- Domain code (`src/server/domain`) must not import infrastructure, Supabase,
  Next.js, or React.
- Application code (`src/server/application`) must not import infrastructure,
  Supabase, Next.js, or React.
- Infrastructure implements application ports; it does not contain business
  logic.
- Feature modules depend on the server layers, never the reverse.

## Commit style

Use conventional commits:

```
feat: add brand asset upload
fix: correct generation status transition
docs: update provider adapter guide
test: cover composition validation
chore: initialize repository foundation
```

## Code review

Reviewers check:

- Correctness and test coverage.
- Adherence to the layering rules.
- Security implications (auth, isolation, secrets, validation).
- Honest scope: no placeholder functionality presented as complete.

## Reporting issues

Open a GitHub issue. For security reports, see [SECURITY.md](SECURITY.md).
