import "server-only";
import { z } from "zod";
import { CapabilitySchema, ProviderKindSchema } from "@hawya/shared";
import type { ProviderConnectionRepository } from "@/server/application/ports";
import type { CreateProviderConnectionData, ProviderConnection } from "@/server/domain/entities";
import { createSupabaseServerClient } from "../supabase";
import { throwMappedSupabaseError } from "../errors";

const ProviderConnectionRowSchema = z.object({
  id: z.string(),
  workspace_id: z.string(),
  provider: ProviderKindSchema,
  label: z.string(),
  secret_ref: z.string(),
  capabilities: z.array(CapabilitySchema),
  model: z.string().nullable(),
  is_active: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

function toConnection(raw: unknown): ProviderConnection {
  const row = ProviderConnectionRowSchema.parse(raw);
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
    input: { workspaceId: string; createdBy?: string | null } & CreateProviderConnectionData,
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
      .single();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Create provider connection");
    return toConnection(data);
  }

  async findById(id: string): Promise<ProviderConnection | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("provider_connections")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throwMappedSupabaseError(error, "Find provider connection");
    return data ? toConnection(data) : null;
  }

  async listByWorkspace(workspaceId: string): Promise<ProviderConnection[]> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("provider_connections")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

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
      .single();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Update provider connection");
    return toConnection(data);
  }

  async delete(id: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("provider_connections").delete().eq("id", id);
    if (error) throwMappedSupabaseError(error, "Delete provider connection");
  }
}
