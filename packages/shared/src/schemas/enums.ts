import { z } from "zod";

/**
 * Domain enumerations shared by every layer.
 *
 * These intentionally model *intent* rather than any single provider's
 * vocabulary. Provider-specific values are mapped onto these at the
 * infrastructure boundary (see docs/architecture/provider-adapters.md).
 */

export const PlatformSchema = z.enum([
  "instagram_post",
  "instagram_story",
  "instagram_reel",
  "facebook_post",
  "facebook_story",
  "x_post",
  "linkedin_post",
  "pinterest_pin",
  "tiktok_video",
]);
export type Platform = z.infer<typeof PlatformSchema>;

export const AspectRatioSchema = z.enum(["1:1", "4:5", "9:16", "16:9", "1.91:1"]);
export type AspectRatio = z.infer<typeof AspectRatioSchema>;

export const GenerationStatusSchema = z.enum([
  "pending",
  "queued",
  "running",
  "succeeded",
  "failed",
  "canceled",
  "unknown",
]);
export type GenerationStatus = z.infer<typeof GenerationStatusSchema>;

export const CapabilitySchema = z.enum([
  "text",
  "image_generation",
  "image_editing",
  "reference_understanding",
  "video_generation",
]);
export type Capability = z.infer<typeof CapabilitySchema>;

export const ProviderKindSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "replicate",
  "fal",
  "stability",
  "other",
]);
export type ProviderKind = z.infer<typeof ProviderKindSchema>;

export const ProjectStatusSchema = z.enum(["draft", "in_progress", "ready", "archived"]);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const AssetKindSchema = z.enum([
  "logo",
  "product_image",
  "reference_image",
  "generated_image",
  "font",
]);
export type AssetKind = z.infer<typeof AssetKindSchema>;

export const WorkspaceRoleSchema = z.enum(["owner", "admin", "member", "viewer"]);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;

export const ToneOfVoiceSchema = z.enum([
  "professional",
  "friendly",
  "playful",
  "luxury",
  "bold",
  "minimal",
  "custom",
]);
export type ToneOfVoice = z.infer<typeof ToneOfVoiceSchema>;

export const CompositionLayerTypeSchema = z.enum([
  "background",
  "text",
  "logo",
  "call_to_action",
  "disclaimer",
]);
export type CompositionLayerType = z.infer<typeof CompositionLayerTypeSchema>;
