import type { Capability, GenerationStatus, Uuid } from "@hawya/shared";

export type GenerationRecord = {
  id: Uuid;
  workspaceId: Uuid;
  projectId: Uuid | null;
  providerConnectionId: Uuid | null;
  capability: Capability;
  status: GenerationStatus;
  prompt: string;
  outputAssetIds: Uuid[];
  error: { category: string; message: string } | null;
  idempotencyKey: string;
  correlationId: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateGenerationCommand = {
  workspaceId: Uuid;
  projectId: Uuid | null;
  providerConnectionId: Uuid | null;
  capability: Capability;
  prompt: string;
  idempotencyKey: string;
  correlationId: string;
};
