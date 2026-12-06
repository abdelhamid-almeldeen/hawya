import type { Capability, ProviderKind, Uuid } from "@hawya/shared";

/**
 * Provider-agnostic contracts.
 *
 * Nothing in this file references a specific vendor SDK. Provider adapters
 * translate these normalized shapes into vendor requests and back.
 */

export type ModelRef = {
  provider: ProviderKind;
  modelId: string;
  displayName?: string;
  capabilities: Capability[];
};

export type ConnectionValidationResult =
  { ok: true; capabilities: Capability[]; models: ModelRef[] } | { ok: false; error: string };

export type NormalizedImageRequest = {
  prompt: string;
  negativePrompt?: string;
  width: number;
  height: number;
  seed?: number;
  referenceAssetIds?: Uuid[];
  parameters?: Record<string, unknown>;
};

export type NormalizedTextRequest = {
  prompt: string;
  systemPrompt?: string;
  maxTokens?: number;
  temperature?: number;
};

export type GeneratedImagePayload = {
  bytes: Uint8Array;
  contentType: string;
  fileName?: string;
};

export type ProviderResult = {
  providerRequestId?: string;
  assetIds: Uuid[];
  generatedImages?: GeneratedImagePayload[];
  text?: string;
  usage?: { inputTokens?: number; outputTokens?: number };
  metadata?: Record<string, unknown>;
};

export type ProviderErrorCategory =
  "invalid_request" | "auth" | "rate_limit" | "timeout" | "capacity" | "content_policy" | "unknown";

export class ProviderError extends Error {
  readonly providerRequestId: string | null;

  constructor(
    readonly category: ProviderErrorCategory,
    message: string,
    readonly retryable: boolean,
    options?: { cause?: unknown; providerRequestId?: string | null },
  ) {
    super(message, options?.cause === undefined ? undefined : { cause: options.cause });
    this.name = "ProviderError";
    this.providerRequestId = options?.providerRequestId ?? null;
  }
}
