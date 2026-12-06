import { z } from "zod";
import { ToneOfVoiceSchema } from "@hawya/shared";

const HexColorSchema = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "must be a hex color like #1a2b3c");

const FontNameSchema = z.string().trim().min(1).max(120);

export const BrandKitSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string().min(1).max(120),
  primaryColor: HexColorSchema.optional(),
  secondaryColor: HexColorSchema.optional(),
  accentColor: HexColorSchema.optional(),
  headingFont: FontNameSchema.optional(),
  bodyFont: FontNameSchema.optional(),
  headingFontAssetId: z.uuid().nullable().optional(),
  bodyFontAssetId: z.uuid().nullable().optional(),
  toneOfVoice: ToneOfVoiceSchema.optional(),
  guidelines: z.string().max(2000).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type BrandKit = z.infer<typeof BrandKitSchema>;

export const CreateBrandKitInputSchema = BrandKitSchema.omit({
  id: true,
  workspaceId: true,
  createdAt: true,
  updatedAt: true,
});
export type CreateBrandKitInput = z.infer<typeof CreateBrandKitInputSchema>;

export const UpdateBrandKitInputSchema = CreateBrandKitInputSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  "At least one field must be provided",
);
export type UpdateBrandKitInput = z.infer<typeof UpdateBrandKitInputSchema>;
