import {
  computeCompositionLayout,
  validateCompositionLayers,
  type AspectRatio,
  type ComputedBox,
} from "@hawya/shared";
import type { CompositionLayer } from "./schemas";

export type ComputedLayoutBox = ComputedBox;

/**
 * Pure client-safe deterministic composition layout computation backed by
 * `@hawya/shared` so studio preview matches server export pixel-for-pixel.
 */
export function computeDeterministicLayout(
  aspectRatio: AspectRatio,
  layers: CompositionLayer[],
): { boxes: Map<string, ComputedLayoutBox>; error: string | null } {
  const issues = validateCompositionLayers(layers);
  if (issues.length > 0) {
    return { boxes: new Map(), error: `Invalid composition layers: ${issues.join("; ")}` };
  }
  return { boxes: computeCompositionLayout(aspectRatio, layers), error: null };
}
