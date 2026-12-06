import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { PLATFORM_DIMENSIONS } from "@hawya/shared";
import {
  InMemoryProviderConnectionRepository,
  ProviderConnectionManagementService,
  ProviderConnectionService,
} from "../../src/modules/ai-providers/services";
import { BrandAssetService, InMemoryBrandAssetRepository } from "../../src/modules/assets/services";
import { BrandKitService, InMemoryBrandKitRepository } from "../../src/modules/brands/services";
import {
  DesignVersionService,
  InMemoryDesignVersionRepository,
} from "../../src/modules/composition/services";
import {
  CreativeBriefService,
  InMemoryCreativeBriefRepository,
} from "../../src/modules/creative-briefs/services";
import { GenerationModuleService } from "../../src/modules/generations/services";
import { InMemoryProjectRepository, ProjectService } from "../../src/modules/projects/services";
import {
  InMemoryWorkspaceRepository,
  WorkspaceService,
} from "../../src/modules/workspaces/services";
import { CompositionService } from "../../src/server/application/composition.service";
import { GenerationService } from "../../src/server/application/generation.service";
import { GenerationWorker } from "../../src/server/application/generation-worker";
import { InMemoryProviderAdapter } from "../../src/server/infrastructure/ai/in-memory.adapter";
import { ProviderRegistry } from "../../src/server/infrastructure/ai/registry";
import { InMemoryGenerationRepository } from "../../src/server/infrastructure/database/in-memory-generation.repository";
import { SharpRenderAdapter } from "../../src/server/infrastructure/rendering/sharp-render.adapter";
import { InMemoryStorageAdapter } from "../../src/server/infrastructure/storage/in-memory";
import { InMemoryQueue } from "../../src/server/jobs/queue";
import { LoggerAuditAdapter } from "../../src/server/security/audit";
import { InMemoryRateLimiter } from "../../src/server/security/rate-limit";
import { AesGcmSecretsAdapter } from "../../src/server/security/secrets";
import { SilentLogger } from "../fixtures/logger";

describe("V1 end-to-end module workflows (Seam 1)", () => {
  it("executes workspace -> brand kit -> asset -> brief -> provider -> generation -> composition -> version -> export and enforces roles & isolation", async () => {
    const ownerId = randomUUID();
    const memberId = randomUUID();
    const viewerId = randomUUID();
    const outsiderId = randomUUID();

    const logger = new SilentLogger();
    const audit = new LoggerAuditAdapter(logger);
    const storage = new InMemoryStorageAdapter();
    const secrets = new AesGcmSecretsAdapter("test-key", "master-secret");
    const registry = new ProviderRegistry();
    registry.register(
      new InMemoryProviderAdapter({
        provider: "other",
        capabilities: ["text", "image_generation", "image_editing"],
      }),
    );

    const workspaceRepo = new InMemoryWorkspaceRepository();
    const workspaces = new WorkspaceService(workspaceRepo);
    const brandKits = new BrandKitService(new InMemoryBrandKitRepository());
    const brandAssets = new BrandAssetService(new InMemoryBrandAssetRepository(), storage, audit);
    const briefs = new CreativeBriefService(new InMemoryCreativeBriefRepository());
    const connectionRepo = new InMemoryProviderConnectionRepository();
    const connections = new ProviderConnectionService(connectionRepo);
    const providerMgmt = new ProviderConnectionManagementService(
      connectionRepo,
      secrets,
      registry,
      audit,
    );
    const projects = new ProjectService(new InMemoryProjectRepository());
    const designVersions = new DesignVersionService(new InMemoryDesignVersionRepository());
    const generationsRepo = new InMemoryGenerationRepository();
    const queue = new InMemoryQueue();
    const worker = new GenerationWorker(
      registry.asMap(),
      generationsRepo,
      { findConnection: (id) => connectionRepo.findById(id) },
      brandAssets,
      logger,
    );
    queue.register("generation.image_generation", (payload) => worker.processImageJob(payload));
    const genService = new GenerationService(registry.asMap(), generationsRepo, queue, logger);
    const generations = new GenerationModuleService(
      genService,
      (wsId, uId) => workspaces.authorize(wsId, uId),
      {
        connections,
        rateLimiter: new InMemoryRateLimiter(10, 60_000),
        audit,
        generations: generationsRepo,
      },
    );

    // 1. Workspace creation + role assignment
    const ws = await workspaces.create(ownerId, { name: "Noor Roasters" });
    workspaceRepo.addMember(ws.id, memberId, "member");
    workspaceRepo.addMember(ws.id, viewerId, "viewer");
    const otherWs = await workspaces.create(outsiderId, { name: "Other Co" });

    // Outsider denied
    await expect(workspaces.authorize(ws.id, outsiderId)).rejects.toThrow(/not a member/);

    // 2. Brand kit CRUD + viewer read-only enforcement
    const kit = await brandKits.create(
      ws.id,
      {
        name: "Primary Brand",
        primaryColor: "#111827",
        secondaryColor: "#F9FAFB",
        accentColor: "#D97706",
        headingFont: "Plus Jakarta Sans",
        bodyFont: "Inter",
        toneOfVoice: "friendly",
        guidelines: "Warm daylight studio lighting.",
      },
      "member",
    );
    await expect(brandKits.create(ws.id, { name: "Viewer Kit" }, "viewer")).rejects.toThrow(
      /read-only/,
    );
    await expect(brandKits.get(otherWs.id, kit.id)).rejects.toThrow(/another workspace/);

    // 3. Two-step private logo asset upload
    const logoPng = new Uint8Array(
      await sharp({
        create: {
          width: 64,
          height: 64,
          channels: 4,
          background: { r: 20, g: 20, b: 20, alpha: 1 },
        },
      })
        .png()
        .toBuffer(),
    );
    const uploadReq = await brandAssets.requestUpload(
      ws.id,
      {
        fileName: "logo.png",
        contentType: "image/png",
        byteSize: logoPng.byteLength,
        kind: "logo",
      },
      "member",
    );
    await storage.putObject(uploadReq.storagePath, logoPng, "image/png");
    const logoAsset = await brandAssets.finalizeUpload(
      ws.id,
      memberId,
      {
        id: uploadReq.assetId,
        storagePath: uploadReq.storagePath,
        fileName: "logo.png",
        contentType: "image/png",
        byteSize: logoPng.byteLength,
        kind: "logo",
        brandKitId: kit.id,
      },
      "member",
    );

    // 4. Creative brief validation + deterministic prompt
    await expect(
      briefs.create(
        ws.id,
        memberId,
        { title: "Bad Story", platform: "instagram_story", aspectRatio: "1:1" },
        "member",
      ),
    ).rejects.toThrow(/9:16/);
    const brief = await briefs.create(
      ws.id,
      memberId,
      {
        title: "Cold Brew Launch",
        brandKitId: kit.id,
        objective: "Boost afternoon sales",
        platform: "instagram_post",
        aspectRatio: "4:5",
        headline: "Cool Down Today",
        callToAction: "Order Now",
      },
      "member",
    );
    const prompt = briefs.renderPrompt(brief, kit);
    expect(prompt).toContain("Typography: heading Plus Jakarta Sans, body Inter");

    // 5. Provider connection: member blocked, owner allowed, secret masked
    await expect(
      providerMgmt.createWithApiKey({
        workspaceId: ws.id,
        actorId: memberId,
        role: "member",
        input: {
          provider: "other",
          label: "Blocked",
          apiKey: "secret-1234",
          capabilities: ["image_generation"],
        },
      }),
    ).rejects.toThrow(/admins and owners/);

    const conn = await providerMgmt.createWithApiKey({
      workspaceId: ws.id,
      actorId: ownerId,
      role: "owner",
      input: {
        provider: "other",
        label: "Local Generator",
        apiKey: "sk-local-demo-9876",
        capabilities: ["image_generation"],
      },
    });
    expect(JSON.stringify(conn)).not.toContain("sk-local-demo-9876");
    const validation = await providerMgmt.validate({
      workspaceId: ws.id,
      actorId: ownerId,
      role: "owner",
      connectionId: conn.id,
    });
    expect(validation.ok).toBe(true);

    // 6. Project & Generation
    const project = await projects.create(
      ws.id,
      memberId,
      { name: "Summer Campaign", brandKitId: kit.id, briefId: brief.id },
      "member",
    );
    await projects.updateStatus(ws.id, project.id, "in_progress", "member");

    const gen = await generations.request(memberId, {
      workspaceId: ws.id,
      projectId: project.id,
      providerConnectionId: conn.id,
      capability: "image_generation",
      prompt,
    });
    const doneGen = await generationsRepo.findById(gen.id);
    expect(doneGen?.status).toBe("succeeded");
    const bgAssetId = doneGen?.outputAssetIds[0] ?? null;
    expect(bgAssetId).not.toBeNull();

    // 7. Composition, immutable sequential versions, restore, and platform render
    const v1 = await designVersions.saveVersion(
      ws.id,
      memberId,
      {
        projectId: project.id,
        backgroundAssetId: bgAssetId,
        aspectRatio: "4:5",
        layers: [
          {
            id: randomUUID(),
            type: "logo",
            content: "",
            assetId: logoAsset.id,
            position: { x: 0.05, y: 0.05 },
            size: { width: 0.15, height: 0.12 },
            zIndex: 2,
            style: null,
          },
          {
            id: randomUUID(),
            type: "text",
            content: brief.headline ?? "Cold Brew",
            assetId: null,
            position: { x: 0.06, y: 0.15 },
            size: { width: 0.88, height: 0.12 },
            zIndex: 3,
            style: { color: "#111827" },
          },
          {
            id: randomUUID(),
            type: "call_to_action",
            content: brief.callToAction ?? "Order Now",
            assetId: null,
            position: { x: 0.06, y: 0.82 },
            size: { width: 0.35, height: 0.08 },
            zIndex: 4,
            style: { backgroundColor: "#D97706", color: "#FFFFFF" },
          },
        ],
      },
      "member",
    );
    expect(v1.version).toBe(1);

    const v2 = await designVersions.restoreVersion(ws.id, memberId, v1.id, "member");
    expect(v2.version).toBe(2);

    const composition = new CompositionService();
    const renderer = new SharpRenderAdapter();
    const bgObj = await storage.getObject((await brandAssets.get(ws.id, bgAssetId!)).storagePath);
    const logoObj = await storage.getObject(logoAsset.storagePath);
    const targetDims = PLATFORM_DIMENSIONS.linkedin_post;
    const exported = await renderer.render({
      document: v2.composition,
      boxes: composition.computeLayout(v2.composition.aspectRatio, v2.composition.layers),
      targetWidth: targetDims.width,
      targetHeight: targetDims.height,
      format: "png",
      assets: new Map([
        [bgAssetId!, bgObj],
        [logoAsset.id, logoObj],
      ]),
    });

    const meta = await sharp(exported.bytes).metadata();
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(1200);
  });
});
