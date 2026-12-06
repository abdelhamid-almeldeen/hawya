import { NextResponse, type NextRequest } from "next/server";
import { toErrorResponse } from "../../../../lib/errors/http";
import { RequestAssetUploadInputSchema } from "../../../../modules/assets/schemas";
import { requireWorkspaceContext } from "../../../../server/auth-context";
import { createServerContainer } from "../../../../server/container";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const parsed = RequestAssetUploadInputSchema.parse(body);
    const ctx = await requireWorkspaceContext();
    const container = createServerContainer();

    const upload = await container.brandAssets.requestUpload(
      ctx.workspace.id,
      parsed,
      ctx.role,
    );

    return NextResponse.json(upload, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
