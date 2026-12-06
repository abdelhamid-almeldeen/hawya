import { NextResponse, type NextRequest } from "next/server";
import { uuidSchema } from "@hawya/shared";
import { toErrorResponse } from "../../../../lib/errors/http";
import { requireWorkspaceContext } from "../../../../server/auth-context";
import { createServerContainer } from "../../../../server/container";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const { id } = await context.params;
    const assetId = uuidSchema.parse(id);
    const ctx = await requireWorkspaceContext();
    const container = createServerContainer();

    await container.brandAssets.delete(ctx.workspace.id, ctx.user.id, assetId, ctx.role);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
