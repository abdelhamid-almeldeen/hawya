import { isRedirectError } from "next/dist/client/components/redirect-error";
import { ZodError } from "zod";
import { ErrorCodes, type ErrorCode } from "@hawya/shared";
import { DomainError } from "../../server/domain/errors";
import { AppError } from "./app-error";

export type ActionErrorPayload = {
  code: ErrorCode;
  message: string;
};

/**
 * Re-throws Next.js internal redirect errors so Server Action redirects
 * propagate cleanly instead of being caught as failures.
 */
export function rethrowIfRedirect(error: unknown): void {
  if (isRedirectError(error)) {
    throw error;
  }
}

/**
 * Translates thrown domain, application, and validation errors into safe
 * Server Action error payloads without exposing internal details.
 */
export function toActionError(error: unknown): ActionErrorPayload {
  rethrowIfRedirect(error);

  if (error instanceof AppError || error instanceof DomainError) {
    return { code: error.code, message: error.message };
  }

  if (error instanceof ZodError) {
    const first = error.issues[0];
    return {
      code: ErrorCodes.Validation,
      message: first ? `${first.path.join(".") || "input"}: ${first.message}` : "Invalid input",
    };
  }

  return {
    code: ErrorCodes.Internal,
    message: "Something went wrong. Please try again.",
  };
}
