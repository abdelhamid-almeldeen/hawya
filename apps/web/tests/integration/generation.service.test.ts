import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { GenerationService } from "../../src/server/application/generation.service";
import type { GenerationRepository, LoggerPort } from "../../src/server/application/ports";
import type { GenerationRecord } from "../../src/server/domain/generation";
import { InMemoryProviderAdapter } from "../../src/server/infrastructure/ai/in-memory.adapter";
import { InMemoryQueue } from "../../src/server/jobs/queue";

class RecordingLogger implements LoggerPort {
  readonly warnings: Array<{ message: string; fields?: Record<string, unknown> }> = [];
  debug(): void {}
  info(): void {}
  warn(message: string, fields?: Record<string, unknown>): void {
    this.warnings.push({ message, fields });
  }
  error(): void {}
}

class InMemoryGenerationRepository implements GenerationRepository {
  private readonly rows = new Map<string, GenerationRecord>();

  async create(command: {
    workspaceId: string;
    projectId: string | null;
    providerConnectionId: string | null;
    capability: "text" | "image_generation";
    prompt: string;
    idempotencyKey: string;
    correlationId: string;
  }): Promise<GenerationRecord> {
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
      outputAssetIds: [],
      error: null,
      idempotencyKey: command.idempotencyKey,
      correlationId: command.correlationId,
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
    const record = this.rows.get(id);
    if (!record) throw new Error("Generation not found");
    const updated: GenerationRecord = {
      ...record,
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

  async listByWorkspace(workspaceId: string): Promise<GenerationRecord[]> {
    return [...this.rows.values()].filter((row) => row.workspaceId === workspaceId);
  }
}

function buildService() {
  const queue = new InMemoryQueue();
  const enqueued: string[] = [];
  queue.register("generation.image_generation", async () => {
    enqueued.push("generation.image_generation");
  });
  const generations = new InMemoryGenerationRepository();
  const logger = new RecordingLogger();
  const service = new GenerationService(
    new Map([["openai", new InMemoryProviderAdapter({ provider: "openai" })]]),
    generations,
    queue,
    logger,
  );
  return { service, enqueued, generations, logger };
}

describe("GenerationService", () => {
  it("creates a pending generation and enqueues a job", async () => {
    const { service, enqueued } = buildService();
    const record = await service.requestGeneration({
      workspaceId: "workspace-1",
      provider: "openai",
      capability: "image_generation",
      prompt: "A product photo",
    });
    expect(record.status).toBe("pending");
    expect(record.idempotencyKey).toContain("workspace-1");
    expect(enqueued).toEqual(["generation.image_generation"]);
  });

  it("rejects a capability the provider does not support", async () => {
    const { service } = buildService();
    await expect(
      service.requestGeneration({
        workspaceId: "workspace-1",
        provider: "openai",
        capability: "video_generation",
        prompt: "A video",
      }),
    ).rejects.toThrow(/does not support/);
  });

  it("refuses to auto-retry an ambiguous generation", async () => {
    const { service } = buildService();
    const record = await service.requestGeneration({
      workspaceId: "workspace-1",
      provider: "openai",
      capability: "image_generation",
      prompt: "A product photo",
    });
    expect(service.isRetryable(record)).toBe(false);
  });

  it("requires reconciliation before retrying an unknown result", async () => {
    const { service } = buildService();
    const record = await service.requestGeneration({
      workspaceId: "workspace-1",
      provider: "openai",
      capability: "image_generation",
      prompt: "A product photo",
    });
    // Ambiguous statuses are surfaced for reconciliation, not auto-retried.
    const reconciled = await service.reconcile({ generationId: record.id, provider: "openai" });
    expect(reconciled.status).toBe("pending");
  });

  it("refuses to reconcile a generation that already completed", async () => {
    const { service, generations } = buildService();
    const record = await service.requestGeneration({
      workspaceId: "workspace-1",
      provider: "openai",
      capability: "image_generation",
      prompt: "A product photo",
    });
    await generations.updateStatus(record.id, "succeeded");
    await expect(
      service.reconcile({ generationId: record.id, provider: "openai" }),
    ).rejects.toThrow(/terminal state/);
  });

  it("logs providerRequestId (not providerConnectionId) during reconciliation", async () => {
    const { service, generations, logger } = buildService();
    const record = await service.requestGeneration({
      workspaceId: "workspace-1",
      providerConnectionId: "conn-abc",
      provider: "openai",
      capability: "image_generation",
      prompt: "A product photo",
    });
    await generations.updateStatus(record.id, "unknown", {
      providerRequestId: "req_vendor_999",
    });

    await service.reconcile({ generationId: record.id, provider: "openai" });
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]?.fields?.providerRequestId).toBe("req_vendor_999");
  });

  it("deduplicates repeated requests sharing the same workspace-scoped idempotencyKey", async () => {
    const { service, enqueued } = buildService();
    const first = await service.requestGeneration({
      workspaceId: "workspace-1",
      provider: "openai",
      capability: "image_generation",
      prompt: "A product photo",
      idempotencyKey: "dup-key",
    });
    const second = await service.requestGeneration({
      workspaceId: "workspace-1",
      provider: "openai",
      capability: "image_generation",
      prompt: "A product photo",
      idempotencyKey: "dup-key",
    });
    const otherWorkspace = await service.requestGeneration({
      workspaceId: "workspace-2",
      provider: "openai",
      capability: "image_generation",
      prompt: "A product photo",
      idempotencyKey: "dup-key",
    });

    expect(second.id).toBe(first.id);
    expect(otherWorkspace.id).not.toBe(first.id);
    expect(enqueued).toHaveLength(2);
  });
});
