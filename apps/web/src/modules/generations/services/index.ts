import { randomUUID } from "node:crypto";
import type { ProviderKind } from "@hawya/shared";
import { AppError } from "@/lib/errors/app-error";
import { GenerationService } from "@/server/application/generation.service";
import type { AuditPort, GenerationRepository } from "@/server/application/ports";
import type { GenerationRecord } from "@/server/domain/generation";
import { ConflictError, ForbiddenError, NotFoundError } from "@/server/domain/errors";
import { canCreateContent, type WorkspaceAuthorization } from "@/server/security/authorization";
import type { ProviderConnectionService } from "@/modules/ai-providers/services";

export type { GenerationRecord, GenerationRepository };
export { GenerationService };

export type AuthorizeFn = (workspaceId: string, userId: string) => Promise<WorkspaceAuthorization>;

export type GenerationRateLimiter = {
  check(key: string): { allowed: boolean };
};

export type GenerationModuleOptions = {
  connections?: ProviderConnectionService;
  rateLimiter?: GenerationRateLimiter;
  audit?: AuditPort;
  generations?: GenerationRepository;
};

/**
 * Feature-level facade that adds workspace authorization, role enforcement,
 * connection capability verification, rate limiting, and audit logging around
 * the core generation use case.
 */
export class GenerationModuleService {
  constructor(
    private readonly inner: GenerationService,
    private readonly authorize: AuthorizeFn,
    private readonly options: GenerationModuleOptions = {},
  ) {}

  async request(
    userId: string,
    input: Omit<Parameters<GenerationService["requestGeneration"]>[0], "provider"> & {
      provider?: ProviderKind;
    },
  ): Promise<GenerationRecord> {
    const authz = await this.authorize(input.workspaceId, userId);
    if (!canCreateContent(authz.role)) {
      throw new ForbiddenError("Viewers cannot request AI generations");
    }

    if (this.options.rateLimiter) {
      const rate = this.options.rateLimiter.check(`generation:${input.workspaceId}`);
      if (!rate.allowed) {
        throw AppError.rateLimited("Generation rate limit exceeded. Please try again shortly.");
      }
    }

    let provider = input.provider;
    if (input.providerConnectionId && this.options.connections) {
      const connection = await this.options.connections.get(
        input.workspaceId,
        input.providerConnectionId,
      );
      this.options.connections.assertCapability(connection, input.capability);
      provider = connection.provider;
    }

    if (!provider) {
      throw AppError.validation("A provider or providerConnectionId is required");
    }

    const record = await this.inner.requestGeneration({
      ...input,
      provider,
      createdBy: userId,
    });

    await this.options.audit?.record({
      workspaceId: input.workspaceId,
      actorId: userId,
      action: "generation.requested",
      targetType: "generation",
      targetId: record.id,
      metadata: {
        provider,
        capability: input.capability,
        correlationId: record.correlationId,
      },
    });

    return record;
  }

  async reconcile(
    userId: string,
    input: { generationId: string; provider?: ProviderKind },
  ): Promise<GenerationRecord> {
    const record = await this.inner.findById(input.generationId);
    if (!record) {
      throw new NotFoundError("Generation not found", { id: input.generationId });
    }
    const authz = await this.authorize(record.workspaceId, userId);
    if (!canCreateContent(authz.role)) {
      throw new ForbiddenError("Viewers cannot reconcile generations");
    }

    let provider = input.provider;
    let secretRef: string | undefined;
    if (record.providerConnectionId && this.options.connections) {
      const conn = await this.options.connections.get(
        record.workspaceId,
        record.providerConnectionId,
      );
      provider = provider ?? conn.provider;
      secretRef = conn.secretRef;
    }
    if (!provider) {
      throw AppError.validation("Cannot determine provider for reconciliation");
    }

    const reconciled = await this.inner.reconcile({
      generationId: record.id,
      provider,
      secretRef,
    });

    await this.options.audit?.record({
      workspaceId: record.workspaceId,
      actorId: userId,
      action: "generation.reconciled",
      targetType: "generation",
      targetId: record.id,
      metadata: {
        status: reconciled.status,
        providerRequestId: reconciled.providerRequestId,
      },
    });

    return reconciled;
  }

  async retry(userId: string, generationId: string): Promise<GenerationRecord> {
    const record = await this.inner.findById(generationId);
    if (!record) {
      throw new NotFoundError("Generation not found", { id: generationId });
    }
    const authz = await this.authorize(record.workspaceId, userId);
    if (!canCreateContent(authz.role)) {
      throw new ForbiddenError("Viewers cannot retry generations");
    }

    if (!this.inner.isRetryable(record)) {
      throw new ConflictError(
        `Cannot retry generation in "${record.status}" state; ambiguous states must be reconciled first`,
        { status: record.status },
      );
    }

    const correlationId = randomUUID();
    const retried = await this.request(userId, {
      workspaceId: record.workspaceId,
      projectId: record.projectId ?? undefined,
      providerConnectionId: record.providerConnectionId ?? undefined,
      capability: record.capability,
      prompt: record.prompt,
      negativePrompt: record.negativePrompt ?? undefined,
      parameters: record.parameters,
      correlationId,
      idempotencyKey: `${record.workspaceId}:retry:${correlationId}`,
    });

    await this.options.audit?.record({
      workspaceId: record.workspaceId,
      actorId: userId,
      action: "generation.retried",
      targetType: "generation",
      targetId: retried.id,
      metadata: { originalGenerationId: record.id },
    });

    return retried;
  }

  async list(userId: string, workspaceId: string, projectId?: string): Promise<GenerationRecord[]> {
    await this.authorize(workspaceId, userId);
    if (!this.options.generations?.listByWorkspace) {
      return [];
    }
    return this.options.generations.listByWorkspace(workspaceId, projectId);
  }
}
