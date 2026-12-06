import { ErrorCodes } from "@hawya/shared";
import type { ProviderErrorCategory } from "../../domain/provider/types";
import { AppError } from "../../../lib/errors/app-error";

/**
 * Maps provider-specific error categories onto the public error vocabulary.
 *
 * The mapping is intentionally coarse: clients see a stable code, while the
 * provider's own message is preserved only in redacted server logs.
 */
const CATEGORY_TO_CODE: Record<
  ProviderErrorCategory,
  (typeof ErrorCodes)[keyof typeof ErrorCodes]
> = {
  invalid_request: ErrorCodes.Validation,
  auth: ErrorCodes.ProviderError,
  rate_limit: ErrorCodes.RateLimited,
  timeout: ErrorCodes.ProviderTimeout,
  capacity: ErrorCodes.ProviderError,
  content_policy: ErrorCodes.Validation,
  unknown: ErrorCodes.ProviderUnknown,
};

export function toAppError(
  category: ProviderErrorCategory,
  message: string,
  cause?: unknown,
): AppError {
  const code = CATEGORY_TO_CODE[category];
  return AppError.withCode(code, message, { cause });
}
