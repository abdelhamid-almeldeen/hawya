import { z } from "zod";
import { slugSchema } from "@hawya/shared";

export const CreateWorkspaceInputSchema = z.object({
  name: z.string().min(1).max(120),
  slug: slugSchema.optional(),
});
export type CreateWorkspaceInput = z.infer<typeof CreateWorkspaceInputSchema>;

export const UpdateWorkspaceInputSchema = CreateWorkspaceInputSchema.partial();
export type UpdateWorkspaceInput = z.infer<typeof UpdateWorkspaceInputSchema>;

export const WorkspaceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: slugSchema,
  ownerId: z.uuid(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Workspace = z.infer<typeof WorkspaceSchema>;
