"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toActionError } from "../../../lib/errors/action-error";
import { ROUTES } from "../../../lib/constants/routes";
import { requireSessionUser, setActiveWorkspaceCookie } from "../../../server/auth-context";
import { createServerContainer } from "../../../server/container";
import { CreateWorkspaceInputSchema } from "../schemas";

export type WorkspaceActionState = {
  error: string | null;
  success: string | null;
};

export async function createWorkspaceAction(
  _prev: WorkspaceActionState,
  formData: FormData,
): Promise<WorkspaceActionState> {
  try {
    const user = await requireSessionUser();
    const rawSlug = formData.get("slug");
    const parsed = CreateWorkspaceInputSchema.parse({
      name: formData.get("name"),
      slug: typeof rawSlug === "string" && rawSlug.trim().length > 0 ? rawSlug.trim() : undefined,
    });

    const container = createServerContainer();
    const workspace = await container.workspaces.create(user.id, parsed);
    await setActiveWorkspaceCookie(workspace.id);
    await container.audit.record({
      workspaceId: workspace.id,
      actorId: user.id,
      action: "workspace.created",
      targetType: "workspace",
      targetId: workspace.id,
      metadata: { slug: workspace.slug },
    });

    revalidatePath(ROUTES.dashboard, "layout");
    return { error: null, success: `Workspace "${workspace.name}" created.` };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}

export async function selectWorkspaceAction(formData: FormData): Promise<void> {
  const user = await requireSessionUser();
  const workspaceId = z.uuid().parse(formData.get("workspaceId"));
  const container = createServerContainer();
  await container.workspaces.authorize(workspaceId, user.id);
  await setActiveWorkspaceCookie(workspaceId);
  revalidatePath(ROUTES.dashboard, "layout");
}
