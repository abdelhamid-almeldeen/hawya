import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/server/domain/errors";

type PostgrestLikeError = {
  code?: string;
  message?: string;
  details?: string | null;
};

/**
 * Translates Postgres / PostgREST error codes into pure DomainErrors so
 * route and Server Action error mappers never collapse database constraints
 * into HTTP 500s.
 */
export function throwMappedSupabaseError(error: PostgrestLikeError, context: string): never {
  const code = error.code ?? "";
  if (code === "23505") {
    throw new ConflictError(`${context}: already exists`, { pgCode: code });
  }
  if (code === "42501") {
    throw new ForbiddenError(`${context}: permission denied`, { pgCode: code });
  }
  if (code === "22P02" || code === "23514" || code === "23502" || code === "23503") {
    throw new ValidationError(`${context}: invalid data`, { pgCode: code });
  }
  if (code === "PGRST116") {
    throw new NotFoundError(`${context}: not found`, { pgCode: code });
  }
  throw new Error(`${context} failed (${code || "unknown"})`);
}
