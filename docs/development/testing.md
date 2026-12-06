# Testing

## Runner

Vitest is the single test runner for the app and the shared package.

```bash
npm run test                 # all workspaces
npm run test --workspace apps/web
npm run test --workspace packages/shared
```

## Layout

```
apps/web/tests/
├── unit/          # pure logic: schemas, services, security helpers
├── integration/   # use cases composed with in-memory adapters
├── architecture/  # boundary enforcement (domain/application purity)
├── fixtures/      # shared test data and fakes
└── setup.ts       # jest-dom setup
packages/shared/tests/
└── schemas.test.ts
```

## Conventions

- **Unit tests** cover domain rules and pure services. They must not touch the
  network, the database, or the filesystem.
- **Integration tests** compose use cases with in-memory adapters
  (`InMemoryQueue`, `InMemoryProviderAdapter`, in-memory repositories) to verify
  orchestration without external infrastructure.
- **Architecture tests** scan source files and fail if domain or application
  code imports infrastructure or framework packages.
- **Component tests** use `@testing-library/react` in jsdom.

## Writing tests

- Name test files `*.test.ts` (or `*.test.tsx` for components).
- Use `describe`/`it` and explicit assertions.
- Test the behavior, not the implementation.
- Cover error paths and edge cases, not just the happy path.

## Continuous testing

CI runs `npm run test` on every push and pull request. The build job runs the
production build. See `.github/workflows/ci.yml`.
