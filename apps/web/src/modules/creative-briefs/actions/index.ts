"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ROUTES } from "../../../lib/constants/routes";
import { toActionError } from "../../../lib/errors/action-error";
import { requireWorkspaceContext } from "../../../server/auth-context";
import { createServerContainer } from "../../../server/container";
import { CreateBriefInputSchema, UpdateBriefInputSchema } from "../schemas";

export type BriefActionState = {
  error: string | null;
  success: string | null;
};

function optionalText(value: FormDataEntryValue | null): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function optionalUuid(value: FormDataEntryValue | null): string | null | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function createBriefAction(
  _prev: BriefActionState,
  formData: FormData,
): Promise<BriefActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    const parsed = CreateBriefInputSchema.parse({
      title: formData.get("title"),
      brandKitId: optionalUuid(formData.get("brandKitId")),
      objective: optionalText(formData.get("objective")),
      audience: optionalText(formData.get("audience")),
      offer: optionalText(formData.get("offer")),
      platform: formData.get("platform"),
      aspectRatio: optionalText(formData.get("aspectRatio")),
      language: optionalText(formData.get("language")) ?? "en",
      headline: optionalText(formData.get("headline")),
      callToAction: optionalText(formData.get("callToAction")),
      visualDirection: optionalText(formData.get("visualDirection")),
    });

    const container = createServerContainer();
    const brief = await container.creativeBriefs.create(
      ctx.workspace.id,
      ctx.user.id,
      parsed,
      ctx.role,
    );
    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "creative_brief.created",
      targetType: "creative_brief",
      targetId: brief.id,
      metadata: { platform: brief.platform },
    });

    revalidatePath(ROUTES.briefs);
    revalidatePath(ROUTES.dashboard);
    return { error: null, success: `Brief "${brief.title}" created.` };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}

export async function updateBriefAction(
  _prev: BriefActionState,
  formData: FormData,
): Promise<BriefActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    const id = z.uuid().parse(formData.get("id"));
    const parsed = UpdateBriefInputSchema.parse({
      title: optionalText(formData.get("title")),
      brandKitId: optionalUuid(formData.get("brandKitId")),
      objective: optionalText(formData.get("objective")),
      audience: optionalText(formData.get("audience")),
      offer: optionalText(formData.get("offer")),
      platform: optionalText(formData.get("platform")),
      aspectRatio: optionalText(formData.get("aspectRatio")),
      language: optionalText(formData.get("language")),
      headline: optionalText(formData.get("headline")),
      callToAction: optionalText(formData.get("callToAction")),
      visualDirection: optionalText(formData.get("visualDirection")),
    });

    const container = createServerContainer();
    const brief = await container.creativeBriefs.update(
      ctx.workspace.id,
      id,
      parsed,
      ctx.role,
    );
    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "creative_brief.updated",
      targetType: "creative_brief",
      targetId: brief.id,
    });

    revalidatePath(ROUTES.briefs);
    return { error: null, success: `Brief "${brief.title}" updated.` };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}

export async function deleteBriefAction(formData: FormData): Promise<BriefActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    const id = z.uuid().parse(formData.get("id"));
    const container = createServerContainer();
    await container.creativeBriefs.delete(ctx.workspace.id, id, ctx.role);
    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "creative_brief.deleted",
      targetType: "creative_brief",
      targetId: id,
    });

    revalidatePath(ROUTES.briefs);
    revalidatePath(ROUTES.dashboard);
    return { error: null, success: "Creative brief deleted." };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}
