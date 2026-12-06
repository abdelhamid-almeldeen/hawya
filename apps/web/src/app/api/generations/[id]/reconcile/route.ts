import { NextResponse, type NextRequest } from "next/server";
import { uuidSchema } from "@hawya/shared";
import { toErrorResponse } from "../../../../../lib/errors/http";
import { requireSessionUser } from "../../../../../server/auth-context";
import { createServerContainer } from "../../../../../server/container";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const user = await requireSessionUser();
    const { id } = await context.params;
    const generationId = uuidSchema.parse(id);
    const container = createServerContainer();

    const generation = await container.generations.reconcile(user.id, { generationId });
    return NextResponse.json({ generation }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
