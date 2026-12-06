import type { Uuid } from "@hawya/shared";

export type BackgroundJob = {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  createdAt?: string;
};

export type AuditEvent = {
  workspaceId: Uuid;
  actorId: Uuid | null;
  action: string;
  targetType: string;
  targetId: Uuid | null;
  metadata?: Record<string, unknown>;
};

export type JobHandler = (payload: Record<string, unknown>) => Promise<void>;
