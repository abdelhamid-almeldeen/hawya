import { z } from "zod";

/**
 * Canonical identifier schemas.
 *
 * Database primary keys are UUIDs. Human-facing references (slugs, provider
 * request ids, correlation ids) are bounded strings.
 */
export const uuidSchema = z.uuid();

export type Uuid = z.infer<typeof uuidSchema>;

export const slugSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be lowercase kebab-case");

export type Slug = z.infer<typeof slugSchema>;

export const correlationIdSchema = z.string().min(1).max(128);

export type CorrelationId = z.infer<typeof correlationIdSchema>;
