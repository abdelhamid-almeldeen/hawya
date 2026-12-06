import "server-only";
import type { AuditPort, LoggerPort } from "../../../application/ports";
import type { AuditEvent } from "../../../jobs/types";
import { createSupabaseServerClient } from "../supabase";

/**
 * Audit adapter that writes security-relevant events through the
 * `record_audit_event` security-definer RPC while also logging redacted
 * structured entries.
 */
export class SupabaseAuditAdapter implements AuditPort {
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

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("record_audit_event", {
      _workspace_id: event.workspaceId,
      _action: event.action,
      _target_type: event.targetType,
      _target_id: event.targetId,
      _metadata: event.metadata ?? {},
    });

    if (error) {
      this.logger.warn("audit.rpc_failed", {
        action: event.action,
        workspaceId: event.workspaceId,
        code: error.code,
      });
    }
  }
}
