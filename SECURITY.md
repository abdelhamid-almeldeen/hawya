# Security Policy

## Supported versions

Hawya is pre-launch. Only the `main` branch is supported with security updates.

## Reporting a vulnerability

**Do not open a public issue for security vulnerabilities.**

Report privately through GitHub's private vulnerability reporting on this
repository, or contact the maintainers directly. Include:

- A description of the issue and its impact.
- Steps to reproduce or a proof of concept.
- Any affected versions or configurations.

We aim to acknowledge reports within 3 business days.

## Scope

In scope:

- Authentication, authorization, and workspace isolation.
- Handling of provider credentials and secrets.
- Input validation and injection vectors.
- Storage and file-access controls.

Out of scope:

- Third-party provider security (Supabase, AI vendors).
- Issues requiring physical access to a user's device.

## Secure development practices

- Supabase Row Level Security for tenant isolation.
- Provider credentials stored as encrypted references only.
- Zod validation of all external input.
- Structured, redacting logging.
- Rate limiting and audit events.
- No secrets in the repository (see `.env.example` for placeholders).

See the [Security Design](docs/architecture/security.md) for details.

## Hall of fame

Researchers who report valid vulnerabilities will be acknowledged here (with
their consent).
