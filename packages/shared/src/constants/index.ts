import type { AspectRatio, Platform } from "../types/index";

export type PlatformDimensions = {
  width: number;
  height: number;
  label: string;
};

/**
 * Default export dimensions per platform (pixels at 1x).
 * Providers may request different sizes; these are the composition targets.
 */
export const PLATFORM_DIMENSIONS: Record<Platform, PlatformDimensions> = {
  instagram_post: { width: 1080, height: 1080, label: "Instagram Post" },
  instagram_story: { width: 1080, height: 1920, label: "Instagram Story" },
  instagram_reel: { width: 1080, height: 1920, label: "Instagram Reel" },
  facebook_post: { width: 1200, height: 630, label: "Facebook Post" },
  facebook_story: { width: 1080, height: 1920, label: "Facebook Story" },
  x_post: { width: 1600, height: 900, label: "X Post" },
  linkedin_post: { width: 1200, height: 1200, label: "LinkedIn Post" },
  pinterest_pin: { width: 1000, height: 1500, label: "Pinterest Pin" },
  tiktok_video: { width: 1080, height: 1920, label: "TikTok Video" },
};

/** Composition canvas dimensions per aspect ratio (pixels at 1x). */
export const ASPECT_RATIO_DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  "1:1": { width: 1080, height: 1080 },
  "4:5": { width: 1080, height: 1350 },
  "9:16": { width: 1080, height: 1920 },
  "16:9": { width: 1920, height: 1080 },
  "1.91:1": { width: 1200, height: 630 },
};

/** Hard upper bound for a single brand-asset upload. */ export const MAX_UPLOAD_BYTES =
  25 * 1024 * 1024;

/** Content types accepted for brand-asset uploads. */
export const ALLOWED_UPLOAD_CONTENT_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
  "font/woff2",
] as const;

/** Statuses after which a generation must never be auto-retried. */
export const TERMINAL_GENERATION_STATUSES = ["succeeded", "failed", "canceled"] as const;

/** Statuses that represent an unresolved completion and require reconciliation. */
export const AMBIGUOUS_GENERATION_STATUSES = ["pending", "queued", "running", "unknown"] as const;

export const DEFAULT_ASPECT_RATIO = "4:5" as const;
export const DEFAULT_LANGUAGE = "en" as const;

/** Maximum characters for user-editable short copy. */
export const MAX_CTA_LENGTH = 60 as const;
export const MAX_HEADLINE_LENGTH = 90 as const;
