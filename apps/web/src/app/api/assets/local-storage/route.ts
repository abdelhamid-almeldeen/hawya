import { NextResponse, type NextRequest } from "next/server";
import { AppError } from "../../../../lib/errors/app-error";
import { toErrorResponse } from "../../../../lib/errors/http";
import { requireWorkspaceContext } from "../../../../server/auth-context";
import { getEnv, hasSupabaseConfig } from "../../../../server/config/env";
import { createServerContainer } from "../../../../server/container";
import { verifyLocalStorageSignature } from "../../../../server/infrastructure/storage/in-memory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function assertLocalStorageMode(): void {
  if (hasSupabaseConfig() || getEnv().NODE_ENV === "production") {
    throw AppError.notFound("Local storage endpoint is disabled");
  }
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    assertLocalStorageMode();
    const ctx = await requireWorkspaceContext();
    const path = request.nextUrl.searchParams.get("path") ?? "";
    const contentType = request.nextUrl.searchParams.get("contentType") ?? "";
    const expires = Number(request.nextUrl.searchParams.get("expires") ?? "0");
    const sig = request.nextUrl.searchParams.get("sig") ?? "";

    if (
      !verifyLocalStorageSignature({
        action: "upload",
        path,
        contentType,
        expiresAtMs: expires,
        signature: sig,
      })
    ) {
      throw AppError.forbidden("Invalid or expired signed upload URL");
    }

    if (!path.startsWith(`${ctx.workspace.id}/`)) {
      throw AppError.forbidden("Workspace storage prefix mismatch");
    }

    const bytes = new Uint8Array(await request.arrayBuffer());
    const container = createServerContainer();
    await container.storage.putObject(path, bytes, contentType);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    assertLocalStorageMode();
    const ctx = await requireWorkspaceContext();
    const path = request.nextUrl.searchParams.get("path") ?? "";
    const contentType = request.nextUrl.searchParams.get("contentType") ?? "";
    const expires = Number(request.nextUrl.searchParams.get("expires") ?? "0");
    const sig = request.nextUrl.searchParams.get("sig") ?? "";

    if (
      !verifyLocalStorageSignature({
        action: "read",
        path,
        contentType,
        expiresAtMs: expires,
        signature: sig,
      })
    ) {
      throw AppError.forbidden("Invalid or expired signed read URL");
    }

    if (!path.startsWith(`${ctx.workspace.id}/`)) {
      throw AppError.forbidden("Workspace storage prefix mismatch");
    }

    const container = createServerContainer();
    const object = await container.storage.getObject(path);
    return new NextResponse(Buffer.from(object.bytes), {
      status: 200,
      headers: {
        "Content-Type": object.contentType,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
