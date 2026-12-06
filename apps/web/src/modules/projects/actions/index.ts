"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ROUTES } from "../../../lib/constants/routes";
import { toActionError } from "../../../lib/errors/action-error";
import { requireWorkspaceContext } from "../../../server/auth-context";
import { createServerContainer } from "../../../server/container";
import { CreateProjectInputSchema, UpdateProjectStatusInputSchema } from "../schemas";

export type ProjectActionState = {
  error: string | null;
  success: string | null;
};

function optionalUuid(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function createProjectAction(
  _prev: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    const parsed = CreateProjectInputSchema.parse({
      name: formData.get("name"),
      brandKitId: optionalUuid(formData.get("brandKitId")),
      briefId: optionalUuid(formData.get("briefId")),
    });

    const container = createServerContainer();
    const project = await container.projects.create(
      ctx.workspace.id,
      ctx.user.id,
      parsed,
      ctx.role,
    );
    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "project.created",
      targetType: "project",
      targetId: project.id,
      metadata: { name: project.name },
    });

    revalidatePath(ROUTES.projects);
    revalidatePath(ROUTES.dashboard);
    redirect(`${ROUTES.projects}/${project.id}`);
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}

export async function updateProjectStatusAction(formData: FormData): Promise<ProjectActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    const id = z.uuid().parse(formData.get("id"));
    const parsed = UpdateProjectStatusInputSchema.parse({
      status: formData.get("status"),
    });

    const container = createServerContainer();
    const updated = await container.projects.updateStatus(
      ctx.workspace.id,
      id,
      parsed.status,
      ctx.role,
    );
    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "project.status_updated",
      targetType: "project",
      targetId: updated.id,
      metadata: { status: updated.status },
    });

    revalidatePath(ROUTES.projects);
    revalidatePath(`${ROUTES.projects}/${id}`);
    return { error: null, success: `Project status updated to "${updated.status}".` };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}

export async function deleteProjectAction(formData: FormData): Promise<ProjectActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    const id = z.uuid().parse(formData.get("id"));
    const container = createServerContainer();
    await container.projects.delete(ctx.workspace.id, id, ctx.role);
    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "project.deleted",
      targetType: "project",
      targetId: id,
    });

    revalidatePath(ROUTES.projects);
    revalidatePath(ROUTES.dashboard);
    return { error: null, success: "Project deleted." };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}
