import type {
  AssetKind,
  Capability,
  GenerationStatus,
  ProjectStatus,
  ProviderKind,
  WorkspaceRole,
} from "@hawya/shared";
import type { AuditEvent, BackgroundJob } from "../jobs/types";
import type { CompositionDocument } from "../domain/composition";
import type {
  BrandAsset,
  BrandKit,
  CreateBrandAssetData,
  CreateBrandKitData,
  CreateCreativeBriefData,
  CreateProjectData,
  CreateProviderConnectionData,
  CreativeBrief,
  DesignVersion,
  Project,
  ProviderConnection,
  UpdateBrandKitData,
  UpdateCreativeBriefData,
  UpdateWorkspaceData,
  Workspace,
  WorkspaceMembership,
} from "../domain/entities";
import type { CreateGenerationCommand, GenerationRecord } from "../domain/generation";
import type {
  ConnectionValidationResult,
  ModelRef,
  NormalizedImageRequest,
  NormalizedTextRequest,
  ProviderResult,
} from "../domain/provider/types";
import type { ComputedBox } from "./composition.service";

export type {
  ConnectionValidationResult,
  ModelRef,
  NormalizedImageRequest,
  NormalizedTextRequest,
  ProviderResult,
};

export type ReconciliationResult = {
  status: GenerationStatus;
  providerRequestId?: string | null;
  error?: { category: string; message: string } | null;
};

/**
 * Ports (dependency-inversion boundaries) for the application layer.
 *
 * The application layer depends on these interfaces only; concrete adapters
 * live under `server/infrastructure`. This keeps business logic independent of
 * Supabase, AI vendors, email providers, and queues.
 */

export interface ProviderPort {
  readonly provider: ProviderKind;
  supports(capability: Capability): boolean;
  validateConnection(secretRef: string): Promise<ConnectionValidationResult>;
  generateImage(request: NormalizedImageRequest, secretRef: string): Promise<ProviderResult>;
  editImage?(request: NormalizedImageRequest, secretRef: string): Promise<ProviderResult>;
  generateText?(request: NormalizedTextRequest, secretRef: string): Promise<ProviderResult>;
  describeReference?(assetId: string, secretRef: string): Promise<{ description: string }>;
  listModels?(secretRef: string): Promise<ModelRef[]>;
  reconcileGeneration?(providerRequestId: string, secretRef: string): Promise<ReconciliationResult>;
}

export interface StoragePort {
  createSignedUploadUrl(
    path: string,
    contentType: string,
    expiresInSeconds: number,
  ): Promise<string>;
  createSignedReadUrl(path: string, expiresInSeconds: number): Promise<string>;
  putObject(path: string, body: Uint8Array, contentType: string): Promise<void>;
  getObject(path: string): Promise<{ bytes: Uint8Array; contentType: string }>;
  delete(path: string): Promise<void>;
}

export interface SecretsPort {
  encrypt(plaintext: string): Promise<{ ref: string }>;
  decrypt(ref: string): Promise<string>;
  delete(ref: string): Promise<void>;
}

export interface AuditPort {
  record(event: AuditEvent): Promise<void>;
}

export interface LoggerPort {
  debug(message: string, fields?: Record<string, unknown>): void;
  info(message: string, fields?: Record<string, unknown>): void;
  warn(message: string, fields?: Record<string, unknown>): void;
  error(message: string, fields?: Record<string, unknown>): void;
}

export interface QueuePort {
  enqueue(job: BackgroundJob): Promise<void>;
  hasHandler?(type: string): boolean;
}

export interface WorkspaceRepository {
  create(input: { ownerId: string; name: string; slug: string }): Promise<Workspace>;
  findBySlug(slug: string): Promise<Workspace | null>;
  findById(id: string): Promise<Workspace | null>;
  listByOwner(ownerId: string): Promise<Workspace[]>;
  listByUser(userId: string): Promise<WorkspaceMembership[]>;
  getMemberRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null>;
  update(id: string, patch: UpdateWorkspaceData): Promise<Workspace>;
  delete(id: string): Promise<void>;
}

export interface BrandKitRepository {
  create(input: { workspaceId: string } & CreateBrandKitData): Promise<BrandKit>;
  findById(id: string): Promise<BrandKit | null>;
  listByWorkspace(workspaceId: string): Promise<BrandKit[]>;
  update(id: string, input: UpdateBrandKitData): Promise<BrandKit>;
  delete(id: string): Promise<void>;
}

export interface BrandAssetRepository {
  create(input: CreateBrandAssetData): Promise<BrandAsset>;
  findById(id: string): Promise<BrandAsset | null>;
  listByWorkspace(workspaceId: string, kind?: AssetKind): Promise<BrandAsset[]>;
  delete(id: string): Promise<void>;
}

export interface CreativeBriefRepository {
  create(
    input: { workspaceId: string; createdBy: string | null } & CreateCreativeBriefData,
  ): Promise<CreativeBrief>;
  findById(id: string): Promise<CreativeBrief | null>;
  listByWorkspace(workspaceId: string): Promise<CreativeBrief[]>;
  update(id: string, input: UpdateCreativeBriefData): Promise<CreativeBrief>;
  delete(id: string): Promise<void>;
}

export interface ProviderConnectionRepository {
  create(
    input: { workspaceId: string; createdBy?: string | null } & CreateProviderConnectionData,
  ): Promise<ProviderConnection>;
  findById(id: string): Promise<ProviderConnection | null>;
  listByWorkspace(workspaceId: string): Promise<ProviderConnection[]>;
  setActive(id: string, isActive: boolean): Promise<ProviderConnection>;
  delete(id: string): Promise<void>;
}

export interface ProjectRepository {
  create(
    input: { workspaceId: string; createdBy: string | null } & CreateProjectData,
  ): Promise<Project>;
  findById(id: string): Promise<Project | null>;
  listByWorkspace(workspaceId: string): Promise<Project[]>;
  updateStatus(id: string, status: ProjectStatus): Promise<Project>;
  delete(id: string): Promise<void>;
}

export interface DesignVersionRepository {
  createNextVersion(input: {
    workspaceId: string;
    projectId: string;
    backgroundAssetId: string | null;
    composition: CompositionDocument;
    createdBy: string | null;
  }): Promise<DesignVersion>;
  findById(id: string): Promise<DesignVersion | null>;
  listByProject(workspaceId: string, projectId: string): Promise<DesignVersion[]>;
}

export interface GenerationRepository {
  create(command: CreateGenerationCommand): Promise<GenerationRecord>;
  updateStatus(
    id: string,
    status: GenerationRecord["status"],
    patch?: Partial<GenerationRecord>,
  ): Promise<GenerationRecord>;
  findById(id: string): Promise<GenerationRecord | null>;
  findByIdempotencyKey?(
    workspaceId: string,
    idempotencyKey: string,
  ): Promise<GenerationRecord | null>;
  listByWorkspace?(workspaceId: string, projectId?: string): Promise<GenerationRecord[]>;
}

export type SessionUser = {
  id: string;
  email: string;
  fullName: string | null;
};

export type AuthResult = {
  user: SessionUser | null;
  error: string | null;
};

export interface AuthPort {
  getSession(): Promise<SessionUser | null>;
  signIn(input: { email: string; password: string }): Promise<AuthResult>;
  signUp(input: { email: string; password: string; fullName: string }): Promise<AuthResult>;
  signOut(): Promise<void>;
}

export type RenderFormat = "png" | "jpeg" | "webp";

export type ResolvedRenderAsset = {
  bytes: Uint8Array;
  contentType: string;
};

export type FontFaceAsset = {
  family: string;
  bytes: Uint8Array;
  contentType: string;
};

export type RenderInput = {
  document: CompositionDocument;
  boxes: ReadonlyMap<string, ComputedBox>;
  targetWidth: number;
  targetHeight: number;
  format: RenderFormat;
  assets: ReadonlyMap<string, ResolvedRenderAsset>;
  fontAssets?: FontFaceAsset[];
  backgroundColor?: string;
  headingFont?: string;
  bodyFont?: string;
};

export type RenderOutput = {
  bytes: Uint8Array;
  contentType: string;
  width: number;
  height: number;
};

export interface RenderPort {
  render(input: RenderInput): Promise<RenderOutput>;
}
