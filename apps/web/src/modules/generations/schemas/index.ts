import { z } from "zod";
import { CapabilitySchema, GenerationStatusSchema } from "@hawya/shared";

export const GenerationRequestSchema = z.object({
  projectId: z.uuid().optional(),
  providerConnectionId: z.uuid(),
  capability: CapabilitySchema.default("image_generation"),
  prompt: z.string().trim().min(1).max(4000),
  negativePrompt: z.string().trim().max(1000).optional(),
  idempotencyKey: z.string().trim().min(1).max(160).optional(),
  parameters: z.record(z.string(), z.unknown()).optional(),
});
export type GenerationRequest = z.infer<typeof GenerationRequestSchema>;

export const GenerationRecordSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  projectId: z.uuid().nullable(),
  providerConnectionId: z.uuid().nullable(),
  providerRequestId: z.string().nullable(),
  capability: CapabilitySchema,
  status: GenerationStatusSchema,
  prompt: z.string(),
  outputAssetIds: z.array(z.uuid()),
  error: z.object({ category: z.string(), message: z.string() }).nullable(),
  idempotencyKey: z.string(),
  correlationId: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type GenerationRecord = z.infer<typeof GenerationRecordSchema>;
