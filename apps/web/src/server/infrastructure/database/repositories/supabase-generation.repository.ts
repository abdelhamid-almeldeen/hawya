import "server-only";
import type { Capability, GenerationStatus } from "@hawya/shared";
import type { GenerationRepository } from "@/server/application/ports";
import type { CreateGenerationCommand, GenerationRecord } from "@/server/domain/generation";
import { createSupabaseServerClient } from "../supabase";
import { throwMappedSupabaseError } from "../errors";

type GenerationRow = {
  id: string;
  workspace_id: string;
  project_id: string | null;
  provider_connection_id: string | null;
  provider_request_id: string | null;
  capability: Capability;
  status: GenerationStatus;
  prompt: string;
  negative_prompt: string | null;
  parameters: Record<string, unknown> | null;
  output_asset_id: string | null;
  error: { category: string; message: string } | null;
  idempotency_key: string;
  correlation_id: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

function toGenerationRecord(row: GenerationRow): GenerationRecord {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    projectId: row.project_id,
    providerConnectionId: row.provider_connection_id,
    providerRequestId: row.provider_request_id,
    capability: row.capability,
    status: row.status,
    prompt: row.prompt,
    negativePrompt: row.negative_prompt,
    parameters: row.parameters ?? {},
    outputAssetIds: row.output_asset_id ? [row.output_asset_id] : [],
    error: row.error,
    idempotencyKey: row.idempotency_key,
    correlationId: row.correlation_id,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseGenerationRepository implements GenerationRepository {
  async create(command: CreateGenerationCommand): Promise<GenerationRecord> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("generations")
      .insert({
        workspace_id: command.workspaceId,
        project_id: command.projectId,
        provider_connection_id: command.providerConnectionId,
        capability: command.capability,
        status: "pending",
        prompt: command.prompt,
        negative_prompt: command.negativePrompt ?? null,
        parameters: command.parameters ?? {},
        idempotency_key: command.idempotencyKey,
        correlation_id: command.correlationId,
        created_by: command.createdBy ?? null,
      })
      .select("*")
      .single<GenerationRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Create generation");
    return toGenerationRecord(data);
  }

  async updateStatus(
    id: string,
    status: GenerationRecord["status"],
    patch: Partial<GenerationRecord> = {},
  ): Promise<GenerationRecord> {
    const supabase = await createSupabaseServerClient();
    const updateFields: Record<string, unknown> = { status };
    if (patch.providerRequestId !== undefined) {
      updateFields.provider_request_id = patch.providerRequestId;
    }
    if (patch.outputAssetIds !== undefined) {
      updateFields.output_asset_id = patch.outputAssetIds[0] ?? null;
    }
    if (patch.error !== undefined) {
      updateFields.error = patch.error;
    }

    const { data, error } = await supabase
      .from("generations")
      .update(updateFields)
      .eq("id", id)
      .select("*")
      .single<GenerationRow>();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Update generation status");
    return toGenerationRecord(data);
  }

  async findById(id: string): Promise<GenerationRecord | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("generations")
      .select("*")
      .eq("id", id)
      .maybeSingle<GenerationRow>();

    if (error) throwMappedSupabaseError(error, "Find generation");
    return data ? toGenerationRecord(data) : null;
  }

  async findByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string,
  ): Promise<GenerationRecord | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("generations")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle<GenerationRow>();

    if (error) throwMappedSupabaseError(error, "Find generation by idempotency key");
    return data ? toGenerationRecord(data) : null;
  }

  async listByWorkspace(workspaceId: string, projectId?: string): Promise<GenerationRecord[]> {
    const supabase = await createSupabaseServerClient();
    let query = supabase
      .from("generations")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (projectId) {
      query = query.eq("project_id", projectId);
    }

    const { data, error } = await query.returns<GenerationRow[]>();
    if (error) throwMappedSupabaseError(error, "List generations");
    return (data ?? []).map(toGenerationRecord);
  }
}
