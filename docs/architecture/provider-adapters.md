# Provider Adapter Design

## Goal

The application must not depend on any specific AI vendor. Provider code is
isolated behind explicit interfaces so vendors can be added, removed, or
fallback-routed without touching business logic.

## Capability model

Providers are described by **capabilities**, not by vendor name:

| Capability | Meaning |
| --- | --- |
| `text` | Text generation and structured prompt assistance |
| `image_generation` | Generate a static image from a prompt |
| `image_editing` | Edit or inpaint an existing image |
| `reference_understanding` | Understand a reference image (logo, product) |
| `video_generation` | Generate video (later release) |

A provider connection declares the capabilities it supports. The application
checks `supports(capability)` before routing a request. Not every provider
supports every capability, and the design does not assume otherwise.

## Contracts

Defined in `src/server/domain/provider/types.ts` and `src/server/application/ports.ts`:

- `NormalizedImageRequest` / `NormalizedTextRequest` — provider-agnostic inputs.
- `ProviderResult` — normalized output (asset ids, text, usage, metadata).
- `ConnectionValidationResult` — outcome of validating a connection.
- `ProviderError` + `ProviderErrorCategory` — normalized error taxonomy.
- `ProviderPort` — the interface every adapter implements.

## Adapter responsibilities

An adapter (in `src/server/infrastructure/ai/`) must:

1. Translate a normalized request into a vendor request.
2. Enforce a timeout and a bounded retry policy.
3. Map the vendor response back to `ProviderResult`.
4. Map vendor errors to a `ProviderErrorCategory`.
5. Propagate a correlation id and provider request id for reconciliation.

## Error categories

`invalid_request`, `auth`, `rate_limit`, `timeout`, `capacity`,
`content_policy`, `unknown`. These are mapped to public error codes in
`src/server/infrastructure/ai/errors.ts`. Provider internals are never exposed
to clients.

## Idempotency and unknown completion states

- Every generation has an `idempotency_key` and a `correlation_id`.
- A generation in an **ambiguous** status (`pending`, `queued`, `running`,
  `unknown`) is **never** blindly retried: the provider may have completed and
  charged for the request. `GenerationService.reconcile` surfaces it for
  explicit reconciliation instead.
- Only a `failed` generation is eligible for automatic retry.

## Timeouts and retries

Adapters must use a per-request timeout and a bounded retry policy. Retries are
only attempted for retryable error categories and never for ambiguous
completion states.

## Registry and routing

`ProviderRegistry` maps a `ProviderKind` to a `ProviderPort`. The registry is
the composition root where adapters are wired. Future model routing and
fallback (e.g. "use Replicate for image generation, fall back to Fal on
capacity") are added here without changing the application layer.

## What is scaffolded now

- The contracts and normalized types.
- `ProviderRegistry`.
- `InMemoryProviderAdapter` for tests and local development.
- Error-category mapping.

Real vendor adapters (OpenAI, Anthropic, Google, Replicate, Fal) are added when
a provider is first enabled for a customer. Each new adapter is a new file in
`src/server/infrastructure/ai/` and is registered in the composition root.
