import "server-only";
import { GenerationService } from "@/server/application/generation.service";
import { GenerationWorker } from "@/server/application/generation-worker";
import type {
  AuditPort,
  BrandAssetRepository,
  BrandKitRepository,
  CreativeBriefRepository,
  DesignVersionRepository,
  GenerationRepository,
  ProjectRepository,
  ProviderConnectionRepository,
  RenderPort,
  SecretsPort,
  StoragePort,
  WorkspaceRepository,
} from "@/server/application/ports";
import { getEnv, hasSupabaseConfig } from "@/server/config/env";
import { InMemoryProviderAdapter } from "@/server/infrastructure/ai/in-memory.adapter";
import { OpenAiProviderAdapter } from "@/server/infrastructure/ai/openai.adapter";
import { ProviderRegistry } from "@/server/infrastructure/ai/registry";
import { InMemoryGenerationRepository } from "@/server/infrastructure/database/in-memory-generation.repository";
import { SupabaseAuditAdapter } from "@/server/infrastructure/database/repositories/supabase-audit.adapter";
import { SupabaseBrandAssetRepository } from "@/server/infrastructure/database/repositories/supabase-brand-asset.repository";
import { SupabaseBrandKitRepository } from "@/server/infrastructure/database/repositories/supabase-brand-kit.repository";
import { SupabaseCreativeBriefRepository } from "@/server/infrastructure/database/repositories/supabase-creative-brief.repository";
import { SupabaseDesignVersionRepository } from "@/server/infrastructure/database/repositories/supabase-design-version.repository";
import { SupabaseGenerationRepository } from "@/server/infrastructure/database/repositories/supabase-generation.repository";
import { SupabaseProjectRepository } from "@/server/infrastructure/database/repositories/supabase-project.repository";
import { SupabaseProviderConnectionRepository } from "@/server/infrastructure/database/repositories/supabase-provider-connection.repository";
import { SupabaseWorkspaceRepository } from "@/server/infrastructure/database/repositories/supabase-workspace.repository";
import { SharpRenderAdapter } from "@/server/infrastructure/rendering/sharp-render.adapter";
import { InMemoryStorageAdapter } from "@/server/infrastructure/storage/in-memory";
import { SupabaseStorageAdapter } from "@/server/infrastructure/storage/supabase";
import { InMemoryQueue } from "@/server/jobs/queue";
import { logger } from "@/server/observability/logger";
import { LoggerAuditAdapter } from "@/server/security/audit";
import { InMemoryRateLimiter } from "@/server/security/rate-limit";
import { createSecretsPort } from "@/server/security/secrets";
import {
  InMemoryProviderConnectionRepository,
  ProviderConnectionManagementService,
  ProviderConnectionService,
} from "@/modules/ai-providers/services";
import { BrandAssetService, InMemoryBrandAssetRepository } from "@/modules/assets/services";
import { BrandKitService, InMemoryBrandKitRepository } from "@/modules/brands/services";
import {
  DesignVersionService,
  InMemoryDesignVersionRepository,
} from "@/modules/composition/services";
import {
  CreativeBriefService,
  InMemoryCreativeBriefRepository,
} from "@/modules/creative-briefs/services";
import { GenerationModuleService } from "@/modules/generations/services";
import { InMemoryProjectRepository, ProjectService } from "@/modules/projects/services";
import { InMemoryWorkspaceRepository, WorkspaceService } from "@/modules/workspaces/services";

type DevMemoryStores = {
  workspaces: WorkspaceRepository;
  brandKits: BrandKitRepository;
  brandAssets: BrandAssetRepository;
  creativeBriefs: CreativeBriefRepository;
  providerConnections: ProviderConnectionRepository;
  projects: ProjectRepository;
  designVersions: DesignVersionRepository;
  generations: GenerationRepository;
  storage: StoragePort;
};

const globalForHawya = globalThis as typeof globalThis & {
  __hawyaDevStores?: DevMemoryStores;
  __hawyaGenerationLimiter?: InMemoryRateLimiter;
  __hawyaProviderLimiter?: InMemoryRateLimiter;
  __hawyaExportLimiter?: InMemoryRateLimiter;
  __hawyaUploadLimiter?: InMemoryRateLimiter;
};

function getDevStores(): DevMemoryStores {
  if (!globalForHawya.__hawyaDevStores) {
    globalForHawya.__hawyaDevStores = {
      workspaces: new InMemoryWorkspaceRepository(),
      brandKits: new InMemoryBrandKitRepository(),
      brandAssets: new InMemoryBrandAssetRepository(),
      creativeBriefs: new InMemoryCreativeBriefRepository(),
      providerConnections: new InMemoryProviderConnectionRepository(),
      projects: new InMemoryProjectRepository(),
      designVersions: new InMemoryDesignVersionRepository(),
      generations: new InMemoryGenerationRepository(),
      storage: new InMemoryStorageAdapter(),
    };
  }
  return globalForHawya.__hawyaDevStores;
}

export function getGenerationRateLimiter(): InMemoryRateLimiter {
  if (!globalForHawya.__hawyaGenerationLimiter) {
    globalForHawya.__hawyaGenerationLimiter = new InMemoryRateLimiter(20, 60_000);
  }
  return globalForHawya.__hawyaGenerationLimiter;
}

export function getProviderConnectionRateLimiter(): InMemoryRateLimiter {
  if (!globalForHawya.__hawyaProviderLimiter) {
    globalForHawya.__hawyaProviderLimiter = new InMemoryRateLimiter(20, 60_000);
  }
  return globalForHawya.__hawyaProviderLimiter;
}

export function getExportRateLimiter(): InMemoryRateLimiter {
  if (!globalForHawya.__hawyaExportLimiter) {
    globalForHawya.__hawyaExportLimiter = new InMemoryRateLimiter(30, 60_000);
  }
  return globalForHawya.__hawyaExportLimiter;
}

export function getAssetUploadRateLimiter(): InMemoryRateLimiter {
  if (!globalForHawya.__hawyaUploadLimiter) {
    globalForHawya.__hawyaUploadLimiter = new InMemoryRateLimiter(40, 60_000);
  }
  return globalForHawya.__hawyaUploadLimiter;
}

export type ServerContainer = {
  workspaces: WorkspaceService;
  brandKits: BrandKitService;
  brandAssets: BrandAssetService;
  creativeBriefs: CreativeBriefService;
  providerConnections: ProviderConnectionService;
  providerManagement: ProviderConnectionManagementService;
  projects: ProjectService;
  designVersions: DesignVersionService;
  generations: GenerationModuleService;
  generationsRepo: GenerationRepository;
  storage: StoragePort;
  renderer: RenderPort;
  secrets: SecretsPort;
  audit: AuditPort;
  registry: ProviderRegistry;
  queue: InMemoryQueue;
};

class LazySecretsPort implements SecretsPort {
  private instance: SecretsPort | null = null;

  private resolve(): SecretsPort {
    if (!this.instance) {
      this.instance = createSecretsPort();
    }
    return this.instance;
  }

  encrypt(plaintext: string): Promise<{ ref: string }> {
    return this.resolve().encrypt(plaintext);
  }

  decrypt(ref: string): Promise<string> {
    return this.resolve().decrypt(ref);
  }

  delete(ref: string): Promise<void> {
    return this.resolve().delete(ref);
  }
}

export function createServerContainer(): ServerContainer {
  const useSupabase = hasSupabaseConfig();
  const devStores = useSupabase ? null : getDevStores();

  const workspaceRepo = useSupabase ? new SupabaseWorkspaceRepository() : devStores!.workspaces;
  const brandKitRepo = useSupabase ? new SupabaseBrandKitRepository() : devStores!.brandKits;
  const brandAssetRepo = useSupabase ? new SupabaseBrandAssetRepository() : devStores!.brandAssets;
  const briefRepo = useSupabase ? new SupabaseCreativeBriefRepository() : devStores!.creativeBriefs;
  const connectionRepo = useSupabase
    ? new SupabaseProviderConnectionRepository()
    : devStores!.providerConnections;
  const projectRepo = useSupabase ? new SupabaseProjectRepository() : devStores!.projects;
  const designVersionRepo = useSupabase
    ? new SupabaseDesignVersionRepository()
    : devStores!.designVersions;
  const generationsRepo = useSupabase ? new SupabaseGenerationRepository() : devStores!.generations;

  const storage: StoragePort = useSupabase ? new SupabaseStorageAdapter() : devStores!.storage;
  const audit: AuditPort = useSupabase
    ? new SupabaseAuditAdapter(logger)
    : new LoggerAuditAdapter(logger);
  const secrets: SecretsPort = new LazySecretsPort();

  const registry = new ProviderRegistry();
  registry.register(new OpenAiProviderAdapter({ secrets }));
  if (getEnv().NODE_ENV !== "production") {
    registry.register(
      new InMemoryProviderAdapter({
        provider: "other",
        capabilities: ["text", "image_generation", "image_editing"],
      }),
    );
  }

  const queue = new InMemoryQueue();
  const workspaces = new WorkspaceService(workspaceRepo);
  const brandAssets = new BrandAssetService(brandAssetRepo, storage, audit);
  const providerConnections = new ProviderConnectionService(connectionRepo);

  const worker = new GenerationWorker(
    registry.asMap(),
    generationsRepo,
    { findConnection: (id) => connectionRepo.findById(id) },
    brandAssets,
    logger,
  );
  queue.register("generation.image_generation", (payload) => worker.processImageJob(payload));
  queue.register("generation.text", (payload) => worker.processTextJob(payload));

  const generationService = new GenerationService(registry.asMap(), generationsRepo, queue, logger);
  const generations = new GenerationModuleService(
    generationService,
    (workspaceId, userId) => workspaces.authorize(workspaceId, userId),
    {
      connections: providerConnections,
      rateLimiter: getGenerationRateLimiter(),
      audit,
      generations: generationsRepo,
    },
  );

  return {
    workspaces,
    brandKits: new BrandKitService(brandKitRepo),
    brandAssets,
    creativeBriefs: new CreativeBriefService(briefRepo),
    providerConnections,
    providerManagement: new ProviderConnectionManagementService(
      connectionRepo,
      secrets,
      registry,
      audit,
    ),
    projects: new ProjectService(projectRepo),
    designVersions: new DesignVersionService(designVersionRepo),
    generations,
    generationsRepo,
    storage,
    renderer: new SharpRenderAdapter(),
    secrets,
    audit,
    registry,
    queue,
  };
}
