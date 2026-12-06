import { z } from "zod";
import { AssetKindSchema, PlatformSchema } from "@hawya/shared";

export const AssetMetadataSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  brandKitId: z.uuid().nullable(),
  kind: AssetKindSchema,
  storagePath: z.string().min(1).max(1024),
  fileName: z.string().min(1).max(255),
  contentType: z.string().min(1).max(120),
  byteSize: z.number().int().nonnegative(),
  createdBy: z.uuid().nullable(),
  createdAt: z.string(),
});
export type AssetMetadata = z.infer<typeof AssetMetadataSchema>;

export const UploadConstraintsSchema = z.object({
  maxBytes: z.number().int().positive(),
  allowedContentTypes: z.array(z.string().min(1).max(120)).min(1),
});
export type UploadConstraints = z.infer<typeof UploadConstraintsSchema>;

export const ExportRequestSchema = z.object({
  assetId: z.uuid(),
  platform: PlatformSchema,
  format: z.enum(["png", "jpeg", "webp"]),
});
export type ExportRequest = z.infer<typeof ExportRequestSchema>;
