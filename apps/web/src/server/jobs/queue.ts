import type { QueuePort } from "../application/ports";
import type { BackgroundJob, JobHandler } from "./types";

/**
 * In-process queue used by the scaffold.
 *
 * This runs jobs immediately in the same process. It is intentionally NOT a
 * production queue: multi-instance deployments need a durable broker (e.g.
 * Postgres-backed queue, SQS, or a job runner). See
 * docs/architecture/extension-points.md for the intended boundary.
 */
export class InMemoryQueue implements QueuePort {
  private readonly handlers = new Map<string, JobHandler>();

  register(type: string, handler: JobHandler): void {
    this.handlers.set(type, handler);
  }

  hasHandler(type: string): boolean {
    return this.handlers.has(type);
  }

  async enqueue(job: BackgroundJob): Promise<void> {
    const handler = this.handlers.get(job.type);
    if (!handler) {
      throw new Error(`No handler registered for job type "${job.type}"`);
    }
    await handler(job.payload);
  }
}
