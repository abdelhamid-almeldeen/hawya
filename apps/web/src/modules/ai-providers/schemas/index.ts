import { z } from "zod";
import { CapabilitySchema, ProviderKindSchema } from "@hawya/shared";

export const RegisterConnectionInputSchema = z.object({
  provider: ProviderKindSchema,
  label: z.string().min(1).max(120),
  secretRef: z.string().min(1).max(1024),
  model: z.string().max(120).optional(),
  capabilities: z.array(CapabilitySchema).min(1),
});
export type RegisterConnectionInput = z.infer<typeof RegisterConnectionInputSchema>;

export const CreateConnectionWithKeyInputSchema = z.object({
  provider: ProviderKindSchema,
  label: z.string().trim().min(1).max(120),
  apiKey: z.string().trim().min(4).max(512),
  model: z.string().trim().max(120).optional(),
  capabilities: z.array(CapabilitySchema).min(1),
});
export type CreateConnectionWithKeyInput = z.infer<typeof CreateConnectionWithKeyInputSchema>;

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

export type MaskedProviderConnection = Omit<ProviderConnection, "secretRef"> & {
  maskedSecret: string;
};

export function maskSecretRef(secretRef: string): string {
  if (!secretRef) return "••••••••";
  const tail = secretRef.slice(-4);
  return `••••••••${tail}`;
}
