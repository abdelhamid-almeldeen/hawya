/**
 * Sentry integration boundary.
 *
 * The SDK is not installed by default. When `SENTRY_DSN` is present, call
 * `initSentry()` once at process start (instrumentation hook). Until then,
 * `captureException` is a safe no-op, so calling code never needs to branch on
 * whether monitoring is enabled.
 */
let initialized = false;

export function initSentry(): void {
  if (initialized || !process.env.SENTRY_DSN) return;
  initialized = true;
  // Real initialization would import @sentry/nextjs here. Kept as a boundary
  // so adding the dependency later is a one-line change.
}

export function captureException(error: unknown, context?: Record<string, unknown>): void {
  if (!initialized) return;
  // Sentry SDK call would go here. Context is attached, not the raw error.
  void error;
  void context;
}
