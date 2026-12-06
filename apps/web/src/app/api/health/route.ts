import { NextResponse } from "next/server";
import { getEnv } from "@/server/config/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const env = getEnv();
  return NextResponse.json({
    status: "ok",
    service: "hawya-web",
    time: new Date().toISOString(),
    environment: env.NODE_ENV,
    supabase: env.NEXT_PUBLIC_SUPABASE_URL ? "configured" : "not-configured",
  });
}
