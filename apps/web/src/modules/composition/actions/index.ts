"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ROUTES } from "../../../lib/constants/routes";
import { toActionError } from "../../../lib/errors/action-error";
import { requireWorkspaceContext } from "../../../server/auth-context";
import { createServerContainer } from "../../../server/container";
import { SaveDesignVersionInputSchema, type DesignVersion } from "../schemas";

export type CompositionActionResult =
  { ok: true; version: DesignVersion } | { ok: false; error: string };

export async function saveDesignVersionAction(payload: unknown): Promise<CompositionActionResult> {
  try {
    const ctx = await requireWorkspaceContext();
    const parsed = SaveDesignVersionInputSchema.parse(payload);
    const container = createServerContainer();

    await container.projects.get(ctx.workspace.id, parsed.projectId);
    const version = await container.designVersions.saveVersion(
      ctx.workspace.id,
      ctx.user.id,
      parsed,
      ctx.role,
    );

    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "design_version.saved",
      targetType: "design_version",
      targetId: version.id,
      metadata: { projectId: parsed.projectId, version: version.version },
    });

    revalidatePath(`${ROUTES.projects}/${parsed.projectId}`);
    return { ok: true, version };
  } catch (error) {
    return { ok: false, error: toActionError(error).message };
  }
}

export async function restoreDesignVersionAction(
  versionId: string,
): Promise<CompositionActionResult> {
  try {
    const ctx = await requireWorkspaceContext();
    const id = z.uuid().parse(versionId);
    const container = createServerContainer();

    const version = await container.designVersions.restoreVersion(
      ctx.workspace.id,
      ctx.user.id,
      id,
      ctx.role,
    );

    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "design_version.restored",
      targetType: "design_version",
      targetId: version.id,
      metadata: { projectId: version.projectId, restoredFromId: id, version: version.version },
    });

    revalidatePath(`${ROUTES.projects}/${version.projectId}`);
    return { ok: true, version };
  } catch (error) {
    return { ok: false, error: toActionError(error).message };
  }
}
