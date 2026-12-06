import "server-only";
import type { AssetKind } from "@hawya/shared";
import type { AssetMetadata } from "../../../../modules/assets/schemas";
import type {
  BrandAssetRepository,
  CreateBrandAssetRecordInput,
} from "../../../../modules/assets/services";
import { createSupabaseServerClient } from "../supabase";
import { throwMappedSupabaseError } from "../errors";

type BrandAssetRow = {
  id: string;
  workspace_id: string;
  brand_kit_id: string | null;
  kind: AssetKind;
  storage_path: string;
  file_name: string;
  content_type: string;
  byte_size: number;
  created_by: string | null;
  created_at: string;
};

function toAssetMetadata(row: BrandAssetRow): AssetMetadata {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    brandKitId: row.brand_kit_id,
    kind: row.kind,
    storagePath: row.storage_path,
    fileName: row.file_name,
    contentType: row.content_type,
    byteSize: row.byte_size,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export class SupabaseBrandAssetRepository implements BrandAssetRepository {
  async create(input: CreateBrandAssetRecordInput): Promise<AssetMetadata> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("brand_assets")
      .insert({
        ...(input.id ? { id: input.id } : {}),
        workspace_id: input.workspaceId,
        brand_kit_id: input.brandKitId,
        kind: input.kind,
        storage_path: input.storagePath,
        file_name: input.fileName,
        content_type: input.contentType,
        byte_size: input.byteSize,
        created_by: input.createdBy,
      })
      .select("*")
      .single<BrandAssetRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Create brand asset");
    return toAssetMetadata(data);
  }

  async findById(id: string): Promise<AssetMetadata | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("brand_assets")
      .select("*")
      .eq("id", id)
      .maybeSingle<BrandAssetRow>();

    if (error) throwMappedSupabaseError(error, "Find brand asset");
    return data ? toAssetMetadata(data) : null;
  }

  async listByWorkspace(workspaceId: string, kind?: AssetKind): Promise<AssetMetadata[]> {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("brand_assets")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (kind) {
      query = query.eq("kind", kind);
    }

    const { data, error } = await query.returns<BrandAssetRow[]>();
    if (error) throwMappedSupabaseError(error, "List brand assets");
    return (data ?? []).map(toAssetMetadata);
  }

  async delete(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("brand_assets").delete().eq("id", id);
    if (error) throwMappedSupabaseError(error, "Delete brand asset");
  }
}
