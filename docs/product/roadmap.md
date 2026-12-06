# Roadmap

The roadmap is organized by milestone. Each milestone is a shippable increment.
Items are **planned**, not built, unless explicitly marked as part of V1.

## V1 — Foundation and core generation (active)

- [x] Repository, architecture, and documentation foundation.
- [x] Modular monolith with clean domain/application/infrastructure boundaries.
- [x] Provider-agnostic AI adapter contracts and registry.
- [x] Supabase schema with Row Level Security for the V1 data model.
- [x] Runnable Next.js app (marketing, auth, dashboard, health API).
- [ ] Brand setup UI (brand kits, colors, typography, tone of voice).
- [ ] Brand asset upload with private storage and signed URLs.
- [ ] Structured creative brief flow.
- [ ] Provider connection UI (register, validate, disconnect).
- [ ] Static image generation with normalized status and history.
- [ ] Deterministic composition and version history.
- [ ] Project and asset management.
- [ ] Platform-specific export.

## V2 — Collaboration and campaigns

- [ ] Teams, invitations, and roles.
- [ ] Approval workflows and comments.
- [ ] Campaign briefs and batch generation.
- [ ] Reusable templates.
- [ ] Durable background queue.

## V3 — Monetization and reach

- [ ] Subscription billing and usage entitlements.
- [ ] Social publishing and scheduling.
- [ ] Creative analytics.
- [ ] Video generation.
- [ ] Localization and RTL support.
- [ ] Public API and third-party integrations.

## How priorities are set

A milestone is promoted from "planned" to "active" only when there is an
approved feature requirement. Deferred capabilities are represented by
contracts and documentation, never by placeholder UI.
