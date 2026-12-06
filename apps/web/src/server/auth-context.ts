import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { WorkspaceRole } from "@hawya/shared";
import { AppError } from "../lib/errors/app-error";
import { ROUTES } from "../lib/constants/routes";
import { createAuthService, type SessionUser } from "../modules/auth/services";
import type { Workspace } from "../modules/workspaces/schemas";
import type { WorkspaceMembership } from "../modules/workspaces/services";
import { createServerContainer } from "./container";

export const ACTIVE_WORKSPACE_COOKIE = "hawya_workspace_id";

export async function requireSessionUser(): Promise<SessionUser> {
  const auth = await createAuthService();
  const user = await auth.getSession();
  if (!user) {
    throw AppError.unauthorized();
  }
  return user;
}

export async function requirePageSession(): Promise<SessionUser> {
  const auth = await createAuthService();
  const user = await auth.getSession();
  if (!user) {
    redirect(ROUTES.login);
  }
  return user;
}

export async function getActiveWorkspaceCookie(): Promise<string | null> {
  try {
    const store = await cookies();
    return store.get(ACTIVE_WORKSPACE_COOKIE)?.value ?? null;
  } catch {
    return null;
  }
}

export async function setActiveWorkspaceCookie(workspaceId: string): Promise<void> {
  const store = await cookies();
  store.set(ACTIVE_WORKSPACE_COOKIE, workspaceId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export type ActiveWorkspaceContext = {
  user: SessionUser;
  workspace: Workspace | null;
  role: WorkspaceRole | null;
  memberships: WorkspaceMembership[];
};

export async function loadActiveWorkspaceContext(
  user: SessionUser,
): Promise<ActiveWorkspaceContext> {
  const container = createServerContainer();
  const memberships = await container.workspaces.listForUser(user.id);
  const cookieId = await getActiveWorkspaceCookie();
  const matched = cookieId
    ? memberships.find((m) => m.workspace.id === cookieId)
    : undefined;
  const active = matched ?? memberships[0] ?? null;

  return {
    user,
    workspace: active?.workspace ?? null,
    role: active?.role ?? null,
    memberships,
  };
}

export async function requireWorkspaceContext(
  explicitWorkspaceId?: string,
): Promise<{
  user: SessionUser;
  workspace: Workspace;
  role: WorkspaceRole;
  memberships: WorkspaceMembership[];
}> {
  const user = await requireSessionUser();
  const container = createServerContainer();
  const memberships = await container.workspaces.listForUser(user.id);

  if (explicitWorkspaceId) {
    const authz = await container.workspaces.authorize(explicitWorkspaceId, user.id);
    const matched = memberships.find((m) => m.workspace.id === explicitWorkspaceId);
    if (!matched) {
      throw AppError.forbidden("Workspace access denied");
    }
    return {
      user,
      workspace: matched.workspace,
      role: authz.role,
      memberships,
    };
  }

  const cookieId = await getActiveWorkspaceCookie();
  const active =
    (cookieId ? memberships.find((m) => m.workspace.id === cookieId) : undefined) ??
    memberships[0];

  if (!active) {
    throw AppError.validation("Create or select a workspace first");
  }

  return {
    user,
    workspace: active.workspace,
    role: active.role,
    memberships,
  };
}
