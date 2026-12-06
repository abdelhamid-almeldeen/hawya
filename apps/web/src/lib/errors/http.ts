import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ERROR_HTTP_STATUS, ErrorCodes } from "@hawya/shared";
import { DomainError } from "../../server/domain/errors";
import { AppError } from "./app-error";

/**
 * Converts any thrown value into a safe JSON error response.
 * AppError, DomainError, and ZodError map to their exact public HTTP status;
 * unknown values collapse to a generic 500 so internals are never exposed.
 */
export function toErrorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message, details: error.details ?? null } },
      { status: error.status },
    );
  }

  if (error instanceof DomainError) {
    const status = ERROR_HTTP_STATUS[error.code] ?? 500;
    return NextResponse.json(
      { error: { code: error.code, message: error.message, details: error.details ?? null } },
      { status },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: ErrorCodes.Validation,
          message: "Validation failed",
          details: error.issues,
        },
      },
      { status: 400 },
    );
  }

  return NextResponse.json(
    { error: { code: ErrorCodes.Internal, message: "Internal server error", details: null } },
    { status: 500 },
  );
}
