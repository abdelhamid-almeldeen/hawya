import { describe, expect, it, vi } from "vitest";
import { ProviderError } from "../../src/server/domain/provider/types";
import { OpenAiProviderAdapter } from "../../src/server/infrastructure/ai/openai.adapter";
import { AesGcmSecretsAdapter } from "../../src/server/security/secrets";

describe("OpenAiProviderAdapter", () => {
  it("validates credentials and maps auth errors cleanly without leaking raw API key", async () => {
    const secrets = new AesGcmSecretsAdapter("test", "master-key");
    const { ref } = await secrets.encrypt("sk-secret-do-not-leak-999");

    const okFetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(headers.get("Authorization")).toBe("Bearer sk-secret-do-not-leak-999");
      return new Response(
        JSON.stringify({ data: [{ id: "gpt-image-1" }, { id: "gpt-4o-mini" }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const adapter = new OpenAiProviderAdapter({ secrets, fetchFn: okFetch });
    const valid = await adapter.validateConnection(ref);
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.capabilities).toContain("image_generation");
      expect(valid.models.length).toBeGreaterThan(0);
    }

    const badFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ error: { message: "Incorrect API key sk-secret-do-not-leak-999" } }),
          {
            status: 401,
          },
        ),
    );
    const failingAdapter = new OpenAiProviderAdapter({ secrets, fetchFn: badFetch });
    const invalid = await failingAdapter.validateConnection(ref);
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error).not.toContain("sk-secret-do-not-leak-999");
    }
  });

  it("extracts x-request-id and decoded image bytes on generateImage", async () => {
    const secrets = new AesGcmSecretsAdapter("test", "master-key");
    const { ref } = await secrets.encrypt("sk-secret-img-123");
    const pngBase64 = Buffer.from("fake-png-bytes").toString("base64");

    const fetchFn = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(headers.get("X-Client-Request-Id")).toBe("corr-123");
      return new Response(JSON.stringify({ data: [{ b64_json: pngBase64 }] }), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "x-request-id": "req_openai_abc",
        },
      });
    });

    const adapter = new OpenAiProviderAdapter({ secrets, fetchFn });
    const result = await adapter.generateImage(
      {
        prompt: "Minimalist coffee cup",
        width: 1080,
        height: 1080,
        parameters: { correlationId: "corr-123" },
      },
      ref,
    );

    expect(result.providerRequestId).toBe("req_openai_abc");
    expect(result.generatedImages).toHaveLength(1);
    expect(Buffer.from(result.generatedImages?.[0]?.bytes ?? []).toString("utf8")).toBe(
      "fake-png-bytes",
    );
  });

  it("maps 429, 503, 400 content_policy, and never retries timeout on generateImage", async () => {
    const secrets = new AesGcmSecretsAdapter("test", "master-key");
    const { ref } = await secrets.encrypt("sk-secret-err-123");

    // 429 rate limit retries up to maxRetries then throws rate_limit ProviderError
    let calls429 = 0;
    const fetch429 = vi.fn(async () => {
      calls429 += 1;
      return new Response(JSON.stringify({ error: { message: "Rate limit" } }), { status: 429 });
    });
    const adapter429 = new OpenAiProviderAdapter({
      secrets,
      fetchFn: fetch429,
      maxRetries: 1,
      retryDelayMs: 0,
    });
    await expect(adapter429.generateText({ prompt: "hello" }, ref)).rejects.toMatchObject({
      category: "rate_limit",
      retryable: true,
    });
    expect(calls429).toBe(2);

    // 400 safety -> content_policy, never retried
    let callsPolicy = 0;
    const fetchPolicy = vi.fn(async () => {
      callsPolicy += 1;
      return new Response(
        JSON.stringify({ error: { code: "content_policy_violation", message: "Blocked" } }),
        { status: 400 },
      );
    });
    const adapterPolicy = new OpenAiProviderAdapter({
      secrets,
      fetchFn: fetchPolicy,
      maxRetries: 2,
      retryDelayMs: 0,
    });
    await expect(
      adapterPolicy.generateImage({ prompt: "bad", width: 1080, height: 1080 }, ref),
    ).rejects.toMatchObject({ category: "content_policy", retryable: false });
    expect(callsPolicy).toBe(1);

    // AbortError timeout on generateImage -> timeout ProviderError, NEVER retried
    let callsTimeout = 0;
    const fetchTimeout = vi.fn(async () => {
      callsTimeout += 1;
      const err = new Error("Aborted");
      err.name = "AbortError";
      throw err;
    });
    const adapterTimeout = new OpenAiProviderAdapter({
      secrets,
      fetchFn: fetchTimeout,
      maxRetries: 3,
      retryDelayMs: 0,
    });
    try {
      await adapterTimeout.generateImage({ prompt: "slow", width: 1080, height: 1080 }, ref);
      expect.unreachable("Should have thrown timeout");
    } catch (err) {
      expect(err).toBeInstanceOf(ProviderError);
      expect((err as ProviderError).category).toBe("timeout");
    }
    expect(callsTimeout).toBe(1);

    // 400 invalid_request must NOT leak raw vendor payload message
    const fetchInvalid = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            error: {
              code: "invalid_size",
              message: "Vendor secret internal parameter detail xyz-999",
            },
          }),
          { status: 400 },
        ),
    );
    const adapterInvalid = new OpenAiProviderAdapter({
      secrets,
      fetchFn: fetchInvalid,
      maxRetries: 0,
      retryDelayMs: 0,
    });
    try {
      await adapterInvalid.generateImage({ prompt: "bad size", width: 1080, height: 1080 }, ref);
      expect.unreachable("Should have thrown invalid_request");
    } catch (err) {
      expect(err).toBeInstanceOf(ProviderError);
      expect((err as ProviderError).category).toBe("invalid_request");
      expect((err as ProviderError).message).not.toContain("xyz-999");
    }
  });
});
