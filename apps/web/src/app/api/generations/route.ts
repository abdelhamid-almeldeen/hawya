import { NextResponse, type NextRequest } from "next/server";
import { uuidSchema } from "@hawya/shared";
import { toErrorResponse } from "../../../lib/errors/http";
import { GenerationRequestSchema } from "../../../modules/generations/schemas";
import { requireWorkspaceContext } from "../../../server/auth-context";
import { createServerContainer } from "../../../server/container";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const ctx = await requireWorkspaceContext();
    const projectParam = request.nextUrl.searchParams.get("projectId");
    const projectId = projectParam ? uuidSchema.parse(projectParam) : undefined;
    const container = createServerContainer();

    const generations = await container.generations.list(
      ctx.user.id,
      ctx.workspace.id,
      projectId,
    );
    return NextResponse.json({ generations }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const parsed = GenerationRequestSchema.parse(body);
    const ctx = await requireWorkspaceContext();
    const container = createServerContainer();

    const requested = await container.generations.request(ctx.user.id, {
      workspaceId: ctx.workspace.id,
      projectId: parsed.projectId,
      providerConnectionId: parsed.providerConnectionId,
      capability: parsed.capability,
      prompt: parsed.prompt,
      negativePrompt: parsed.negativePrompt,
      idempotencyKey: parsed.idempotencyKey,
      parameters: parsed.parameters,
    });

    const latest = (await container.generationsRepo.findById(requested.id)) ?? requested;
    return NextResponse.json({ generation: latest }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
