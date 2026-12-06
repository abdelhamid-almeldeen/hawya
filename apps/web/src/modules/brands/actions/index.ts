"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ROUTES } from "../../../lib/constants/routes";
import { toActionError } from "../../../lib/errors/action-error";
import { requireWorkspaceContext } from "../../../server/auth-context";
import { createServerContainer } from "../../../server/container";
import {
  CreateBrandKitInputSchema,
  UpdateBrandKitInputSchema,
} from "../schemas";

export type BrandKitActionState = {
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

export async function createBrandKitAction(
  _prev: BrandKitActionState,
  formData: FormData,
): Promise<BrandKitActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    const parsed = CreateBrandKitInputSchema.parse({
      name: formData.get("name"),
      primaryColor: optionalText(formData.get("primaryColor")),
      secondaryColor: optionalText(formData.get("secondaryColor")),
      accentColor: optionalText(formData.get("accentColor")),
      headingFont: optionalText(formData.get("headingFont")),
      bodyFont: optionalText(formData.get("bodyFont")),
      headingFontAssetId: optionalUuid(formData.get("headingFontAssetId")),
      bodyFontAssetId: optionalUuid(formData.get("bodyFontAssetId")),
      toneOfVoice: optionalText(formData.get("toneOfVoice")),
      guidelines: optionalText(formData.get("guidelines")),
    });

    const container = createServerContainer();
    const kit = await container.brandKits.create(ctx.workspace.id, parsed, ctx.role);
    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "brand_kit.created",
      targetType: "brand_kit",
      targetId: kit.id,
      metadata: { name: kit.name },
    });

    revalidatePath(ROUTES.brands);
    revalidatePath(ROUTES.dashboard);
    return { error: null, success: `Brand kit "${kit.name}" created.` };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}

export async function updateBrandKitAction(
  _prev: BrandKitActionState,
  formData: FormData,
): Promise<BrandKitActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    const id = z.uuid().parse(formData.get("id"));
    const parsed = UpdateBrandKitInputSchema.parse({
      name: optionalText(formData.get("name")),
      primaryColor: optionalText(formData.get("primaryColor")),
      secondaryColor: optionalText(formData.get("secondaryColor")),
      accentColor: optionalText(formData.get("accentColor")),
      headingFont: optionalText(formData.get("headingFont")),
      bodyFont: optionalText(formData.get("bodyFont")),
      headingFontAssetId: optionalUuid(formData.get("headingFontAssetId")),
      bodyFontAssetId: optionalUuid(formData.get("bodyFontAssetId")),
      toneOfVoice: optionalText(formData.get("toneOfVoice")),
      guidelines: optionalText(formData.get("guidelines")),
    });

    const container = createServerContainer();
    const kit = await container.brandKits.update(ctx.workspace.id, id, parsed, ctx.role);
    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "brand_kit.updated",
      targetType: "brand_kit",
      targetId: kit.id,
    });

    revalidatePath(ROUTES.brands);
    return { error: null, success: `Brand kit "${kit.name}" updated.` };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}

export async function deleteBrandKitAction(formData: FormData): Promise<BrandKitActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    const id = z.uuid().parse(formData.get("id"));
    const container = createServerContainer();
    await container.brandKits.delete(ctx.workspace.id, id, ctx.role);
    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "brand_kit.deleted",
      targetType: "brand_kit",
      targetId: id,
    });

    revalidatePath(ROUTES.brands);
    revalidatePath(ROUTES.dashboard);
    return { error: null, success: "Brand kit deleted." };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}
