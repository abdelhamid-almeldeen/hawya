import { z } from "zod";
import { AssetMetadataSchema } from "./schemas";
import type { AssetWithSignedUrl } from "./services";

export const AssetWithSignedUrlSchema = AssetMetadataSchema.extend({
  signedUrl: z.string(),
});

export const AssetsListResponseSchema = z.object({
  assets: z.array(AssetWithSignedUrlSchema),
});

export async function fetchWorkspaceAssets(): Promise<AssetWithSignedUrl[] | null> {
  const res = await fetch("/api/assets");
  if (!res.ok) return null;
  const parsed = AssetsListResponseSchema.safeParse(await res.json());
  return parsed.success ? parsed.data.assets : null;
}
