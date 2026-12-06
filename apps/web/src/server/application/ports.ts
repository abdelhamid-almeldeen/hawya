import type { Capability } from "@hawya/shared";
import type { AuditEvent, BackgroundJob } from "../jobs/types";
import type { CompositionDocument } from "../domain/composition";
import type { ComputedBox } from "./composition.service";
import type { CreateGenerationCommand, GenerationRecord } from "../domain/generation";
import type {
  ConnectionValidationResult,
  ModelRef,
  NormalizedImageRequest,
  NormalizedTextRequest,
  ProviderResult,
} from "../domain/provider/types";

export type {
  ConnectionValidationResult,
  ModelRef,
  NormalizedImageRequest,
  NormalizedTextRequest,
  ProviderResult,
};

/**
 * Ports (dependency-inversion boundaries) for the application layer.
 *
 * The application layer depends on these interfaces only; concrete adapters
 * live under `server/infrastructure`. This keeps business logic independent of
 * Supabase, AI vendors, email providers, and queues.
 */

export interface ProviderPort {
  readonly provider: string;
  supports(capability: Capability): boolean;
  validateConnection(secretRef: string): Promise<ConnectionValidationResult>;
  generateImage(request: NormalizedImageRequest, secretRef: string): Promise<ProviderResult>;
  editImage?(request: NormalizedImageRequest, secretRef: string): Promise<ProviderResult>;
  generateText?(request: NormalizedTextRequest, secretRef: string): Promise<ProviderResult>;
  describeReference?(assetId: string, secretRef: string): Promise<{ description: string }>;
  listModels?(secretRef: string): Promise<ModelRef[]>;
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
