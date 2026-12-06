import "server-only";
import { z } from "zod";
import { AspectRatioSchema, CompositionLayerTypeSchema } from "@hawya/shared";
import type { DesignVersionRepository } from "@/server/application/ports";
import type { CompositionDocument } from "@/server/domain/composition";
import type { DesignVersion } from "@/server/domain/entities";
import { createSupabaseServerClient } from "../supabase";
import { throwMappedSupabaseError } from "../errors";

const CompositionDocumentRowSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  projectId: z.uuid(),
  backgroundAssetId: z.uuid().nullable(),
  aspectRatio: AspectRatioSchema,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  layers: z.array(
    z.object({
      id: z.uuid(),
      type: CompositionLayerTypeSchema,
      content: z.string().max(500),
      assetId: z.uuid().nullable(),
      position: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
      size: z.object({ width: z.number().gt(0).max(1), height: z.number().gt(0).max(1) }),
      zIndex: z.number().int().min(0).max(100),
      style: z.record(z.string(), z.string()).nullable(),
    }),
  ),
  version: z.number().int().positive(),
});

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
  const composition: CompositionDocument = CompositionDocumentRowSchema.parse(row.composition);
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
