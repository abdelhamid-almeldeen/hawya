import { ErrorCodes, type ErrorCode } from "@hawya/shared";

/**
 * Pure domain error hierarchy.
 *
 * Domain code depends only on `@hawya/shared` and never on infrastructure or
 * framework packages. See tests/architecture/boundaries.test.ts.
 */
export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export class ValidationError extends DomainError {
  constructor(message: string, details?: unknown) {
    super(ErrorCodes.Validation, message, details);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends DomainError {
  constructor(message = "Resource not found", details?: unknown) {
    super(ErrorCodes.NotFound, message, details);
    this.name = "NotFoundError";
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = "Access denied", details?: unknown) {
    super(ErrorCodes.Forbidden, message, details);
    this.name = "ForbiddenError";
  }
}

export class ConflictError extends DomainError {
  constructor(message: string, details?: unknown) {
    super(ErrorCodes.Conflict, message, details);
    this.name = "ConflictError";
  }
}
