import "server-only";
import type { ProjectStatus } from "@hawya/shared";
import type { CreateProjectInput, Project } from "../../../../modules/projects/schemas";
import type { ProjectRepository } from "../../../../modules/projects/services";
import { createSupabaseServerClient } from "../supabase";
import { throwMappedSupabaseError } from "../errors";

type ProjectRow = {
  id: string;
  workspace_id: string;
  brand_kit_id: string | null;
  brief_id: string | null;
  name: string;
  status: ProjectStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    brandKitId: row.brand_kit_id,
    briefId: row.brief_id,
    name: row.name,
    status: row.status,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseProjectRepository implements ProjectRepository {
  async create(
    input: { workspaceId: string; createdBy: string | null } & CreateProjectInput,
  ): Promise<Project> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("projects")
      .insert({
        workspace_id: input.workspaceId,
        brand_kit_id: input.brandKitId,
        brief_id: input.briefId,
        name: input.name,
        created_by: input.createdBy,
      })
      .select("*")
      .single<ProjectRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Create project");
    return toProject(data);
  }

  async findById(id: string): Promise<Project | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .eq("id", id)
      .maybeSingle<ProjectRow>();

    if (error) throwMappedSupabaseError(error, "Find project");
    return data ? toProject(data) : null;
  }

  async listByWorkspace(workspaceId: string): Promise<Project[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .returns<ProjectRow[]>();

    if (error) throwMappedSupabaseError(error, "List projects");
    return (data ?? []).map(toProject);
  }

  async updateStatus(id: string, status: ProjectStatus): Promise<Project> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("projects")
      .update({ status })
      .eq("id", id)
      .select("*")
      .single<ProjectRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Update project status");
    return toProject(data);
  }

  async delete(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) throwMappedSupabaseError(error, "Delete project");
  }
}
