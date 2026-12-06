import { ErrorCodes } from "@hawya/shared";
import { DomainError } from "@/server/domain/errors";
import type { ProviderErrorCategory } from "@/server/domain/provider/types";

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

export function toDomainError(
  category: ProviderErrorCategory,
  message: string,
  cause?: unknown,
): DomainError {
  const code = CATEGORY_TO_CODE[category];
  return new DomainError(code, message, cause !== undefined ? { cause } : undefined);
}
