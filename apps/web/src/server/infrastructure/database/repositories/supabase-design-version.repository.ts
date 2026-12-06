import "server-only";
import {
  CompositionDocumentSchema,
  type CompositionDocument,
  type DesignVersion,
} from "../../../../modules/composition/schemas";
import type { DesignVersionRepository } from "../../../../modules/composition/services";
import { createSupabaseServerClient } from "../supabase";
import { throwMappedSupabaseError } from "../errors";

type DesignVersionRow = {
  id: string;
  workspace_id: string;
  project_id: string;
  background_asset_id: string | null;
  composition: unknown;
  version: number;
  created_by: string | null;
  created_at: string;
};

function toDesignVersion(row: DesignVersionRow): DesignVersion {
  const composition = CompositionDocumentSchema.parse(row.composition);
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    projectId: row.project_id,
    backgroundAssetId: row.background_asset_id,
    composition,
    version: row.version,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export class SupabaseDesignVersionRepository implements DesignVersionRepository {
  async createNextVersion(input: {
    workspaceId: string;
    projectId: string;
    backgroundAssetId: string | null;
    composition: CompositionDocument;
    createdBy: string | null;
  }): Promise<DesignVersion> {
    const supabase = await createSupabaseServerClient();
    const { data: latest, error: latestError } = await supabase
      .from("design_versions")
      .select("version")
      .eq("project_id", input.projectId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle<{ version: number }>();

    if (latestError) throwMappedSupabaseError(latestError, "Read latest design version");

    const nextVersion = (latest?.version ?? 0) + 1;
    const compositionPayload: CompositionDocument = {
      ...input.composition,
      version: nextVersion,
    };

    const { data, error } = await supabase
      .from("design_versions")
      .insert({
        workspace_id: input.workspaceId,
        project_id: input.projectId,
        background_asset_id: input.backgroundAssetId,
        composition: compositionPayload,
        version: nextVersion,
        created_by: input.createdBy,
      })
      .select("*")
      .single<DesignVersionRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Create design version");
    return toDesignVersion(data);
  }

  async findById(id: string): Promise<DesignVersion | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("design_versions")
      .select("*")
      .eq("id", id)
      .maybeSingle<DesignVersionRow>();

    if (error) throwMappedSupabaseError(error, "Find design version");
    return data ? toDesignVersion(data) : null;
  }

  async listByProject(workspaceId: string, projectId: string): Promise<DesignVersion[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("design_versions")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("project_id", projectId)
      .order("version", { ascending: false })
      .returns<DesignVersionRow[]>();

    if (error) throwMappedSupabaseError(error, "List design versions");
    return (data ?? []).map(toDesignVersion);
  }
}
