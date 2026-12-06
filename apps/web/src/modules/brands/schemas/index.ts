import { z } from "zod";
import { ToneOfVoiceSchema } from "@hawya/shared";

const HexColorSchema = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "must be a hex color like #1a2b3c");

export const BrandKitSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  name: z.string().min(1).max(120),
  primaryColor: HexColorSchema.optional(),
  secondaryColor: HexColorSchema.optional(),
  accentColor: HexColorSchema.optional(),
  toneOfVoice: ToneOfVoiceSchema.optional(),
  guidelines: z.string().max(2000).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type BrandKit = z.infer<typeof BrandKitSchema>;

export const CreateBrandKitInputSchema = BrandKitSchema.omit({ id: true, workspaceId: true, createdAt: true, updatedAt: true });
export type CreateBrandKitInput = z.infer<typeof CreateBrandKitInputSchema>;
