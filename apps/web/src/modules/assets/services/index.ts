import { randomUUID } from "node:crypto";
import {
  ALLOWED_UPLOAD_CONTENT_TYPES,
  MAX_UPLOAD_BYTES,
  PLATFORM_DIMENSIONS,
  type AssetKind,
  type Platform,
  type WorkspaceRole,
} from "@hawya/shared";
import type {
  AssetMetadata,
  FinalizeAssetUploadInput,
  RequestAssetUploadInput,
  UploadConstraints,
} from "../schemas/index";
import type { AuditPort, StoragePort } from "../../../server/application/ports";
import { ForbiddenError, NotFoundError, ValidationError } from "../../../server/domain/errors";
import {
  assertWorkspaceStoragePath,
  buildWorkspaceStoragePath,
  sanitizeFileName,
} from "../../../server/infrastructure/storage/path-validation";
import { canCreateContent } from "../../../server/security/authorization";

export const DEFAULT_UPLOAD_CONSTRAINTS: UploadConstraints = {
  maxBytes: MAX_UPLOAD_BYTES,
  allowedContentTypes: [...ALLOWED_UPLOAD_CONTENT_TYPES],
};

export type CreateBrandAssetRecordInput = {
  id?: string;
  workspaceId: string;
  brandKitId: string | null;
  kind: AssetKind;
  storagePath: string;
  fileName: string;
  contentType: string;
  byteSize: number;
  createdBy: string | null;
};

export interface BrandAssetRepository {
  create(input: CreateBrandAssetRecordInput): Promise<AssetMetadata>;
  findById(id: string): Promise<AssetMetadata | null>;
  listByWorkspace(workspaceId: string, kind?: AssetKind): Promise<AssetMetadata[]>;
  delete(id: string): Promise<void>;
}

export class InMemoryBrandAssetRepository implements BrandAssetRepository {
  private readonly rows = new Map<string, AssetMetadata>();

  async create(input: CreateBrandAssetRecordInput): Promise<AssetMetadata> {
    const asset: AssetMetadata = {
      id: input.id ?? randomUUID(),
      workspaceId: input.workspaceId,
      brandKitId: input.brandKitId,
      kind: input.kind,
      storagePath: input.storagePath,
      fileName: input.fileName,
      contentType: input.contentType,
      byteSize: input.byteSize,
      createdBy: input.createdBy,
      createdAt: new Date().toISOString(),
    };
    this.rows.set(asset.id, asset);
    return asset;
  }

  async findById(id: string): Promise<AssetMetadata | null> {
    return this.rows.get(id) ?? null;
  }

  async listByWorkspace(workspaceId: string, kind?: AssetKind): Promise<AssetMetadata[]> {
    return [...this.rows.values()].filter(
      (asset) => asset.workspaceId === workspaceId && (!kind || asset.kind === kind),
    );
  }

  async delete(id: string): Promise<void> {
    this.rows.delete(id);
  }
}

export class AssetValidationService {
  validateUpload(
    meta: { contentType: string; byteSize: number },
    constraints: UploadConstraints = DEFAULT_UPLOAD_CONSTRAINTS,
  ): void {
    const issues: string[] = [];

    if (meta.byteSize > constraints.maxBytes) {
      issues.push(`File exceeds the ${constraints.maxBytes}-byte limit`);
    }
    if (meta.byteSize <= 0) {
      issues.push("File is empty");
    }
    if (!constraints.allowedContentTypes.includes(meta.contentType)) {
      issues.push(`Content type "${meta.contentType}" is not supported`);
    }

    if (issues.length > 0) {
      throw new ValidationError(`Invalid asset upload: ${issues.join("; ")}`);
    }
  }

  exportDimensions(platform: Platform): { width: number; height: number; label: string } {
    return PLATFORM_DIMENSIONS[platform];
  }
}

export type AssetWithSignedUrl = AssetMetadata & {
  signedUrl: string;
};

export class BrandAssetService {
  private readonly validator = new AssetValidationService();

  constructor(
    private readonly repository: BrandAssetRepository,
    private readonly storage: StoragePort,
    private readonly audit?: AuditPort,
  ) {}

  private assertWritable(role?: WorkspaceRole): void {
    if (role && !canCreateContent(role)) {
      throw new ForbiddenError("Viewers cannot upload or delete brand assets");
    }
  }

  async requestUpload(
    workspaceId: string,
    input: RequestAssetUploadInput,
    role?: WorkspaceRole,
  ): Promise<{ assetId: string; storagePath: string; uploadUrl: string }> {
    this.assertWritable(role);
    this.validator.validateUpload({
      contentType: input.contentType,
      byteSize: input.byteSize,
    });

    const assetId = randomUUID();
    const storagePath = buildWorkspaceStoragePath(workspaceId, assetId, input.fileName);
    const uploadUrl = await this.storage.createSignedUploadUrl(
      storagePath,
      input.contentType,
      300,
    );

    return { assetId, storagePath, uploadUrl };
  }

  async finalizeUpload(
    workspaceId: string,
    userId: string | null,
    input: FinalizeAssetUploadInput,
    role?: WorkspaceRole,
  ): Promise<AssetMetadata> {
    this.assertWritable(role);
    this.validator.validateUpload({
      contentType: input.contentType,
      byteSize: input.byteSize,
    });
    const safePath = assertWorkspaceStoragePath(input.storagePath, workspaceId);

    const record = await this.repository.create({
      id: input.id,
      workspaceId,
      brandKitId: input.brandKitId ?? null,
      kind: input.kind,
      storagePath: safePath,
      fileName: sanitizeFileName(input.fileName),
      contentType: input.contentType,
      byteSize: input.byteSize,
      createdBy: userId,
    });

    await this.audit?.record({
      workspaceId,
      actorId: userId,
      action: "asset.uploaded",
      targetType: "brand_asset",
      targetId: record.id,
      metadata: { kind: record.kind, contentType: record.contentType, byteSize: record.byteSize },
    });

    return record;
  }

  async storeGeneratedAsset(params: {
    workspaceId: string;
    userId: string | null;
    bytes: Uint8Array;
    contentType: string;
    fileName: string;
    brandKitId?: string | null;
  }): Promise<AssetMetadata> {
    this.validator.validateUpload({
      contentType: params.contentType,
      byteSize: params.bytes.byteLength,
    });

    const assetId = randomUUID();
    const storagePath = buildWorkspaceStoragePath(params.workspaceId, assetId, params.fileName);
    await this.storage.putObject(storagePath, params.bytes, params.contentType);

    return this.repository.create({
      id: assetId,
      workspaceId: params.workspaceId,
      brandKitId: params.brandKitId ?? null,
      kind: "generated_image",
      storagePath,
      fileName: sanitizeFileName(params.fileName),
      contentType: params.contentType,
      byteSize: params.bytes.byteLength,
      createdBy: params.userId,
    });
  }

  async get(workspaceId: string, id: string): Promise<AssetMetadata> {
    const asset = await this.repository.findById(id);
    if (!asset) throw new NotFoundError("Brand asset not found", { id });
    if (asset.workspaceId !== workspaceId) {
      throw new ForbiddenError("Brand asset belongs to another workspace", { id });
    }
    return asset;
  }

  async listWithUrls(workspaceId: string, kind?: AssetKind): Promise<AssetWithSignedUrl[]> {
    const assets = await this.repository.listByWorkspace(workspaceId, kind);
    return Promise.all(
      assets.map(async (asset) => ({
        ...asset,
        signedUrl: await this.storage.createSignedReadUrl(asset.storagePath, 600),
      })),
    );
  }

  async delete(
    workspaceId: string,
    userId: string | null,
    id: string,
    role?: WorkspaceRole,
  ): Promise<void> {
    this.assertWritable(role);
    const asset = await this.get(workspaceId, id);
    await this.storage.delete(asset.storagePath);
    await this.repository.delete(asset.id);
    await this.audit?.record({
      workspaceId,
      actorId: userId,
      action: "asset.deleted",
      targetType: "brand_asset",
      targetId: asset.id,
    });
  }
}
