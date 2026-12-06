# Extension Points

This document describes how major future capabilities will be integrated. Each
entry names the boundary, the dependencies, and the signals that justify
building it. **None of these are implemented now.**

## Multi-brand agency workspaces

- **Boundary:** `workspaces` module + `brand_kits`.
- **Change:** allow a workspace to own multiple brand kits and let a project
  select one. Already supported by the schema (`brand_kits` is per-workspace,
  `projects.brand_kit_id` is nullable).
- **Trigger:** an agency customer manages several brands.

## Collaboration and approval workflows

- **Boundary:** new `teams` module; `workspace_members` roles already exist.
- **Change:** invitations, comments, review states on `design_versions`.
- **Dependencies:** email port for invitations, audit port for review events.
- **Trigger:** customers request multi-user review.

## Campaign generation and batch processing

- **Boundary:** new `campaigns` module; `generations` and `jobs`.
- **Change:** a campaign briefs expands into many coordinated generations.
- **Dependencies:** a durable queue (replace `InMemoryQueue`), idempotency keys.
- **Trigger:** customers request batch content creation.

## Asynchronous jobs and queues

- **Boundary:** `src/server/jobs` + `QueuePort`.
- **Change:** replace `InMemoryQueue` with a durable broker (Postgres-backed
  queue, SQS, or a job runner). The port already isolates this.
- **Trigger:** multi-instance deployment or reliability requirements.

## Video generation

- **Boundary:** `ai-providers` + `infrastructure/ai/video/`.
- **Change:** add a `video_generation` capability and a provider adapter.
- **Dependencies:** a provider that supports video; export/rendering pipeline.
- **Trigger:** validated customer demand.

## Subscription billing and usage entitlements

- **Boundary:** new `billing` module + `BillingPort` (already defined in
  `infrastructure/payments`).
- **Change:** integrate a payment provider, enforce plan limits server-side.
- **Dependencies:** eligibility, regional support, and business verification.
- **Trigger:** the business is ready to charge. **No provider is selected yet.**

## Social publishing

- **Boundary:** new `publishing` module.
- **Change:** schedule and publish to supported social platforms.
- **Dependencies:** platform OAuth, a scheduler, and analytics.
- **Trigger:** customers request one-click publishing.

## Advanced image editing

- **Boundary:** `composition` + `infrastructure/ai/editing/`.
- **Change:** inpainting and element-level editing behind the `image_editing`
  capability.
- **Dependencies:** a provider that supports editing.
- **Trigger:** customers request precise edits.

## Localization and RTL support

- **Boundary:** `packages/shared` constants + UI components.
- **Change:** externalize strings, add RTL layout handling.
- **Trigger:** non-English or RTL-language customers.

## Creative analytics

- **Boundary:** new `analytics` module.
- **Change:** performance reporting for published content.
- **Dependencies:** publishing integrations and a metrics store.
- **Trigger:** customers request performance insights.

## Public APIs and third-party integrations

- **Boundary:** new `apps/api` or a dedicated route namespace.
- **Change:** versioned public API with OAuth/API-key auth.
- **Dependencies:** rate limiting, audit, and a versioning strategy.
- **Trigger:** partners request programmatic access.
