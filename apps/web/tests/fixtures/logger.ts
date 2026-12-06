import type { LoggerPort } from "../../src/server/application/ports";

export class SilentLogger implements LoggerPort {
  debug(): void {}
  info(): void {}
  warn(): void {}
  error(): void {}
}
