import { z } from "zod";
import {
  ASPECT_RATIO_DIMENSIONS,
  type AspectRatio,
  type Capability,
  type ProviderKind,
} from "@hawya/shared";
import { ProviderError } from "../domain/provider/types";
import type { GenerationRepository, LoggerPort, ProviderPort } from "./ports";

export type ProviderConnectionLookup = {
  findConnection(id: string): Promise<{
    id: string;
    workspaceId: string;
    provider: ProviderKind;
    secretRef: string;
    model: string | null;
    isActive: boolean;
    capabilities: Capability[];
  } | null>;
};

export type GeneratedAssetStore = {
  storeGeneratedAsset(params: {
    workspaceId: string;
    userId: string | null;
    bytes: Uint8Array;
    contentType: string;
    fileName: string;
  }): Promise<{ id: string }>;
};

const ImageJobPayloadSchema = z.object({
  generationId: z.uuid(),
});

const AMBIGUOUS_PROVIDER_ERRORS = new Set(["timeout", "unknown"]);

/**
 * Pure application-layer job processor for generation jobs.
 *
 * Depends strictly on application ports (never infrastructure, Next, or React).
 * Validates job payloads with Zod, resolves credentials only at execution time,
 * stores returned images as private `generated_image` brand assets, and persists
 * `providerRequestId` even on failures/ambiguous completions for reconciliation.
 */
export class GenerationWorker {
  constructor(
    private readonly providers: ReadonlyMap<ProviderKind, ProviderPort>,
    private readonly generations: GenerationRepository,
    private readonly connections: ProviderConnectionLookup,
    private readonly assetStore: GeneratedAssetStore,
    private readonly logger: LoggerPort,
  ) {}

  async processImageJob(payload: Record<string, unknown>): Promise<void> {
    const parsed = ImageJobPayloadSchema.parse(payload);
    const record = await this.generations.findById(parsed.generationId);
    if (!record) return;

    await this.generations.updateStatus(record.id, "running");

    try {
      if (!record.providerConnectionId) {
        throw new ProviderError("invalid_request", "Missing provider connection", false);
      }

      const connection = await this.connections.findConnection(record.providerConnectionId);
      if (!connection || connection.workspaceId !== record.workspaceId) {
        throw new ProviderError("invalid_request", "Provider connection not found", false);
      }
      if (!connection.isActive) {
        throw new ProviderError("auth", "Provider connection is disabled", false);
      }

      const port = this.providers.get(connection.provider);
      if (!port) {
        throw new ProviderError("invalid_request", "Provider adapter unavailable", false);
      }

      const aspectRatio =
        typeof record.parameters?.aspectRatio === "string" &&
        record.parameters.aspectRatio in ASPECT_RATIO_DIMENSIONS
          ? (record.parameters.aspectRatio as AspectRatio)
          : "1:1";
      const dims = ASPECT_RATIO_DIMENSIONS[aspectRatio];

      const result = await port.generateImage(
        {
          prompt: record.prompt,
          negativePrompt: record.negativePrompt ?? undefined,
          width: dims.width,
          height: dims.height,
          parameters: {
            ...record.parameters,
            model: connection.model ?? record.parameters?.model,
            correlationId: record.correlationId,
          },
        },
        connection.secretRef,
      );

      const outputAssetIds = [...result.assetIds];
      if (result.generatedImages && result.generatedImages.length > 0) {
        for (let idx = 0; idx < result.generatedImages.length; idx += 1) {
          const img = result.generatedImages[idx];
          if (!img) continue;
          const stored = await this.assetStore.storeGeneratedAsset({
            workspaceId: record.workspaceId,
            userId: record.createdBy ?? null,
            bytes: img.bytes,
            contentType: img.contentType,
            fileName: img.fileName ?? `generated-${record.id}-${idx + 1}.png`,
          });
          outputAssetIds.push(stored.id);
        }
      }

      await this.generations.updateStatus(record.id, "succeeded", {
        providerRequestId: result.providerRequestId ?? null,
        outputAssetIds,
        error: null,
      });

      this.logger.info("generation.succeeded", {
        generationId: record.id,
        providerRequestId: result.providerRequestId ?? null,
        assetCount: outputAssetIds.length,
        correlationId: record.correlationId,
      });
    } catch (error) {
      if (error instanceof ProviderError) {
        const nextStatus = AMBIGUOUS_PROVIDER_ERRORS.has(error.category) ? "unknown" : "failed";
        await this.generations.updateStatus(record.id, nextStatus, {
          providerRequestId: error.providerRequestId ?? record.providerRequestId,
          error: { category: error.category, message: error.message },
        });
        this.logger.warn("generation.errored", {
          generationId: record.id,
          category: error.category,
          providerRequestId: error.providerRequestId ?? record.providerRequestId,
          nextStatus,
          correlationId: record.correlationId,
        });
        return;
      }

      await this.generations.updateStatus(record.id, "unknown", {
        error: { category: "unknown", message: "Unexpected generation execution failure" },
      });
      this.logger.error("generation.unexpected_failure", {
        generationId: record.id,
        correlationId: record.correlationId,
      });
    }
  }
}
