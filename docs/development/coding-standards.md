# Coding Standards

## General

- TypeScript in **strict mode**. Avoid `any`, unsafe casts, and blanket lint
  suppressions.
- Prefer explicit types and validated external inputs.
- Keep modules cohesive and small enough to test.
- Add comments for important architectural decisions, not obvious code.
- Record significant choices as ADRs in `docs/architecture/architectural-decisions/`.

## Layering

- Domain code (`src/server/domain`) depends only on `@hawya/shared`.
- Application code (`src/server/application`) depends on domain and shared, and
  defines ports. It never imports infrastructure or frameworks.
- Infrastructure (`src/server/infrastructure`) implements ports.
- Feature modules (`src/modules`) group schemas, services, components, and
  actions for a capability.
- Presentation (`src/app`, `src/components`) depends on modules and components.

The architecture test enforces the domain and application rules.

## Validation

- Validate all external input with Zod at the boundary.
- Never trust data from the client, a provider, or a queue without validation.

## Naming

- Files and directories: `kebab-case`.
- Components: `PascalCase`.
- Schemas: `*Schema` for the Zod schema, `*` for the inferred type.
- Services: `*Service`, ports: `*Port`, adapters: `*Adapter`.

## Imports

- Use the `@/` alias for app-internal imports.
- Use relative imports only within a module.
- Keep server-only code out of client bundles. Use `server-only` where
  appropriate and never import server modules from client components.

## UI

- Use the primitives in `src/components/ui` (shadcn-style, hand-rolled).
- Every interactive surface needs loading, empty, success, and error states.
- Do not create placeholder buttons that appear functional but do nothing.
- Build responsive, accessible interfaces.

## Git

- One logical change per commit.
- Write concise commit messages in the conventional-commit style.
- Never commit secrets, `.env` files, or production credentials.
