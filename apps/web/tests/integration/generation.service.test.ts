import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { ProviderKind } from "@hawya/shared";
import { GenerationService } from "../../src/server/application/generation.service";
import { GenerationWorker } from "../../src/server/application/generation-worker";
import type {
  GenerationRepository,
  LoggerPort,
  ProviderPort,
} from "../../src/server/application/ports";
import type { GenerationRecord } from "../../src/server/domain/generation";
import { ProviderError } from "../../src/server/domain/provider/types";
import { InMemoryProviderAdapter } from "../../src/server/infrastructure/ai/in-memory.adapter";
import { InMemoryQueue } from "../../src/server/jobs/queue";
import { InMemoryRateLimiter } from "../../src/server/security/rate-limit";
import {
  InMemoryProviderConnectionRepository,
  ProviderConnectionService,
} from "../../src/modules/ai-providers/services";
import { GenerationModuleService } from "../../src/modules/generations/services";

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

  it("clears stale error when provider reconciliation returns error: null", async () => {
    const queue = new InMemoryQueue();
    queue.register("generation.image_generation", async () => {});
    const generations = new InMemoryGenerationRepository();
    const logger = new RecordingLogger();
    const baseAdapter = new InMemoryProviderAdapter({ provider: "openai" });
    baseAdapter.reconcileGeneration = async (providerRequestId) => ({
      status: "succeeded",
      providerRequestId,
      error: null,
    });
    const service = new GenerationService(
      new Map([["openai", baseAdapter]]),
      generations,
      queue,
      logger,
    );

    const record = await service.requestGeneration({
      workspaceId: "workspace-1",
      provider: "openai",
      capability: "image_generation",
      prompt: "A product photo",
    });
    await generations.updateStatus(record.id, "unknown", {
      providerRequestId: "req_clear_1",
      error: { category: "timeout", message: "Timed out" },
    });

    const reconciled = await service.reconcile({
      generationId: record.id,
      provider: "openai",
      secretRef: "dev:abc",
    });
    expect(reconciled.status).toBe("succeeded");
    expect(reconciled.error).toBeNull();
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

describe("GenerationWorker and GenerationModuleService", () => {
  it("executes queued image generation, stores PNG asset, and marks succeeded", async () => {
    const queue = new InMemoryQueue();
    const generations = new InMemoryGenerationRepository();
    const connectionsRepo = new InMemoryProviderConnectionRepository();
    const connectionsService = new ProviderConnectionService(connectionsRepo);
    const logger = new RecordingLogger();

    const conn = await connectionsRepo.create({
      workspaceId: "11111111-1111-4111-8111-111111111111",
      provider: "other",
      label: "Local Stub",
      secretRef: "dev:abc",
      capabilities: ["image_generation"],
    });

    const storedAssets: Array<{ id: string; bytes: Uint8Array; contentType: string }> = [];
    const providers = new Map<string, ProviderPort>([
      ["other", new InMemoryProviderAdapter({ provider: "other" })],
    ]) as ReadonlyMap<"other", ProviderPort>;

    const worker = new GenerationWorker(
      providers,
      generations,
      { findConnection: (id) => connectionsRepo.findById(id) },
      {
        storeGeneratedAsset: async (params) => {
          const id = randomUUID();
          storedAssets.push({ id, bytes: params.bytes, contentType: params.contentType });
          return { id };
        },
      },
      logger,
    );
    queue.register("generation.image_generation", (payload) => worker.processImageJob(payload));

    const inner = new GenerationService(providers, generations, queue, logger);
    const moduleService = new GenerationModuleService(
      inner,
      async (workspaceId, userId) => ({ workspaceId, userId, role: "member" }),
      {
        connections: connectionsService,
        rateLimiter: new InMemoryRateLimiter(10, 60_000),
        generations,
      },
    );

    const record = await moduleService.request("user-1", {
      workspaceId: "11111111-1111-4111-8111-111111111111",
      providerConnectionId: conn.id,
      provider: "other",
      capability: "image_generation",
      prompt: "Warm coffee studio shot",
    });

    expect(record.status).toBe("pending");
    const completed = await generations.findById(record.id);
    expect(completed?.status).toBe("succeeded");
    expect(completed?.providerRequestId).toBe("mem_img_0");
    expect(completed?.outputAssetIds).toHaveLength(1);
    expect(storedAssets).toHaveLength(1);
    expect(storedAssets[0]?.contentType).toBe("image/png");
  });

  it("maps timeout errors to unknown (non-retryable) and content_policy to failed (retryable)", async () => {
    const queue = new InMemoryQueue();
    const generations = new InMemoryGenerationRepository();
    const connectionsRepo = new InMemoryProviderConnectionRepository();
    const connectionsService = new ProviderConnectionService(connectionsRepo);
    const logger = new RecordingLogger();

    const conn = await connectionsRepo.create({
      workspaceId: "11111111-1111-4111-8111-111111111111",
      provider: "openai",
      label: "OpenAI",
      secretRef: "dev:abc",
      capabilities: ["image_generation"],
    });

    let mode: "timeout" | "content_policy" | "succeed" = "timeout";
    const fakePort: ProviderPort = {
      provider: "openai",
      supports: (cap) => cap === "image_generation",
      validateConnection: async () => ({
        ok: true,
        capabilities: ["image_generation"],
        models: [],
      }),
      generateImage: async () => {
        if (mode === "timeout") throw new ProviderError("timeout", "Timed out", false);
        if (mode === "content_policy") throw new ProviderError("content_policy", "Blocked", false);
        return {
          providerRequestId: "req_retry_ok",
          assetIds: [],
          generatedImages: [{ bytes: new Uint8Array([1, 2, 3]), contentType: "image/png" }],
        };
      },
    };

    const providers = new Map<ProviderKind, ProviderPort>([["openai", fakePort]]);
    const worker = new GenerationWorker(
      providers,
      generations,
      { findConnection: (id) => connectionsRepo.findById(id) },
      { storeGeneratedAsset: async () => ({ id: randomUUID() }) },
      logger,
    );
    queue.register("generation.image_generation", (payload) => worker.processImageJob(payload));

    const inner = new GenerationService(providers, generations, queue, logger);
    const moduleService = new GenerationModuleService(
      inner,
      async (workspaceId, userId) => ({ workspaceId, userId, role: "member" }),
      { connections: connectionsService, generations },
    );

    const timedOut = await moduleService.request("user-1", {
      workspaceId: "11111111-1111-4111-8111-111111111111",
      providerConnectionId: conn.id,
      provider: "openai",
      capability: "image_generation",
      prompt: "Prompt 1",
    });

    const afterTimeout = await generations.findById(timedOut.id);
    expect(afterTimeout?.status).toBe("unknown");
    await expect(moduleService.retry("user-1", timedOut.id)).rejects.toThrow(/reconciled/);
    const reconciled = await moduleService.reconcile("user-1", {
      generationId: timedOut.id,
      provider: "openai",
    });
    expect(reconciled.status).toBe("unknown");

    mode = "content_policy";
    const rejected = await moduleService.request("user-1", {
      workspaceId: "11111111-1111-4111-8111-111111111111",
      providerConnectionId: conn.id,
      provider: "openai",
      capability: "image_generation",
      prompt: "Prompt 2",
    });
    const afterRejected = await generations.findById(rejected.id);
    expect(afterRejected?.status).toBe("failed");

    mode = "succeed";
    const retried = await moduleService.retry("user-1", rejected.id);
    expect(retried.id).not.toBe(rejected.id);
    const retriedDone = await generations.findById(retried.id);
    expect(retriedDone?.status).toBe("succeeded");
  });

  it("queries port.reconcileGeneration with providerRequestId and updates resolved status", async () => {
    const queue = new InMemoryQueue();
    const generations = new InMemoryGenerationRepository();
    const connectionsRepo = new InMemoryProviderConnectionRepository();
    const connectionsService = new ProviderConnectionService(connectionsRepo);
    const logger = new RecordingLogger();

    const conn = await connectionsRepo.create({
      workspaceId: "11111111-1111-4111-8111-111111111111",
      provider: "openai",
      label: "OpenAI",
      secretRef: "dev:secret-ref-1",
      capabilities: ["image_generation"],
    });

    const fakePort: ProviderPort = {
      provider: "openai",
      supports: (cap) => cap === "image_generation",
      validateConnection: async () => ({
        ok: true,
        capabilities: ["image_generation"],
        models: [],
      }),
      generateImage: async () => {
        throw new ProviderError("timeout", "Timed out", false, {
          providerRequestId: "req_ambiguous_777",
        });
      },
      reconcileGeneration: async (providerRequestId, secretRef) => {
        expect(providerRequestId).toBe("req_ambiguous_777");
        expect(secretRef).toBe("dev:secret-ref-1");
        return {
          status: "failed",
          providerRequestId,
          error: { category: "timeout", message: "Confirmed failed at provider" },
        };
      },
    };

    const providers = new Map<ProviderKind, ProviderPort>([["openai", fakePort]]);
    const worker = new GenerationWorker(
      providers,
      generations,
      { findConnection: (id) => connectionsRepo.findById(id) },
      { storeGeneratedAsset: async () => ({ id: randomUUID() }) },
      logger,
    );
    queue.register("generation.image_generation", (payload) => worker.processImageJob(payload));

    const inner = new GenerationService(providers, generations, queue, logger);
    const moduleService = new GenerationModuleService(
      inner,
      async (workspaceId, userId) => ({ workspaceId, userId, role: "member" }),
      { connections: connectionsService, generations },
    );

    const requested = await moduleService.request("user-1", {
      workspaceId: "11111111-1111-4111-8111-111111111111",
      providerConnectionId: conn.id,
      capability: "image_generation",
      prompt: "Prompt 1",
    });

    const before = await generations.findById(requested.id);
    expect(before?.status).toBe("unknown");
    expect(before?.providerRequestId).toBe("req_ambiguous_777");

    const reconciled = await moduleService.reconcile("user-1", { generationId: requested.id });
    expect(reconciled.status).toBe("failed");
    expect(reconciled.error?.message).toBe("Confirmed failed at provider");
  });
});
