import type { Capability, GenerationStatus, Uuid } from "@hawya/shared";

export type GenerationRecord = {
  id: Uuid;
  workspaceId: Uuid;
  projectId: Uuid | null;
  providerConnectionId: Uuid | null;
  providerRequestId: string | null;
  capability: Capability;
  status: GenerationStatus;
  prompt: string;
  negativePrompt?: string | null;
  parameters?: Record<string, unknown>;
  outputAssetIds: Uuid[];
  error: { category: string; message: string } | null;
  idempotencyKey: string;
  correlationId: string;
  createdBy?: Uuid | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateGenerationCommand = {
  workspaceId: Uuid;
  projectId: Uuid | null;
  providerConnectionId: Uuid | null;
  capability: Capability;
  prompt: string;
  negativePrompt?: string | null;
  parameters?: Record<string, unknown>;
  idempotencyKey: string;
  correlationId: string;
  createdBy?: Uuid | null;
};
