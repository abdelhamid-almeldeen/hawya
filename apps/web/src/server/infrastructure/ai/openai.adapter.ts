import type { Capability } from "@hawya/shared";
import type {
  ConnectionValidationResult,
  ModelRef,
  NormalizedImageRequest,
  NormalizedTextRequest,
  ProviderPort,
  ProviderResult,
  SecretsPort,
} from "../../application/ports";
import {
  ProviderError,
  type ProviderErrorCategory,
} from "../../domain/provider/types";

export type OpenAiAdapterOptions = {
  secrets: SecretsPort;
  baseUrl?: string;
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  fetchFn?: typeof fetch;
};

const SUPPORTED_CAPABILITIES: readonly Capability[] = ["image_generation", "text"];
const RETRYABLE_CATEGORIES = new Set<ProviderErrorCategory>(["rate_limit", "capacity"]);

function pickImageSize(width: number, height: number): "1024x1024" | "1024x1536" | "1536x1024" {
  if (width === height) return "1024x1024";
  return height > width ? "1024x1536" : "1536x1024";
}

function redactPossibleKeys(text: string): string {
  return text.replace(/sk-[a-zA-Z0-9_-]{8,}/g, "[redacted-key]");
}

function classifyHttpError(status: number, bodyText: string): {
  category: ProviderErrorCategory;
  message: string;
  retryable: boolean;
} {
  let code = "";
  let rawMessage = "";
  try {
    const parsed = JSON.parse(bodyText) as { error?: { code?: string; message?: string } };
    code = parsed.error?.code ?? "";
    rawMessage = parsed.error?.message ?? "";
  } catch {
    rawMessage = bodyText;
  }

  const safeMsg = redactPossibleKeys(rawMessage).slice(0, 180);

  if (status === 401 || status === 403) {
    return { category: "auth", message: "Provider authentication failed", retryable: false };
  }
  if (status === 429) {
    return { category: "rate_limit", message: "Provider rate limit exceeded", retryable: true };
  }
  if (status === 408 || status === 504) {
    return { category: "timeout", message: "Provider request timed out", retryable: false };
  }
  if (status >= 500) {
    return {
      category: "capacity",
      message: "Provider service temporarily unavailable",
      retryable: true,
    };
  }
  if (
    code.includes("content_policy") ||
    code.includes("safety") ||
    safeMsg.toLowerCase().includes("safety") ||
    safeMsg.toLowerCase().includes("content policy")
  ) {
    return {
      category: "content_policy",
      message: "Prompt was rejected by provider safety policy",
      retryable: false,
    };
  }
  if (status === 400 || status === 422) {
    return {
      category: "invalid_request",
      message: safeMsg || "Provider rejected request parameters",
      retryable: false,
    };
  }
  return { category: "unknown", message: "Unexpected provider error", retryable: false };
}

/**
 * Production OpenAI adapter implementing `ProviderPort`.
 *
 * Handles credential decryption strictly at call time, per-request timeouts,
 * bounded retries ONLY on retryable non-ambiguous failures (`rate_limit` /
 * `capacity` when not already timed out), correlation ID propagation, and
 * sanitization of vendor errors.
 */
export class OpenAiProviderAdapter implements ProviderPort {
  readonly provider = "openai";
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;
  private readonly fetchFn: typeof fetch;

  constructor(private readonly options: OpenAiAdapterOptions) {
    this.baseUrl = (options.baseUrl ?? "https://api.openai.com/v1").replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs ?? 45_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.retryDelayMs = options.retryDelayMs ?? 300;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  supports(capability: Capability): boolean {
    return SUPPORTED_CAPABILITIES.includes(capability);
  }

  async validateConnection(secretRef: string): Promise<ConnectionValidationResult> {
    try {
      const models = await this.listModels(secretRef);
      return {
        ok: true,
        capabilities: [...SUPPORTED_CAPABILITIES],
        models,
      };
    } catch (error) {
      if (error instanceof ProviderError) {
        return { ok: false, error: error.message };
      }
      return { ok: false, error: "Could not validate provider connection" };
    }
  }

  async listModels(secretRef: string): Promise<ModelRef[]> {
    const { json } = await this.requestJson<{ data?: Array<{ id: string }> }>({
      path: "/models",
      method: "GET",
      secretRef,
      allowRetry: true,
    });

    const ids = (json.data ?? []).map((item) => item.id);
    const filtered = ids
      .filter((id) => id.includes("image") || id.includes("dall-e") || id.includes("gpt-4"))
      .slice(0, 12);

    return filtered.map((modelId) => ({
      provider: "openai",
      modelId,
      capabilities:
        modelId.includes("image") || modelId.includes("dall-e")
          ? ["image_generation"]
          : ["text"],
    }));
  }

  async generateImage(request: NormalizedImageRequest, secretRef: string): Promise<ProviderResult> {
    const model =
      typeof request.parameters?.model === "string" && request.parameters.model.trim()
        ? request.parameters.model.trim()
        : "gpt-image-1";
    const correlationId =
      typeof request.parameters?.correlationId === "string"
        ? request.parameters.correlationId
        : undefined;

    const payload: Record<string, unknown> = {
      model,
      prompt: request.prompt,
      size: pickImageSize(request.width, request.height),
      n: 1,
    };

    const { json, requestId } = await this.requestJson<{
      data?: Array<{ b64_json?: string; url?: string }>;
    }>({
      path: "/images/generations",
      method: "POST",
      body: payload,
      secretRef,
      correlationId,
      // Never auto-retry timeouts or ambiguous network states on chargeable image endpoints.
      allowRetry: true,
    });

    const first = json.data?.[0];
    if (!first) {
      throw new ProviderError("unknown", "Provider returned no image data", false);
    }

    let bytes: Uint8Array;
    if (first.b64_json) {
      bytes = new Uint8Array(Buffer.from(first.b64_json, "base64"));
    } else if (first.url) {
      const imgRes = await this.fetchFn(first.url);
      if (!imgRes.ok) {
        throw new ProviderError("unknown", "Failed to download generated image", false);
      }
      bytes = new Uint8Array(await imgRes.arrayBuffer());
    } else {
      throw new ProviderError("unknown", "Provider returned empty image payload", false);
    }

    return {
      providerRequestId: requestId ?? undefined,
      assetIds: [],
      generatedImages: [
        {
          bytes,
          contentType: "image/png",
          fileName: `openai-${requestId ?? Date.now()}.png`,
        },
      ],
      metadata: { model },
    };
  }

  async generateText(request: NormalizedTextRequest, secretRef: string): Promise<ProviderResult> {
    const messages: Array<{ role: "system" | "user"; content: string }> = [];
    if (request.systemPrompt) {
      messages.push({ role: "system", content: request.systemPrompt });
    }
    messages.push({ role: "user", content: request.prompt });

    const { json, requestId } = await this.requestJson<{
      choices?: Array<{ message?: { content?: string | null } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    }>({
      path: "/chat/completions",
      method: "POST",
      body: {
        model: "gpt-4o-mini",
        messages,
        max_tokens: request.maxTokens ?? 500,
        temperature: request.temperature ?? 0.7,
      },
      secretRef,
      allowRetry: true,
    });

    const text = json.choices?.[0]?.message?.content ?? "";
    return {
      providerRequestId: requestId ?? undefined,
      assetIds: [],
      text,
      usage: {
        inputTokens: json.usage?.prompt_tokens,
        outputTokens: json.usage?.completion_tokens,
      },
    };
  }

  private async requestJson<T>(params: {
    path: string;
    method: "GET" | "POST";
    body?: Record<string, unknown>;
    secretRef: string;
    correlationId?: string;
    allowRetry: boolean;
  }): Promise<{ json: T; requestId: string | null }> {
    const apiKey = await this.options.secrets.decrypt(params.secretRef);

    let attempt = 0;
    while (true) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const headers: Record<string, string> = {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        };
        if (params.correlationId) {
          headers["X-Client-Request-Id"] = params.correlationId;
        }

        const response = await this.fetchFn(`${this.baseUrl}${params.path}`, {
          method: params.method,
          headers,
          body: params.body ? JSON.stringify(params.body) : undefined,
          signal: controller.signal,
        });

        const requestId = response.headers.get("x-request-id");
        if (!response.ok) {
          const text = await response.text();
          const classified = classifyHttpError(response.status, text);
          const providerErr = new ProviderError(
            classified.category,
            classified.message,
            classified.retryable,
          );

          if (
            params.allowRetry &&
            RETRYABLE_CATEGORIES.has(classified.category) &&
            attempt < this.maxRetries
          ) {
            attempt += 1;
            if (this.retryDelayMs > 0) {
              await new Promise((r) => setTimeout(r, this.retryDelayMs * attempt));
            }
            continue;
          }

          throw providerErr;
        }

        const json = (await response.json()) as T;
        return { json, requestId };
      } catch (error) {
        if (error instanceof ProviderError) {
          throw error;
        }
        if (error instanceof Error && error.name === "AbortError") {
          // Timeout is ambiguous — never auto-retry.
          throw new ProviderError("timeout", "Provider request timed out", false, {
            cause: error,
          });
        }
        throw new ProviderError("unknown", "Provider network failure", false, { cause: error });
      } finally {
        clearTimeout(timer);
      }
    }
  }
}
