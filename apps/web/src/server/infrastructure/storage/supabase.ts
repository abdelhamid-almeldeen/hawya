import "server-only";
import type { StoragePort } from "../../application/ports";
import { createSupabaseServerClient } from "../database/supabase";

const BRAND_ASSETS_BUCKET = "brand-assets";

/**
 * Supabase Storage adapter.
 *
 * Brand assets live in a private bucket. Access is granted through short-lived
 * signed URLs; the public anon key alone cannot read or list objects.
 */
export class SupabaseStorageAdapter implements StoragePort {
  private async client() {
    return createSupabaseServerClient();
  }

  async createSignedUploadUrl(path: string, _contentType: string, _expiresInSeconds: number): Promise<string> {
    const supabase = await this.client();
    const { data, error } = await supabase.storage
      .from(BRAND_ASSETS_BUCKET)
      .createSignedUploadUrl(path, { upsert: false });
    if (error) throw error;
    return data.signedUrl;
  }

  async createSignedReadUrl(path: string, expiresInSeconds: number): Promise<string> {
    const supabase = await this.client();
    const { data, error } = await supabase.storage
      .from(BRAND_ASSETS_BUCKET)
      .createSignedUrl(path, expiresInSeconds);
    if (error) throw error;
    return data.signedUrl;
  }

  async delete(path: string): Promise<void> {
    const supabase = await this.client();
    const { error } = await supabase.storage.from(BRAND_ASSETS_BUCKET).remove([path]);
    if (error) throw error;
  }
}
