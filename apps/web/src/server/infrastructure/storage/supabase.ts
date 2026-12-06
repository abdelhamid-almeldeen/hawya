import "server-only";
import type { StoragePort } from "../../application/ports";
import { createSupabaseServerClient } from "../database/supabase";
import {
  assertAllowedStorageContentType,
  assertWorkspaceStoragePath,
  normalizeSignedUrlExpiry,
} from "./path-validation";

const BRAND_ASSETS_BUCKET = "brand-assets";

/**
 * Supabase Storage adapter.
 *
 * Brand assets live in a private bucket. Paths are validated to enforce
 * `{workspace_id}/{asset_id}/{file_name}` isolation, content types are checked
 * against the upload allowlist, and signed URLs are short-lived.
 */
export class SupabaseStorageAdapter implements StoragePort {
  private async client() {
    return createSupabaseServerClient();
  }

  async createSignedUploadUrl(
    path: string,
    contentType: string,
    expiresInSeconds: number,
  ): Promise<string> {
    const safePath = assertWorkspaceStoragePath(path);
    assertAllowedStorageContentType(contentType);
    normalizeSignedUrlExpiry(expiresInSeconds);

    const supabase = await this.client();
    const { data, error } = await supabase.storage
      .from(BRAND_ASSETS_BUCKET)
      .createSignedUploadUrl(safePath, { upsert: false });
    if (error) throw error;
    return data.signedUrl;
  }

  async createSignedReadUrl(path: string, expiresInSeconds: number): Promise<string> {
    const safePath = assertWorkspaceStoragePath(path);
    const expiry = normalizeSignedUrlExpiry(expiresInSeconds);

    const supabase = await this.client();
    const { data, error } = await supabase.storage
      .from(BRAND_ASSETS_BUCKET)
      .createSignedUrl(safePath, expiry);
    if (error) throw error;
    return data.signedUrl;
  }

  async putObject(path: string, body: Uint8Array, contentType: string): Promise<void> {
    const safePath = assertWorkspaceStoragePath(path);
    const safeType = assertAllowedStorageContentType(contentType);

    const supabase = await this.client();
    const { error } = await supabase.storage
      .from(BRAND_ASSETS_BUCKET)
      .upload(safePath, body, { contentType: safeType, upsert: false });
    if (error) throw error;
  }

  async getObject(path: string): Promise<{ bytes: Uint8Array; contentType: string }> {
    const safePath = assertWorkspaceStoragePath(path);
    const supabase = await this.client();
    const { data, error } = await supabase.storage
      .from(BRAND_ASSETS_BUCKET)
      .download(safePath);
    if (error) throw error;
    const buffer = await data.arrayBuffer();
    return {
      bytes: new Uint8Array(buffer),
      contentType: data.type || "application/octet-stream",
    };
  }

  async delete(path: string): Promise<void> {
    const safePath = assertWorkspaceStoragePath(path);
    const supabase = await this.client();
    const { error } = await supabase.storage.from(BRAND_ASSETS_BUCKET).remove([safePath]);
    if (error) throw error;
  }
}
