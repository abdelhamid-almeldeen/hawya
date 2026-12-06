# Scope — V1

V1 is the smallest shippable product that delivers the core value: a small
business can set up a brand, describe what they want, connect their own AI
provider, and get on-brand static marketing graphics.

## In scope

| Capability | Status |
| --- | --- |
| Repository and architecture foundation | Implemented |
| Provider-agnostic AI contracts and registry | Implemented (contracts + in-memory adapter) |
| Supabase schema with RLS | Implemented (V1 tables) |
| Runnable Next.js app | Implemented |
| Brand kits (colors, typography, tone of voice) | Scaffolded (schemas + service) |
| Brand asset upload (private storage) | Scaffolded (storage port + validation) |
| Structured creative briefs | Scaffolded (schemas + validation + prompt rendering) |
| Provider connections | Scaffolded (schemas + service + secret boundary) |
| Static image generation | Scaffolded (use case + status rules) |
| Deterministic composition | Scaffolded (layout engine) |
| Projects and design versions | Scaffolded (schemas + service) |
| Platform export | Scaffolded (dimensions + validation) |
| Authentication | Scaffolded (Supabase adapter + server actions) |

"Scaffolded" means the boundary, schemas, and logic exist and are tested, but
the end-to-end UI flow is not yet complete.

## Out of scope for V1

- Subscriptions, billing, and usage entitlements.
- Teams, invitations, and approval workflows.
- Campaigns and batch generation.
- Templates.
- Social publishing and scheduling.
- Analytics.
- Video generation.
- Localization and RTL.
- Public API.

These are planned in `docs/architecture/extension-points.md`.

## Definition of done for V1

1. A user can sign up and create a workspace.
2. A user can create a brand kit and upload brand assets.
3. A user can create a creative brief and see validation feedback.
4. A user can register a provider connection and see it validated.
5. A user can request an image generation and see its status and history.
6. A user can compose a design deterministically and export it at platform
   dimensions.
7. All of the above are covered by tests and protected by RLS.
