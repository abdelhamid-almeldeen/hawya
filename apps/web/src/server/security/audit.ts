import type { AuditPort } from "../application/ports";
import type { AuditEvent } from "../jobs/types";
import type { LoggerPort } from "../application/ports";

/**
 * Audit adapter.
 *
 * Emits security-relevant events (connection created/removed, generation
 * requested, role changed, export performed, etc.) through the logging port.
 * In production this should write to the `audit_events` table and/or a
 * tamper-evident sink. Redaction is handled by the logger.
 */
export class LoggerAuditAdapter implements AuditPort {
  constructor(private readonly logger: LoggerPort) {}

  async record(event: AuditEvent): Promise<void> {
    this.logger.info("audit.event", {
      action: event.action,
      workspaceId: event.workspaceId,
      actorId: event.actorId,
      targetType: event.targetType,
      targetId: event.targetId,
      metadata: event.metadata,
    });
  }
}
