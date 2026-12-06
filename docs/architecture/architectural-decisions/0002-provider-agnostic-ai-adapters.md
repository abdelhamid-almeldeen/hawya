# ADR-0002: Provider-agnostic AI adapters

- Status: Accepted
- Date: 2026-10-17

## Context

Hawya generates marketing content using AI. Customers connect their own provider
API keys. Providers differ in capabilities, request/response shapes, error
models, and pricing. The product must support multiple providers and add new
ones without rewriting business logic.

## Decision

Isolate all provider-specific code behind a `ProviderPort` interface defined in
the application layer. Providers are described by **capabilities**
(`text`, `image_generation`, `image_editing`, `reference_understanding`,
`video_generation`). Requests and responses use normalized types. A
`ProviderRegistry` is the composition root. Errors are mapped to a normalized
taxonomy and then to public error codes.

Business logic never imports a vendor SDK. Adapters live in
`src/server/infrastructure/ai/`.

## Consequences

- **Positive:** new providers are added by writing one adapter file and
  registering it. Fallback and model routing can be added in the registry
  without touching the application layer.
- **Positive:** normalized errors and idempotency make retries safe and
  ambiguous completion states explicit.
- **Negative:** a normalization layer adds indirection and must be kept honest
  as providers evolve.
- **Rule:** never blindly retry a chargeable operation whose completion state
  is unknown; reconcile first.
