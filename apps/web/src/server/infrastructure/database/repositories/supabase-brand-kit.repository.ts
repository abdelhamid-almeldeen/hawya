import "server-only";
import type { ToneOfVoice } from "@hawya/shared";
import type {
  BrandKit,
  CreateBrandKitInput,
  UpdateBrandKitInput,
} from "../../../../modules/brands/schemas";
import type { BrandKitRepository } from "../../../../modules/brands/services";
import { createSupabaseServerClient } from "../supabase";
import { throwMappedSupabaseError } from "../errors";

type BrandKitRow = {
  id: string;
  workspace_id: string;
  name: string;
  primary_color: string | null;
  secondary_color: string | null;
  accent_color: string | null;
  heading_font: string | null;
  body_font: string | null;
  heading_font_asset_id: string | null;
  body_font_asset_id: string | null;
  tone_of_voice: ToneOfVoice | null;
  guidelines: string | null;
  created_at: string;
  updated_at: string;
};

function toBrandKit(row: BrandKitRow): BrandKit {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    primaryColor: row.primary_color ?? undefined,
    secondaryColor: row.secondary_color ?? undefined,
    accentColor: row.accent_color ?? undefined,
    headingFont: row.heading_font ?? undefined,
    bodyFont: row.body_font ?? undefined,
    headingFontAssetId: row.heading_font_asset_id,
    bodyFontAssetId: row.body_font_asset_id,
    toneOfVoice: row.tone_of_voice ?? undefined,
    guidelines: row.guidelines ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseBrandKitRepository implements BrandKitRepository {
  async create(input: { workspaceId: string } & CreateBrandKitInput): Promise<BrandKit> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("brand_kits")
      .insert({
        workspace_id: input.workspaceId,
        name: input.name,
        primary_color: input.primaryColor ?? null,
        secondary_color: input.secondaryColor ?? null,
        accent_color: input.accentColor ?? null,
        heading_font: input.headingFont ?? null,
        body_font: input.bodyFont ?? null,
        heading_font_asset_id: input.headingFontAssetId ?? null,
        body_font_asset_id: input.bodyFontAssetId ?? null,
        tone_of_voice: input.toneOfVoice ?? null,
        guidelines: input.guidelines ?? null,
      })
      .select("*")
      .single<BrandKitRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Create brand kit");
    return toBrandKit(data);
  }

  async findById(id: string): Promise<BrandKit | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("brand_kits")
      .select("*")
      .eq("id", id)
      .maybeSingle<BrandKitRow>();

    if (error) throwMappedSupabaseError(error, "Find brand kit");
    return data ? toBrandKit(data) : null;
  }

  async listByWorkspace(workspaceId: string): Promise<BrandKit[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("brand_kits")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .returns<BrandKitRow[]>();

    if (error) throwMappedSupabaseError(error, "List brand kits");
    return (data ?? []).map(toBrandKit);
  }

  async update(id: string, input: UpdateBrandKitInput): Promise<BrandKit> {
    const supabase = await createSupabaseServerClient();
    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.primaryColor !== undefined) patch.primary_color = input.primaryColor ?? null;
    if (input.secondaryColor !== undefined) patch.secondary_color = input.secondaryColor ?? null;
    if (input.accentColor !== undefined) patch.accent_color = input.accentColor ?? null;
    if (input.headingFont !== undefined) patch.heading_font = input.headingFont ?? null;
    if (input.bodyFont !== undefined) patch.body_font = input.bodyFont ?? null;
    if (input.headingFontAssetId !== undefined) {
      patch.heading_font_asset_id = input.headingFontAssetId ?? null;
    }
    if (input.bodyFontAssetId !== undefined) {
      patch.body_font_asset_id = input.bodyFontAssetId ?? null;
    }
    if (input.toneOfVoice !== undefined) patch.tone_of_voice = input.toneOfVoice ?? null;
    if (input.guidelines !== undefined) patch.guidelines = input.guidelines ?? null;

    const { data, error } = await supabase
      .from("brand_kits")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single<BrandKitRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Update brand kit");
    return toBrandKit(data);
  }

  async delete(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("brand_kits").delete().eq("id", id);
    if (error) throwMappedSupabaseError(error, "Delete brand kit");
  }
}
