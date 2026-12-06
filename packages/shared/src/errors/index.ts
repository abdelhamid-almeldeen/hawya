/**
 * Canonical error codes.
 *
 * These are the *public* categories that map to HTTP responses and UI states.
 * Domain and infrastructure errors translate their specifics into one of
 * these codes at the boundary; they never leak provider internals verbatim.
 */
export const ErrorCodes = {
  Validation: "validation_error",
  Unauthorized: "unauthorized",
  Forbidden: "forbidden",
  NotFound: "not_found",
  Conflict: "conflict",
  RateLimited: "rate_limited",
  ProviderError: "provider_error",
  ProviderTimeout: "provider_timeout",
  ProviderUnknown: "provider_unknown",
  SecretUnavailable: "secret_unavailable",
  Internal: "internal_error",
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

/** Maps a public error code to an HTTP status. */
export const ERROR_HTTP_STATUS: Record<ErrorCode, number> = {
  validation_error: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  provider_error: 502,
  provider_timeout: 504,
  provider_unknown: 502,
  secret_unavailable: 500,
  internal_error: 500,
};
