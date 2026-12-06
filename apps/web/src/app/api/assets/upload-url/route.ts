import { NextResponse, type NextRequest } from "next/server";
import { AppError } from "@/lib/errors/app-error";
import { toErrorResponse } from "@/lib/errors/http";
import { RequestAssetUploadInputSchema } from "@/modules/assets/schemas";
import { requireWorkspaceContext } from "@/lib/server/auth-context";
import { createServerContainer, getAssetUploadRateLimiter } from "@/lib/server/container";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();
    const parsed = RequestAssetUploadInputSchema.parse(body);
    const ctx = await requireWorkspaceContext();

    if (!getAssetUploadRateLimiter().check(`upload:${ctx.workspace.id}`).allowed) {
      throw AppError.rateLimited("Asset upload rate limit exceeded. Please try again shortly.");
    }

    const container = createServerContainer();
    const upload = await container.brandAssets.requestUpload(ctx.workspace.id, parsed, ctx.role);

    return NextResponse.json(upload, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
