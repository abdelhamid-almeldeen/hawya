import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors/app-error";
import { toErrorResponse } from "@/lib/errors/http";
import { requireWorkspaceContext } from "@/server/auth-context";
import { getEnv, hasSupabaseConfig } from "@/server/config/env";
import { createServerContainer } from "@/server/container";
import { verifyLocalStorageSignature } from "@/server/infrastructure/storage/in-memory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LocalStorageQuerySchema = z.object({
  path: z.string().min(1),
  contentType: z.string().min(1),
  expires: z.coerce.number().finite().positive(),
  sig: z.string().min(1),
});

function assertLocalStorageMode(): void {
  if (hasSupabaseConfig() || getEnv().NODE_ENV === "production") {
    throw AppError.notFound("Local storage endpoint is disabled");
  }
}

function parseSignedQuery(request: NextRequest) {
  return LocalStorageQuerySchema.parse({
    path: request.nextUrl.searchParams.get("path"),
    contentType: request.nextUrl.searchParams.get("contentType"),
    expires: request.nextUrl.searchParams.get("expires"),
    sig: request.nextUrl.searchParams.get("sig"),
  });
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  try {
    assertLocalStorageMode();
    const ctx = await requireWorkspaceContext();
    const query = parseSignedQuery(request);

    if (
      !verifyLocalStorageSignature({
        action: "upload",
        path: query.path,
        contentType: query.contentType,
        expiresAtMs: query.expires,
        signature: query.sig,
      })
    ) {
      throw AppError.forbidden("Invalid or expired signed upload URL");
    }

    if (!query.path.startsWith(`${ctx.workspace.id}/`)) {
      throw AppError.forbidden("Workspace storage prefix mismatch");
    }

    const bytes = new Uint8Array(await request.arrayBuffer());
    const container = createServerContainer();
    await container.storage.putObject(query.path, bytes, query.contentType);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    assertLocalStorageMode();
    const ctx = await requireWorkspaceContext();
    const query = parseSignedQuery(request);

    if (
      !verifyLocalStorageSignature({
        action: "read",
        path: query.path,
        contentType: query.contentType,
        expiresAtMs: query.expires,
        signature: query.sig,
      })
    ) {
      throw AppError.forbidden("Invalid or expired signed read URL");
    }

    if (!query.path.startsWith(`${ctx.workspace.id}/`)) {
      throw AppError.forbidden("Workspace storage prefix mismatch");
    }

    const container = createServerContainer();
    const object = await container.storage.getObject(query.path);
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
