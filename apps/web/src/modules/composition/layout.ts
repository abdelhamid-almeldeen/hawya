import { ASPECT_RATIO_DIMENSIONS, type AspectRatio } from "@hawya/shared";
import type { CompositionLayer } from "./schemas";

export type ComputedLayoutBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

const MARGIN = 0.04;

/**
 * Pure client-safe deterministic composition layout computation mirroring
 * `CompositionService.computeLayout` without importing server modules.
 */
export function computeDeterministicLayout(
  aspectRatio: AspectRatio,
  layers: CompositionLayer[],
): { boxes: Map<string, ComputedLayoutBox>; error: string | null } {
  const issues: string[] = [];
  layers.forEach((layer, index) => {
    if (layer.content.length > 500) {
      issues.push(`Layer ${index} (${layer.type}) content exceeds 500 characters`);
    }
    if (
      layer.position.x < 0 ||
      layer.position.x > 1 ||
      layer.position.y < 0 ||
      layer.position.y > 1
    ) {
      issues.push(`Layer ${index} (${layer.type}) position must be within [0, 1]`);
    }
    if (
      layer.size.width <= 0 ||
      layer.size.width > 1 ||
      layer.size.height <= 0 ||
      layer.size.height > 1
    ) {
      issues.push(`Layer ${index} (${layer.type}) size must be within (0, 1]`);
    }
    if (layer.zIndex < 0 || layer.zIndex > 100) {
      issues.push(`Layer ${index} (${layer.type}) zIndex must be within [0, 100]`);
    }
  });

  if (issues.length > 0) {
    return { boxes: new Map(), error: `Invalid composition layers: ${issues.join("; ")}` };
  }

  const canvas = ASPECT_RATIO_DIMENSIONS[aspectRatio];
  const boxes = new Map<string, ComputedLayoutBox>();
  const ordered = [...layers].sort((a, b) => a.zIndex - b.zIndex || a.id.localeCompare(b.id));

  for (const layer of ordered) {
    if (layer.type === "background") {
      boxes.set(layer.id, { x: 0, y: 0, width: canvas.width, height: canvas.height });
    } else if (layer.type !== "text") {
      boxes.set(layer.id, {
        x: layer.position.x * canvas.width,
        y: layer.position.y * canvas.height,
        width: layer.size.width * canvas.width,
        height: layer.size.height * canvas.height,
      });
    }
  }

  const textBlockWidth = canvas.width * (1 - MARGIN * 2);
  const lineHeight = canvas.height * 0.08;
  ordered
    .filter((layer) => layer.type === "text")
    .forEach((layer, index) => {
      boxes.set(layer.id, {
        x: canvas.width * layer.position.x,
        y: canvas.height * (MARGIN + index * 0.1) + lineHeight * index,
        width: layer.size.width * textBlockWidth,
        height: layer.size.height * canvas.height,
      });
    });

  return { boxes, error: null };
}
