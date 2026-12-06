import { randomUUID } from "node:crypto";
import type { Capability, ProviderKind, Uuid } from "@hawya/shared";
import { AppError } from "../../lib/errors/app-error";
import type { GenerationRecord } from "../domain/generation";
import { canRetry, isAmbiguous } from "../domain/provider/status";
import type {
  GenerationRepository,
  LoggerPort,
  ProviderPort,
  QueuePort,
} from "./ports";

export type RequestGenerationInput = {
  workspaceId: Uuid;
  projectId?: Uuid;
  providerConnectionId?: Uuid;
  provider: ProviderKind;
  capability: Capability;
  prompt: string;
  correlationId?: string;
  idempotencyKey?: string;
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
      throw AppError.notFound(`No adapter registered for provider "${input.provider}"`);
    }
    if (!port.supports(input.capability)) {
      throw AppError.validation(`Provider "${input.provider}" does not support ${input.capability}`);
    }

    const correlationId = input.correlationId ?? randomUUID();
    const idempotencyKey = input.idempotencyKey ?? `${input.workspaceId}:${correlationId}`;

    const record = await this.generations.create({
      workspaceId: input.workspaceId,
      projectId: input.projectId ?? null,
      providerConnectionId: input.providerConnectionId ?? null,
      capability: input.capability,
      prompt: input.prompt,
      idempotencyKey,
      correlationId,
    });

    await this.queue.enqueue({
      id: randomUUID(),
      type: `generation.${input.capability}`,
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
  async reconcile(input: { generationId: Uuid; provider: ProviderKind }): Promise<GenerationRecord> {
    const record = await this.generations.findById(input.generationId);
    if (!record) throw AppError.notFound("Generation not found");

    if (!isAmbiguous(record.status)) {
      throw AppError.conflict(`Generation is already in a terminal state: ${record.status}`);
    }

    const port = this.providers.get(input.provider);
    if (!port) throw AppError.notFound(`No adapter registered for provider "${input.provider}"`);

    this.logger.warn("generation.requires_reconciliation", {
      generationId: record.id,
      providerRequestId: record.providerConnectionId,
      status: record.status,
    });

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
