import { z } from "zod";
import {
  AspectRatioSchema,
  MAX_CTA_LENGTH,
  MAX_HEADLINE_LENGTH,
  PlatformSchema,
} from "@hawya/shared";

export const CreateBriefInputSchema = z.object({
  title: z.string().min(1).max(160),
  brandKitId: z.uuid().nullable().optional(),
  objective: z.string().max(1000).optional(),
  audience: z.string().max(500).optional(),
  offer: z.string().max(500).optional(),
  platform: PlatformSchema,
  aspectRatio: AspectRatioSchema.optional(),
  language: z.string().min(2).max(10).default("en"),
  headline: z.string().max(MAX_HEADLINE_LENGTH).optional(),
  callToAction: z.string().max(MAX_CTA_LENGTH).optional(),
  visualDirection: z.string().max(1000).optional(),
});
export type CreateBriefInput = z.input<typeof CreateBriefInputSchema>;

export const UpdateBriefInputSchema = CreateBriefInputSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  "At least one field must be provided",
);
export type UpdateBriefInput = z.input<typeof UpdateBriefInputSchema>;

export const CreativeBriefSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  brandKitId: z.uuid().nullable(),
  createdBy: z.uuid().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  ...CreateBriefInputSchema.omit({ brandKitId: true }).shape,
});
export type CreativeBrief = z.infer<typeof CreativeBriefSchema>;
