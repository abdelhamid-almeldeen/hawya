import { createHmac, timingSafeEqual } from "node:crypto";
import type { StoragePort } from "@/server/application/ports";
import { NotFoundError, ValidationError } from "@/server/domain/errors";
import {
  assertAllowedStorageContentType,
  assertWorkspaceStoragePath,
  normalizeSignedUrlExpiry,
} from "./path-validation";

type StoredObject = {
  bytes: Uint8Array;
  contentType: string;
};

const DEV_SIGNING_SECRET = "hawya-local-dev-storage-signing-key";

function signToken(
  action: "upload" | "read",
  path: string,
  contentType: string,
  expiresAtMs: number,
): string {
  const payload = `${action}:${path}:${contentType}:${expiresAtMs}`;
  return createHmac("sha256", DEV_SIGNING_SECRET).update(payload).digest("hex");
}

export function verifyLocalStorageSignature(params: {
  action: "upload" | "read";
  path: string;
  contentType: string;
  expiresAtMs: number;
  signature: string;
}): boolean {
  if (!Number.isFinite(params.expiresAtMs) || Date.now() > params.expiresAtMs) {
    return false;
  }
  const expected = signToken(params.action, params.path, params.contentType, params.expiresAtMs);
  const actualBuf = Buffer.from(params.signature, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * In-memory private storage adapter for tests and local development without
 * Supabase. Produces HMAC-signed local URLs handled by `/api/assets/local-storage`.
 */
export class InMemoryStorageAdapter implements StoragePort {
  private readonly objects = new Map<string, StoredObject>();

  async createSignedUploadUrl(
    path: string,
    contentType: string,
    expiresInSeconds: number,
  ): Promise<string> {
    const safePath = assertWorkspaceStoragePath(path);
    const safeType = assertAllowedStorageContentType(contentType);
    const expiry = normalizeSignedUrlExpiry(expiresInSeconds);
    const expiresAtMs = Date.now() + expiry * 1000;
    const sig = signToken("upload", safePath, safeType, expiresAtMs);
    const query = new URLSearchParams({
      path: safePath,
      contentType: safeType,
      expires: String(expiresAtMs),
      sig,
    });
    return `/api/assets/local-storage?${query.toString()}`;
  }

  async createSignedReadUrl(path: string, expiresInSeconds: number): Promise<string> {
    const safePath = assertWorkspaceStoragePath(path);
    const expiry = normalizeSignedUrlExpiry(expiresInSeconds);
    const existing = this.objects.get(safePath);
    const contentType = existing?.contentType ?? "application/octet-stream";
    const expiresAtMs = Date.now() + expiry * 1000;
    const sig = signToken("read", safePath, contentType, expiresAtMs);
    const query = new URLSearchParams({
      path: safePath,
      contentType,
      expires: String(expiresAtMs),
      sig,
    });
    return `/api/assets/local-storage?${query.toString()}`;
  }

  async putObject(path: string, body: Uint8Array, contentType: string): Promise<void> {
    const safePath = assertWorkspaceStoragePath(path);
    const safeType = assertAllowedStorageContentType(contentType);
    if (body.byteLength === 0) {
      throw new ValidationError("Cannot store empty object");
    }
    this.objects.set(safePath, { bytes: new Uint8Array(body), contentType: safeType });
  }

  async getObject(path: string): Promise<{ bytes: Uint8Array; contentType: string }> {
    const safePath = assertWorkspaceStoragePath(path);
    const found = this.objects.get(safePath);
    if (!found) {
      throw new NotFoundError("Stored asset object not found", { path: safePath });
    }
    return { bytes: new Uint8Array(found.bytes), contentType: found.contentType };
  }

  async delete(path: string): Promise<void> {
    const safePath = assertWorkspaceStoragePath(path);
    this.objects.delete(safePath);
  }
}
