import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { GenerationService } from "../../src/server/application/generation.service";
import type { GenerationRepository } from "../../src/server/application/ports";
import type { GenerationRecord } from "../../src/server/domain/generation";
import { InMemoryProviderAdapter } from "../../src/server/infrastructure/ai/in-memory.adapter";
import { InMemoryQueue } from "../../src/server/jobs/queue";
import { SilentLogger } from "../fixtures/logger";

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

  async updateStatus(id: string, status: GenerationRecord["status"]): Promise<GenerationRecord> {
    const record = this.rows.get(id);
    if (!record) throw new Error("Generation not found");
    const updated: GenerationRecord = { ...record, status, updatedAt: new Date().toISOString() };
    this.rows.set(id, updated);
    return updated;
  }

  async findById(id: string): Promise<GenerationRecord | null> {
    return this.rows.get(id) ?? null;
  }
}

function buildService() {
  const queue = new InMemoryQueue();
  const enqueued: string[] = [];
  queue.register("generation.image_generation", async () => {
    enqueued.push("generation.image_generation");
  });
  const generations = new InMemoryGenerationRepository();
  const service = new GenerationService(
    new Map([["openai", new InMemoryProviderAdapter({ provider: "openai" })]]),
    generations,
    queue,
    new SilentLogger(),
  );
  return { service, enqueued, generations };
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
});
