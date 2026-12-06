import { GenerationStatusSchema, type GenerationStatus } from "@hawya/shared";

export { GenerationStatusSchema };

export const TERMINAL_STATUSES: readonly GenerationStatus[] = ["succeeded", "failed", "canceled"];

/**
 * Statuses whose true completion state cannot be inferred. These require
 * explicit reconciliation before any retry or billing decision.
 */
export const AMBIGUOUS_STATUSES: readonly GenerationStatus[] = [
  "pending",
  "queued",
  "running",
  "unknown",
];

export function isTerminal(status: GenerationStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export function isAmbiguous(status: GenerationStatus): boolean {
  return AMBIGUOUS_STATUSES.includes(status);
}

/**
 * Whether a failed request may be retried.
 *
 * `unknown` is intentionally NOT retried here: the provider may have completed
 * and charged for the request, so the caller must reconcile first. This encodes
 * the "never blindly retry a potentially chargeable operation" rule.
 */
export function canRetry(status: GenerationStatus): boolean {
  return status === "failed";
}
