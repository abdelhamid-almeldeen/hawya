import { z } from "zod";
import { CapabilitySchema, ProviderKindSchema } from "@hawya/shared";

export const RegisterConnectionInputSchema = z.object({
  provider: ProviderKindSchema,
  label: z.string().min(1).max(120),
  secretRef: z.string().min(1).max(256),
  model: z.string().max(120).optional(),
  capabilities: z.array(CapabilitySchema).min(1),
});
export type RegisterConnectionInput = z.infer<typeof RegisterConnectionInputSchema>;

export const ProviderConnectionSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  provider: ProviderKindSchema,
  label: z.string(),
  secretRef: z.string(),
  capabilities: z.array(CapabilitySchema),
  model: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ProviderConnection = z.infer<typeof ProviderConnectionSchema>;
