import type { WorkspaceRole } from "@hawya/shared";
import { ForbiddenError } from "../domain/errors";

const ROLE_RANK: Record<WorkspaceRole, number> = {
  viewer: 0,
  member: 1,
  admin: 2,
  owner: 3,
};

export type WorkspaceAuthorization = {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
};

export function hasAtLeastRole(actual: WorkspaceRole, required: WorkspaceRole): boolean {
  return ROLE_RANK[actual] >= ROLE_RANK[required];
}

export function canManageMembers(role: WorkspaceRole): boolean {
  return hasAtLeastRole(role, "admin");
}

export function canManageBilling(role: WorkspaceRole): boolean {
  return hasAtLeastRole(role, "owner");
}

export function canCreateContent(role: WorkspaceRole): boolean {
  return hasAtLeastRole(role, "member");
}

export function assertCanCreateContent(
  role: WorkspaceRole | undefined,
  resourceLabel = "workspace resources",
): void {
  if (role && !canCreateContent(role)) {
    throw new ForbiddenError(`Viewers have read-only access to ${resourceLabel}`);
  }
}
