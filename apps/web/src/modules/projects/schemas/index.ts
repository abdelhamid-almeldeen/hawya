import { z } from "zod";
import { ProjectStatusSchema, type ProjectStatus } from "@hawya/shared";

export const ALLOWED_PROJECT_STATUS_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  draft: ["in_progress"],
  in_progress: ["ready", "archived"],
  ready: ["in_progress", "archived"],
  archived: [],
};

export const CreateProjectInputSchema = z.object({
  name: z.string().min(1).max(160),
  brandKitId: z.uuid().nullable(),
  briefId: z.uuid().nullable(),
});
export type CreateProjectInput = z.infer<typeof CreateProjectInputSchema>;

export const ProjectSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string(),
  brandKitId: z.uuid().nullable(),
  briefId: z.uuid().nullable(),
  status: ProjectStatusSchema,
  createdBy: z.uuid().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Project = z.infer<typeof ProjectSchema>;

export const UpdateProjectStatusInputSchema = z.object({
  status: ProjectStatusSchema,
});
export type UpdateProjectStatusInput = z.infer<typeof UpdateProjectStatusInputSchema>;
