import { NextResponse } from "next/server";
import { ErrorCodes } from "@hawya/shared";
import { AppError } from "./app-error";

/**
 * Converts any thrown value into a safe JSON error response.
 * Non-AppError values are collapsed to a generic 500 so internals are never
 * exposed to the client.
 */
export function toErrorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message, details: error.details ?? null } },
      { status: error.status },
    );
  }

  return NextResponse.json(
    { error: { code: ErrorCodes.Internal, message: "Internal server error", details: null } },
    { status: 500 },
  );
}
