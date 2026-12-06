import { z } from "zod";
import { AspectRatioSchema, CompositionLayerTypeSchema } from "@hawya/shared";

export const CompositionLayerSchema = z.object({
  id: z.uuid(),
  type: CompositionLayerTypeSchema,
  content: z.string().max(500),
  assetId: z.uuid().nullable(),
  position: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
  size: z.object({ width: z.number().gt(0).max(1), height: z.number().gt(0).max(1) }),
  zIndex: z.number().int().min(0).max(100),
  style: z.record(z.string(), z.string()).nullable(),
});
export type CompositionLayer = z.infer<typeof CompositionLayerSchema>;

export const CompositionDocumentSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  projectId: z.uuid(),
  backgroundAssetId: z.uuid().nullable(),
  aspectRatio: AspectRatioSchema,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  layers: z.array(CompositionLayerSchema),
  version: z.number().int().positive(),
});
export type CompositionDocument = z.infer<typeof CompositionDocumentSchema>;

export const SaveDesignVersionInputSchema = z.object({
  projectId: z.uuid(),
  backgroundAssetId: z.uuid().nullable(),
  aspectRatio: AspectRatioSchema,
  layers: z.array(CompositionLayerSchema),
});
export type SaveDesignVersionInput = z.infer<typeof SaveDesignVersionInputSchema>;

export const DesignVersionSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  projectId: z.uuid(),
  backgroundAssetId: z.uuid().nullable(),
  composition: CompositionDocumentSchema,
  version: z.number().int().positive(),
  createdBy: z.uuid().nullable(),
  createdAt: z.string(),
});
export type DesignVersion = z.infer<typeof DesignVersionSchema>;
