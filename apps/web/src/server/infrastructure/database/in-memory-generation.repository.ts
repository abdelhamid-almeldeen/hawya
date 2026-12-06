import { randomUUID } from "node:crypto";
import type { GenerationRepository } from "../../application/ports";
import type { CreateGenerationCommand, GenerationRecord } from "../../domain/generation";
import { NotFoundError } from "../../domain/errors";

export class InMemoryGenerationRepository implements GenerationRepository {
  private readonly rows = new Map<string, GenerationRecord>();

  async create(command: CreateGenerationCommand): Promise<GenerationRecord> {
    const existing = await this.findByIdempotencyKey(command.workspaceId, command.idempotencyKey);
    if (existing) return existing;

    const now = new Date().toISOString();
    const record: GenerationRecord = {
      id: randomUUID(),
      workspaceId: command.workspaceId,
      projectId: command.projectId,
      providerConnectionId: command.providerConnectionId,
      providerRequestId: null,
      capability: command.capability,
      status: "pending",
      prompt: command.prompt,
      negativePrompt: command.negativePrompt ?? null,
      parameters: command.parameters ?? {},
      outputAssetIds: [],
      error: null,
      idempotencyKey: command.idempotencyKey,
      correlationId: command.correlationId,
      createdBy: command.createdBy ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(record.id, record);
    return record;
  }

  async updateStatus(
    id: string,
    status: GenerationRecord["status"],
    patch: Partial<GenerationRecord> = {},
  ): Promise<GenerationRecord> {
    const existing = this.rows.get(id);
    if (!existing) throw new NotFoundError("Generation not found", { id });
    const updated: GenerationRecord = {
      ...existing,
      ...patch,
      status,
      updatedAt: new Date().toISOString(),
    };
    this.rows.set(id, updated);
    return updated;
  }

  async findById(id: string): Promise<GenerationRecord | null> {
    return this.rows.get(id) ?? null;
  }

  async findByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string,
  ): Promise<GenerationRecord | null> {
    for (const row of this.rows.values()) {
      if (row.workspaceId === workspaceId && row.idempotencyKey === idempotencyKey) {
        return row;
      }
    }
    return null;
  }

  async listByWorkspace(workspaceId: string, projectId?: string): Promise<GenerationRecord[]> {
    return [...this.rows.values()]
      .filter(
        (row) =>
          row.workspaceId === workspaceId && (!projectId || row.projectId === projectId),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}
