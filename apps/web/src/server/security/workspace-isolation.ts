import { ForbiddenError } from "../domain/errors";

/**
 * Workspace isolation helper.
 *
 * Every protected read/write must assert that the target resource belongs to
 * the caller's workspace. Supabase RLS enforces this at the database layer;
 * this helper provides defense-in-depth for application-level checks and makes
 * cross-workspace access attempts explicit.
 */
export function assertWorkspaceAccess(
  resourceWorkspaceId: string,
  callerWorkspaceId: string,
): void {
  if (resourceWorkspaceId !== callerWorkspaceId) {
    throw new ForbiddenError("Cross-workspace access is not permitted", {
      resourceWorkspaceId,
      callerWorkspaceId,
    });
  }
}
