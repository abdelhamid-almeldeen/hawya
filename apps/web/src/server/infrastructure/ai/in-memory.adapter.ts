import type { Capability, ProviderKind, Uuid } from "@hawya/shared";
import type {
  ConnectionValidationResult,
  ModelRef,
  NormalizedImageRequest,
  NormalizedTextRequest,
  ProviderPort,
  ProviderResult,
} from "../../application/ports";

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
      metadata: { echo: request.prompt },
    };
  }

  async generateText(request: NormalizedTextRequest): Promise<ProviderResult> {
    return { assetIds: [] as Uuid[], text: `echo:${request.prompt}` };
  }
}
