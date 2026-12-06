const REDACTED_KEYS = new Set([
  "password",
  "token",
  "secret",
  "secretkey",
  "secret_key",
  "authorization",
  "apikey",
  "api_key",
  "x-api-key",
  "access_token",
  "refresh_token",
  "secretref",
  "secret_ref",
]);

function redactKey(key: string): boolean {
  return REDACTED_KEYS.has(key.toLowerCase());
}

function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 4) return "[max-depth]";
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      out[key] = redactKey(key) ? "[redacted]" : redact(val, depth + 1);
    }
    return out;
  }
  return value;
}

export type LogLevel = "debug" | "info" | "warn" | "error";

/**
 * Structured, redacting logger.
 *
 * Never log raw provider secrets, tokens, or credentials. Sensitive keys are
 * replaced with `[redacted]` before output.
 */
export class StructuredLogger {
  constructor(private readonly context: Record<string, unknown> = {}) {}

  child(context: Record<string, unknown>): StructuredLogger {
    return new StructuredLogger({ ...this.context, ...context });
  }

  log(level: LogLevel, message: string, fields: Record<string, unknown> = {}): void {
    const entry = {
      level,
      message,
      ...this.context,
      ...(redact(fields) as Record<string, unknown>),
    };
    const output = process.env.STRUCTURED_LOGGING === "true" ? JSON.stringify(entry) : entry;
    const sink = level === "debug" ? console.log : console[level];
    sink(output);
  }

  debug(message: string, fields?: Record<string, unknown>): void {
    this.log("debug", message, fields);
  }

  info(message: string, fields?: Record<string, unknown>): void {
    this.log("info", message, fields);
  }

  warn(message: string, fields?: Record<string, unknown>): void {
    this.log("warn", message, fields);
  }

  error(message: string, fields?: Record<string, unknown>): void {
    this.log("error", message, fields);
  }
}

export const logger = new StructuredLogger({ service: "hawya-web" });
