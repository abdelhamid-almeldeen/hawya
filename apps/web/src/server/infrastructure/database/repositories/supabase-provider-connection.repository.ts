import "server-only";
import type { Capability, ProviderKind } from "@hawya/shared";
import type {
  ProviderConnection,
  RegisterConnectionInput,
} from "../../../../modules/ai-providers/schemas";
import type { ProviderConnectionRepository } from "../../../../modules/ai-providers/services";
import { createSupabaseServerClient } from "../supabase";
import { throwMappedSupabaseError } from "../errors";

type ProviderConnectionRow = {
  id: string;
  workspace_id: string;
  provider: ProviderKind;
  label: string;
  secret_ref: string;
  capabilities: Capability[];
  model: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

function toConnection(row: ProviderConnectionRow): ProviderConnection {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    provider: row.provider,
    label: row.label,
    secretRef: row.secret_ref,
    capabilities: row.capabilities,
    model: row.model,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseProviderConnectionRepository implements ProviderConnectionRepository {
  async create(
    input: { workspaceId: string; createdBy?: string | null } & RegisterConnectionInput,
  ): Promise<ProviderConnection> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("provider_connections")
      .insert({
        workspace_id: input.workspaceId,
        provider: input.provider,
        label: input.label,
        secret_ref: input.secretRef,
        capabilities: input.capabilities,
        model: input.model ?? null,
        created_by: input.createdBy ?? null,
      })
      .select("*")
      .single<ProviderConnectionRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Create provider connection");
    return toConnection(data);
  }

  async findById(id: string): Promise<ProviderConnection | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("provider_connections")
      .select("*")
      .eq("id", id)
      .maybeSingle<ProviderConnectionRow>();

    if (error) throwMappedSupabaseError(error, "Find provider connection");
    return data ? toConnection(data) : null;
  }

  async listByWorkspace(workspaceId: string): Promise<ProviderConnection[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("provider_connections")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .returns<ProviderConnectionRow[]>();

    if (error) throwMappedSupabaseError(error, "List provider connections");
    return (data ?? []).map(toConnection);
  }

  async setActive(id: string, isActive: boolean): Promise<ProviderConnection> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("provider_connections")
      .update({ is_active: isActive })
      .eq("id", id)
      .select("*")
      .single<ProviderConnectionRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Update provider connection");
    return toConnection(data);
  }

  async delete(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("provider_connections").delete().eq("id", id);
    if (error) throwMappedSupabaseError(error, "Delete provider connection");
  }
}
