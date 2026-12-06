import { randomUUID } from "node:crypto";

export const CORRELATION_ID_HEADER = "x-correlation-id";

export function newCorrelationId(): string {
  return randomUUID();
}

export function getCorrelationId(headers: Headers): string {
  const incoming = headers.get(CORRELATION_ID_HEADER);
  return incoming && incoming.length > 0 ? incoming.slice(0, 128) : newCorrelationId();
}
