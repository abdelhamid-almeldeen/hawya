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

export const RequestAssetUploadInputSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(1).max(120),
  byteSize: z.number().int().positive(),
  kind: AssetKindSchema,
  brandKitId: z.uuid().nullable().optional(),
});
export type RequestAssetUploadInput = z.infer<typeof RequestAssetUploadInputSchema>;

export const FinalizeAssetUploadInputSchema = z.object({
  id: z.uuid(),
  storagePath: z.string().min(1).max(1024),
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(1).max(120),
  byteSize: z.number().int().positive(),
  kind: AssetKindSchema,
  brandKitId: z.uuid().nullable().optional(),
});
export type FinalizeAssetUploadInput = z.infer<typeof FinalizeAssetUploadInputSchema>;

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

export const ExportDesignVersionRequestSchema = z.object({
  designVersionId: z.uuid(),
  platform: PlatformSchema,
  format: z.enum(["png", "jpeg", "webp"]),
});
export type ExportDesignVersionRequest = z.infer<typeof ExportDesignVersionRequestSchema>;
