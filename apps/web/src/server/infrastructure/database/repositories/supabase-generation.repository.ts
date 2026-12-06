import "server-only";
import { z } from "zod";
import { CapabilitySchema, GenerationStatusSchema } from "@hawya/shared";
import type { GenerationRepository } from "@/server/application/ports";
import type { CreateGenerationCommand, GenerationRecord } from "@/server/domain/generation";
import { createSupabaseServerClient } from "../supabase";
import { throwMappedSupabaseError } from "../errors";

const GenerationRowSchema = z.object({
  id: z.string(),
  workspace_id: z.string(),
  project_id: z.string().nullable(),
  provider_connection_id: z.string().nullable(),
  provider_request_id: z.string().nullable(),
  capability: CapabilitySchema,
  status: GenerationStatusSchema,
  prompt: z.string(),
  negative_prompt: z.string().nullable(),
  parameters: z.record(z.string(), z.unknown()).nullable(),
  output_asset_id: z.string().nullable(),
  error: z.object({ category: z.string(), message: z.string() }).nullable(),
  idempotency_key: z.string(),
  correlation_id: z.string(),
  created_by: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

function toGenerationRecord(raw: unknown): GenerationRecord {
  const row = GenerationRowSchema.parse(raw);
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
      .single();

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
    if (patch.parameters !== undefined) {
      updateFields.parameters = patch.parameters;
    }

    const { data, error } = await supabase
      .from("generations")
      .update(updateFields)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) throwMappedSupabaseError(error ?? {}, "Update generation status");
    return toGenerationRecord(data);
  }

  async findById(id: string): Promise<GenerationRecord | null> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("generations")
      .select("*")
      .eq("id", id)
      .maybeSingle();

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
      .maybeSingle();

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

    const { data, error } = await query;
    if (error) throwMappedSupabaseError(error, "List generations");
    return (data ?? []).map(toGenerationRecord);
  }
}
