import { ERROR_HTTP_STATUS, ErrorCodes, type ErrorCode } from "@hawya/shared";

/**
 * Application-level error carrying a public, stable error code.
 * Domain/infrastructure errors are translated into this at the boundary so
 * provider internals never leak to clients.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  private constructor(
    code: ErrorCode,
    message: string,
    options?: { details?: unknown; cause?: unknown },
  ) {
    super(message, options?.cause === undefined ? undefined : { cause: options.cause });
    this.name = "AppError";
    this.code = code;
    this.status = ERROR_HTTP_STATUS[code];
    this.details = options?.details;
  }

  static validation(message: string, details?: unknown): AppError {
    return new AppError(ErrorCodes.Validation, message, { details });
  }

  static unauthorized(message = "Authentication required"): AppError {
    return new AppError(ErrorCodes.Unauthorized, message);
  }

  static forbidden(message = "You do not have access to this resource"): AppError {
    return new AppError(ErrorCodes.Forbidden, message);
  }

  static notFound(message = "Resource not found", details?: unknown): AppError {
    return new AppError(ErrorCodes.NotFound, message, { details });
  }

  static conflict(message: string, details?: unknown): AppError {
    return new AppError(ErrorCodes.Conflict, message, { details });
  }

  static rateLimited(message = "Too many requests"): AppError {
    return new AppError(ErrorCodes.RateLimited, message);
  }

  static provider(message: string, details?: unknown, cause?: unknown): AppError {
    return new AppError(ErrorCodes.ProviderError, message, { details, cause });
  }

  static internal(message = "Internal server error", cause?: unknown): AppError {
    return new AppError(ErrorCodes.Internal, message, { cause });
  }

  static withCode(
    code: ErrorCode,
    message: string,
    options?: { details?: unknown; cause?: unknown },
  ): AppError {
    return new AppError(code, message, options);
  }

  toJSON(): { code: ErrorCode; message: string; details?: unknown } {
    return { code: this.code, message: this.message, details: this.details };
  }
}
