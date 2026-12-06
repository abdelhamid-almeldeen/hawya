import "server-only";
import type { AspectRatio, Platform } from "@hawya/shared";
import type {
  CreateBriefInput,
  CreativeBrief,
  UpdateBriefInput,
} from "../../../../modules/creative-briefs/schemas";
import type { CreativeBriefRepository } from "../../../../modules/creative-briefs/services";
import { createSupabaseServerClient } from "../supabase";
import { throwMappedSupabaseError } from "../errors";

type CreativeBriefRow = {
  id: string;
  workspace_id: string;
  brand_kit_id: string | null;
  title: string;
  objective: string | null;
  audience: string | null;
  offer: string | null;
  platform: Platform;
  aspect_ratio: AspectRatio | null;
  language: string;
  headline: string | null;
  call_to_action: string | null;
  visual_direction: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

function toBrief(row: CreativeBriefRow): CreativeBrief {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    brandKitId: row.brand_kit_id,
    title: row.title,
    objective: row.objective ?? undefined,
    audience: row.audience ?? undefined,
    offer: row.offer ?? undefined,
    platform: row.platform,
    aspectRatio: row.aspect_ratio ?? undefined,
    language: row.language,
    headline: row.headline ?? undefined,
    callToAction: row.call_to_action ?? undefined,
    visualDirection: row.visual_direction ?? undefined,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseCreativeBriefRepository implements CreativeBriefRepository {
  async create(
    input: { workspaceId: string; createdBy: string | null } & CreateBriefInput,
  ): Promise<CreativeBrief> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("creative_briefs")
      .insert({
        workspace_id: input.workspaceId,
        brand_kit_id: input.brandKitId ?? null,
        title: input.title,
        objective: input.objective ?? null,
        audience: input.audience ?? null,
        offer: input.offer ?? null,
        platform: input.platform,
        aspect_ratio: input.aspectRatio ?? null,
        language: input.language ?? "en",
        headline: input.headline ?? null,
        call_to_action: input.callToAction ?? null,
        visual_direction: input.visualDirection ?? null,
        created_by: input.createdBy,
      })
      .select("*")
      .single<CreativeBriefRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Create creative brief");
    return toBrief(data);
  }

  async findById(id: string): Promise<CreativeBrief | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("creative_briefs")
      .select("*")
      .eq("id", id)
      .maybeSingle<CreativeBriefRow>();

    if (error) throwMappedSupabaseError(error, "Find creative brief");
    return data ? toBrief(data) : null;
  }

  async listByWorkspace(workspaceId: string): Promise<CreativeBrief[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("creative_briefs")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .returns<CreativeBriefRow[]>();

    if (error) throwMappedSupabaseError(error, "List creative briefs");
    return (data ?? []).map(toBrief);
  }

  async update(id: string, input: UpdateBriefInput): Promise<CreativeBrief> {
    const supabase = await createSupabaseServerClient();
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.brandKitId !== undefined) patch.brand_kit_id = input.brandKitId ?? null;
    if (input.objective !== undefined) patch.objective = input.objective ?? null;
    if (input.audience !== undefined) patch.audience = input.audience ?? null;
    if (input.offer !== undefined) patch.offer = input.offer ?? null;
    if (input.platform !== undefined) patch.platform = input.platform;
    if (input.aspectRatio !== undefined) patch.aspect_ratio = input.aspectRatio ?? null;
    if (input.language !== undefined) patch.language = input.language;
    if (input.headline !== undefined) patch.headline = input.headline ?? null;
    if (input.callToAction !== undefined) patch.call_to_action = input.callToAction ?? null;
    if (input.visualDirection !== undefined) {
      patch.visual_direction = input.visualDirection ?? null;
    }

    const { data, error } = await supabase
      .from("creative_briefs")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single<CreativeBriefRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Update creative brief");
    return toBrief(data);
  }

  async delete(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("creative_briefs").delete().eq("id", id);
    if (error) throwMappedSupabaseError(error, "Delete creative brief");
  }
}
