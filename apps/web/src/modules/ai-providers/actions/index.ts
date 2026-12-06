"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CapabilitySchema } from "@hawya/shared";
import { ROUTES } from "../../../lib/constants/routes";
import { AppError } from "../../../lib/errors/app-error";
import { toActionError } from "../../../lib/errors/action-error";
import { requireWorkspaceContext } from "../../../server/auth-context";
import { createServerContainer, getProviderConnectionRateLimiter } from "../../../server/container";
import { CreateConnectionWithKeyInputSchema } from "../schemas";

export type ProviderActionState = {
  error: string | null;
  success: string | null;
};

function assertProviderRateLimit(workspaceId: string): void {
  const result = getProviderConnectionRateLimiter().check(`provider:${workspaceId}`);
  if (!result.allowed) {
    throw AppError.rateLimited("Too many provider connection operations. Please wait.");
  }
}

export async function createProviderConnectionAction(
  _prev: ProviderActionState,
  formData: FormData,
): Promise<ProviderActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    assertProviderRateLimit(ctx.workspace.id);

    const rawCaps = formData.getAll("capabilities").map((item) => String(item));
    const capabilities = z.array(CapabilitySchema).min(1).parse(rawCaps);
    const rawModel = formData.get("model");

    const parsed = CreateConnectionWithKeyInputSchema.parse({
      provider: formData.get("provider"),
      label: formData.get("label"),
      apiKey: formData.get("apiKey"),
      model:
        typeof rawModel === "string" && rawModel.trim().length > 0 ? rawModel.trim() : undefined,
      capabilities,
    });

    const container = createServerContainer();
    const created = await container.providerManagement.createWithApiKey({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      role: ctx.role,
      input: parsed,
    });

    revalidatePath(ROUTES.providers);
    revalidatePath(ROUTES.dashboard);
    return { error: null, success: `Provider connection "${created.label}" registered.` };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}

export async function validateProviderConnectionAction(
  formData: FormData,
): Promise<ProviderActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    assertProviderRateLimit(ctx.workspace.id);
    const connectionId = z.uuid().parse(formData.get("connectionId"));

    const container = createServerContainer();
    const result = await container.providerManagement.validate({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      role: ctx.role,
      connectionId,
    });

    if (!result.ok) {
      return { error: result.error, success: null };
    }
    return {
      error: null,
      success: `Connection verified. Capabilities: ${result.capabilities.join(", ")}.`,
    };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}

export async function toggleProviderConnectionAction(
  formData: FormData,
): Promise<ProviderActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    assertProviderRateLimit(ctx.workspace.id);
    const connectionId = z.uuid().parse(formData.get("connectionId"));
    const isActive = z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .parse(formData.get("isActive"));

    const container = createServerContainer();
    const updated = await container.providerManagement.setActive({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      role: ctx.role,
      connectionId,
      isActive,
    });

    revalidatePath(ROUTES.providers);
    return {
      error: null,
      success: `Connection "${updated.label}" ${updated.isActive ? "enabled" : "disabled"}.`,
    };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}

export async function disconnectProviderConnectionAction(
  formData: FormData,
): Promise<ProviderActionState> {
  try {
    const ctx = await requireWorkspaceContext();
    assertProviderRateLimit(ctx.workspace.id);
    const connectionId = z.uuid().parse(formData.get("connectionId"));

    const container = createServerContainer();
    await container.providerManagement.disconnect({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      role: ctx.role,
      connectionId,
    });

    revalidatePath(ROUTES.providers);
    revalidatePath(ROUTES.dashboard);
    return { error: null, success: "Provider connection disconnected." };
  } catch (error) {
    return { error: toActionError(error).message, success: null };
  }
}
