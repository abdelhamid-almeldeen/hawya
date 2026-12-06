import type { Capability, ProviderKind, Uuid } from "@hawya/shared";
import type {
  ConnectionValidationResult,
  ModelRef,
  NormalizedImageRequest,
  NormalizedTextRequest,
  ProviderPort,
  ProviderResult,
  ReconciliationResult,
} from "@/server/application/ports";

// Valid 1x1 neutral-tinted PNG (68 bytes) so local in-memory generations produce real readable image assets.
const DETERMINISTIC_1X1_PNG = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
);

/**
 * Deterministic in-memory adapter.
 *
 * Used by unit/integration tests and local development. It performs no network
 * calls and charges nothing. Real adapters live alongside this file and are
 * wired through the ProviderRegistry.
 */
export class InMemoryProviderAdapter implements ProviderPort {
  readonly provider: ProviderKind;
  private readonly supported: Capability[];

  constructor(options: { provider: ProviderKind; capabilities?: Capability[] }) {
    this.provider = options.provider;
    this.supported = options.capabilities ?? ["text", "image_generation"];
  }

  supports(capability: Capability): boolean {
    return this.supported.includes(capability);
  }

  async validateConnection(_secretRef: string): Promise<ConnectionValidationResult> {
    return { ok: true, capabilities: this.supported, models: [] as ModelRef[] };
  }

  async generateImage(request: NormalizedImageRequest): Promise<ProviderResult> {
    return {
      providerRequestId: `mem_img_${request.seed ?? 0}`,
      assetIds: [] as Uuid[],
      generatedImages: [
        {
          bytes: new Uint8Array(DETERMINISTIC_1X1_PNG),
          contentType: "image/png",
          fileName: "generated.png",
        },
      ],
      metadata: { echo: request.prompt },
    };
  }

  async generateText(request: NormalizedTextRequest): Promise<ProviderResult> {
    return {
      providerRequestId: `mem_txt_${request.prompt.length}`,
      assetIds: [] as Uuid[],
      text: `echo:${request.prompt}`,
    };
  }

  async reconcileGeneration(providerRequestId: string): Promise<ReconciliationResult> {
    return {
      status: "unknown",
      providerRequestId,
    };
  }
}
