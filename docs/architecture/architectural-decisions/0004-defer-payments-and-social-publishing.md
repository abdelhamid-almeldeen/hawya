# ADR-0004: Defer payments and social publishing

- Status: Accepted
- Date: 2026-10-17

## Context

The product roadmap includes subscriptions, entitlements, and social publishing.
These are significant integrations with external vendors and business/compliance
implications.

## Decision

**Defer** payments and social publishing until eligibility, regional support,
and business requirements are verified. No payment SDK, video SDK, or social API
is installed. The codebase defines only the ports (`BillingPort`) and documents
the integration boundaries in `docs/architecture/extension-points.md`.

## Consequences

- **Positive:** no premature dependency, no compliance surface before the
  business is ready, and a clean boundary to integrate against later.
- **Negative:** billing-gated features cannot ship until this is revisited.
- **Rule:** do not add payment, video, or social SDKs until an approved feature
  requires them.
