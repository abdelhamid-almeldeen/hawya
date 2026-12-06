import { ALLOWED_UPLOAD_CONTENT_TYPES, uuidSchema } from "@hawya/shared";
import { ValidationError } from "@/server/domain/errors";

const SAFE_SEGMENT = /[^a-zA-Z0-9._-]+/g;
const MAX_SIGNED_URL_EXPIRY_SECONDS = 3600;

export function sanitizeFileName(fileName: string): string {
  const base = fileName.trim().split(/[/\\]/).pop() ?? "asset";
  const cleaned = base.replace(SAFE_SEGMENT, "-").replace(/^-+|-+$/g, "");
  return (cleaned.length > 0 ? cleaned : "asset").slice(0, 120);
}

export function buildWorkspaceStoragePath(
  workspaceId: string,
  assetId: string,
  fileName: string,
): string {
  if (!uuidSchema.safeParse(workspaceId).success) {
    throw new ValidationError("Invalid workspace id for storage path");
  }
  if (!uuidSchema.safeParse(assetId).success) {
    throw new ValidationError("Invalid asset id for storage path");
  }
  return `${workspaceId}/${assetId}/${sanitizeFileName(fileName)}`;
}

export function assertWorkspaceStoragePath(path: string, expectedWorkspaceId?: string): string {
  const trimmed = path.trim();
  if (!trimmed || trimmed.startsWith("/") || trimmed.includes("..")) {
    throw new ValidationError("Invalid storage path");
  }
  const segments = trimmed.split("/");
  if (segments.length < 3 || segments.some((segment) => segment.length === 0)) {
    throw new ValidationError("Storage path must follow {workspace_id}/{asset_id}/{file_name}");
  }
  const [workspaceId] = segments;
  if (!uuidSchema.safeParse(workspaceId).success) {
    throw new ValidationError("Storage path must start with a valid workspace UUID");
  }
  if (expectedWorkspaceId && workspaceId !== expectedWorkspaceId) {
    throw new ValidationError("Storage path workspace prefix mismatch");
  }
  return trimmed;
}

export function assertAllowedStorageContentType(contentType: string): string {
  if (!(ALLOWED_UPLOAD_CONTENT_TYPES as readonly string[]).includes(contentType)) {
    throw new ValidationError(`Unsupported storage content type: "${contentType}"`);
  }
  return contentType;
}

export function normalizeSignedUrlExpiry(expiresInSeconds: number): number {
  if (!Number.isFinite(expiresInSeconds) || expiresInSeconds < 1) {
    throw new ValidationError("Signed URL expiry must be at least 1 second");
  }
  return Math.min(Math.floor(expiresInSeconds), MAX_SIGNED_URL_EXPIRY_SECONDS);
}
