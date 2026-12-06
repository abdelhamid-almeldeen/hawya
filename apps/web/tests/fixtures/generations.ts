import type { GenerationRecord } from "../../src/server/domain/generation";

export function makeGenerationRecord(
  overrides: Partial<GenerationRecord> = {},
): GenerationRecord {
  const now = new Date().toISOString();
  return {
    id: "11111111-1111-4111-8111-111111111111",
    workspaceId: "22222222-2222-4222-8222-222222222222",
    projectId: null,
    providerConnectionId: null,
    providerRequestId: null,
    capability: "image_generation",
    status: "pending",
    prompt: "A warm, minimal product photo",
    outputAssetIds: [],
    error: null,
    idempotencyKey: "test-key",
    correlationId: "test-correlation",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}
