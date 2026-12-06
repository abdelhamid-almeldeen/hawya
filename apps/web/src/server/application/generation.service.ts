import { randomUUID } from "node:crypto";
import type { Capability, ProviderKind, Uuid } from "@hawya/shared";
import { ConflictError, NotFoundError, ValidationError } from "../domain/errors";
import type { GenerationRecord } from "../domain/generation";
import { canRetry, isAmbiguous } from "../domain/provider/status";
import type { GenerationRepository, LoggerPort, ProviderPort, QueuePort } from "./ports";

export type RequestGenerationInput = {
  workspaceId: Uuid;
  projectId?: Uuid;
  providerConnectionId?: Uuid;
  provider: ProviderKind;
  capability: Capability;
  prompt: string;
  negativePrompt?: string;
  parameters?: Record<string, unknown>;
  correlationId?: string;
  idempotencyKey?: string;
  createdBy?: Uuid | null;
};

/**
 * Generation use case.
 *
 * Orchestrates provider selection, capability checks, idempotency, and
 * enqueueing. It never performs network calls directly and never retries an
 * ambiguous result without reconciliation.
 */
export class GenerationService {
  constructor(
    private readonly providers: ReadonlyMap<ProviderKind, ProviderPort>,
    private readonly generations: GenerationRepository,
    private readonly queue: QueuePort,
    private readonly logger: LoggerPort,
  ) {}

  async requestGeneration(input: RequestGenerationInput): Promise<GenerationRecord> {
    const port = this.providers.get(input.provider);
    if (!port) {
      throw new NotFoundError(`No adapter registered for provider "${input.provider}"`);
    }
    if (!port.supports(input.capability)) {
      throw new ValidationError(
        `Provider "${input.provider}" does not support ${input.capability}`,
      );
    }

    const correlationId = input.correlationId ?? randomUUID();
    const idempotencyKey = input.idempotencyKey ?? `${input.workspaceId}:${correlationId}`;
    const jobType = `generation.${input.capability}`;

    if (this.queue.hasHandler && !this.queue.hasHandler(jobType)) {
      throw new ValidationError(`Capability "${input.capability}" is not enabled for execution`);
    }

    if (this.generations.findByIdempotencyKey) {
      const existing = await this.generations.findByIdempotencyKey(
        input.workspaceId,
        idempotencyKey,
      );
      if (existing) {
        return existing;
      }
    }

    const record = await this.generations.create({
      workspaceId: input.workspaceId,
      projectId: input.projectId ?? null,
      providerConnectionId: input.providerConnectionId ?? null,
      capability: input.capability,
      prompt: input.prompt,
      negativePrompt: input.negativePrompt ?? null,
      parameters: input.parameters,
      idempotencyKey,
      correlationId,
      createdBy: input.createdBy ?? null,
    });

    await this.queue.enqueue({
      id: randomUUID(),
      type: jobType,
      payload: { generationId: record.id },
      idempotencyKey,
    });

    this.logger.info("generation.requested", {
      generationId: record.id,
      capability: input.capability,
      provider: input.provider,
      correlationId,
    });

    return record;
  }

  async findById(id: Uuid): Promise<GenerationRecord | null> {
    return this.generations.findById(id);
  }

  /**
   * Reconciles a generation whose completion state is ambiguous.
   * Deliberately does not retry: the caller must confirm with the provider
   * whether the request completed before re-issuing anything chargeable.
   */
  async reconcile(input: {
    generationId: Uuid;
    provider: ProviderKind;
    secretRef?: string;
  }): Promise<GenerationRecord> {
    const record = await this.generations.findById(input.generationId);
    if (!record) throw new NotFoundError("Generation not found");

    if (!isAmbiguous(record.status)) {
      throw new ConflictError(`Generation is already in a terminal state: ${record.status}`);
    }

    const port = this.providers.get(input.provider);
    if (!port) throw new NotFoundError(`No adapter registered for provider "${input.provider}"`);

    this.logger.warn("generation.requires_reconciliation", {
      generationId: record.id,
      providerRequestId: record.providerRequestId,
      status: record.status,
    });

    if (record.providerRequestId && input.secretRef && port.reconcileGeneration) {
      const resolved = await port.reconcileGeneration(record.providerRequestId, input.secretRef);
      if (resolved.status !== record.status || resolved.error !== undefined) {
        return this.generations.updateStatus(record.id, resolved.status, {
          providerRequestId: resolved.providerRequestId ?? record.providerRequestId,
          error: resolved.error !== undefined ? resolved.error : record.error,
        });
      }
    }

    return record;
  }

  /**
   * Decides whether a retry is safe. Ambiguous statuses require reconciliation
   * first and are never auto-retried.
   */
  isRetryable(record: GenerationRecord): boolean {
    return canRetry(record.status);
  }
}
