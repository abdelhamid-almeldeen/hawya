import "server-only";
import type { WorkspaceRole } from "@hawya/shared";
import type { UpdateWorkspaceInput, Workspace } from "../../../../modules/workspaces/schemas";
import type {
  WorkspaceMembership,
  WorkspaceRepository,
} from "../../../../modules/workspaces/services";
import { createSupabaseServerClient } from "../supabase";
import { throwMappedSupabaseError } from "../errors";

type WorkspaceRow = {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
};

function toWorkspace(row: WorkspaceRow): Workspace {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    ownerId: row.owner_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseWorkspaceRepository implements WorkspaceRepository {
  async create(input: { ownerId: string; name: string; slug: string }): Promise<Workspace> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("workspaces")
      .insert({
        owner_id: input.ownerId,
        name: input.name,
        slug: input.slug,
      })
      .select("*")
      .single<WorkspaceRow>();

    if (error || !data) {
      throwMappedSupabaseError(error ?? {}, "Create workspace");
    }
    return toWorkspace(data);
  }

  async findBySlug(slug: string): Promise<Workspace | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("workspaces")
      .select("*")
      .eq("slug", slug)
      .maybeSingle<WorkspaceRow>();

    if (error) throwMappedSupabaseError(error, "Find workspace by slug");
    return data ? toWorkspace(data) : null;
  }

  async findById(id: string): Promise<Workspace | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("workspaces")
      .select("*")
      .eq("id", id)
      .maybeSingle<WorkspaceRow>();

    if (error) throwMappedSupabaseError(error, "Find workspace");
    return data ? toWorkspace(data) : null;
  }

  async listByOwner(ownerId: string): Promise<Workspace[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("workspaces")
      .select("*")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: true })
      .returns<WorkspaceRow[]>();

    if (error) throwMappedSupabaseError(error, "List workspaces");
    return (data ?? []).map(toWorkspace);
  }

  async listByUser(userId: string): Promise<WorkspaceMembership[]> {
    const supabase = await createSupabaseServerClient();
    const { data: memberships, error: memError } = await supabase
      .from("workspace_members")
      .select("workspace_id, role")
      .eq("user_id", userId)
      .returns<Array<{ workspace_id: string; role: WorkspaceRole }>>();

    if (memError) throwMappedSupabaseError(memError, "List workspace memberships");
    if (!memberships || memberships.length === 0) return [];

    const roleByWorkspace = new Map(memberships.map((m) => [m.workspace_id, m.role]));
    const ids = memberships.map((m) => m.workspace_id);

    const { data: workspaces, error: wsError } = await supabase
      .from("workspaces")
      .select("*")
      .in("id", ids)
      .order("created_at", { ascending: true })
      .returns<WorkspaceRow[]>();

    if (wsError) throwMappedSupabaseError(wsError, "List workspaces");
    return (workspaces ?? [])
      .map((row) => {
        const role = roleByWorkspace.get(row.id);
        return role ? { workspace: toWorkspace(row), role } : null;
      })
      .filter((item): item is WorkspaceMembership => item !== null);
  }

  async getMemberRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("workspace_members")
      .select("role")
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .maybeSingle<{ role: WorkspaceRole }>();

    if (error) throwMappedSupabaseError(error, "Get workspace member role");
    return data?.role ?? null;
  }

  async update(id: string, patch: UpdateWorkspaceInput): Promise<Workspace> {
    const supabase = await createSupabaseServerClient();
    const updateFields: Record<string, unknown> = {};
    if (patch.name !== undefined) updateFields.name = patch.name;
    if (patch.slug !== undefined) updateFields.slug = patch.slug;

    const { data, error } = await supabase
      .from("workspaces")
      .update(updateFields)
      .eq("id", id)
      .select("*")
      .single<WorkspaceRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Update workspace");
    return toWorkspace(data);
  }

  async delete(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("workspaces").delete().eq("id", id);
    if (error) throwMappedSupabaseError(error, "Delete workspace");
  }
}
