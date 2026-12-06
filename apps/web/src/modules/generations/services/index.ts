import type { GenerationRecord } from "../../../server/domain/generation";
import type { GenerationRepository } from "../../../server/application/ports";
import { GenerationService } from "../../../server/application/generation.service";
import type { WorkspaceAuthorization } from "../../../server/security/authorization";

export type { GenerationRecord, GenerationRepository };
export { GenerationService };

export type AuthorizeFn = (workspaceId: string, userId: string) => Promise<WorkspaceAuthorization>;

/**
 * Feature-level facade that adds workspace authorization around the core
 * generation use case. The core service stays free of auth concerns.
 */
export class GenerationModuleService {
  constructor(
    private readonly inner: GenerationService,
    private readonly authorize: AuthorizeFn,
  ) {}

  async request(userId: string, input: Parameters<GenerationService["requestGeneration"]>[0]) {
    await this.authorize(input.workspaceId, userId);
    return this.inner.requestGeneration(input);
  }

  async reconcile(userId: string, input: Parameters<GenerationService["reconcile"]>[0]) {
    const record = await this.inner.findById(input.generationId);
    if (record) await this.authorize(record.workspaceId, userId);
    return this.inner.reconcile(input);
  }
}
