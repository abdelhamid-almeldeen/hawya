import { NextResponse, type NextRequest } from "next/server";
import { AssetKindSchema } from "@hawya/shared";
import { toErrorResponse } from "../../../lib/errors/http";
import { FinalizeAssetUploadInputSchema } from "../../../modules/assets/schemas";
import { requireWorkspaceContext } from "../../../server/auth-context";
import { createServerContainer } from "../../../server/container";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const ctx = await requireWorkspaceContext();
    const kindParam = request.nextUrl.searchParams.get("kind");
    const kind = kindParam ? AssetKindSchema.parse(kindParam) : undefined;
    const container = createServerContainer();

    const assets = await container.brandAssets.listWithUrls(ctx.workspace.id, kind);
    return NextResponse.json({ assets }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const parsed = FinalizeAssetUploadInputSchema.parse(body);
    const ctx = await requireWorkspaceContext();
    const container = createServerContainer();

    const asset = await container.brandAssets.finalizeUpload(
      ctx.workspace.id,
      ctx.user.id,
      parsed,
      ctx.role,
    );

    return NextResponse.json({ asset }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
