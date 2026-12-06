import { z } from "zod";

/** Cursor-based pagination input shared by list endpoints and repositories. */
export const PaginationInputSchema = z.object({
  limit: z.number().int().min(1).max(100).default(20),
  cursor: z.string().max(512).optional(),
});
export type PaginationInput = z.infer<typeof PaginationInputSchema>;

export const PageInfoSchema = z.object({
  nextCursor: z.string().nullable(),
  hasMore: z.boolean(),
});
export type PageInfo = z.infer<typeof PageInfoSchema>;
