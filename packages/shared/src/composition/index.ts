import { ASPECT_RATIO_DIMENSIONS } from "../constants/index";
import type { AspectRatio, CompositionLayerType } from "../schemas/index";

export type CompositionLayerInput = {
  id: string;
  type: CompositionLayerType;
  content: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
  zIndex: number;
};

export type ComputedBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export function validateCompositionLayers(layers: readonly CompositionLayerInput[]): string[] {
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

  return issues;
}

/**
 * Pure deterministic layout computation shared between server rendering and
 * client studio preview. Background layers always fill the target canvas;
 * all other layers compute exact pixel boxes from validated coordinates.
 */
export function computeCompositionLayout(
  aspectRatio: AspectRatio,
  layers: readonly CompositionLayerInput[],
): Map<string, ComputedBox> {
  const canvas = ASPECT_RATIO_DIMENSIONS[aspectRatio];
  const result = new Map<string, ComputedBox>();
  const ordered = [...layers].sort((a, b) => a.zIndex - b.zIndex || a.id.localeCompare(b.id));

  for (const layer of ordered) {
    if (layer.type === "background") {
      result.set(layer.id, { x: 0, y: 0, width: canvas.width, height: canvas.height });
    } else {
      result.set(layer.id, {
        x: layer.position.x * canvas.width,
        y: layer.position.y * canvas.height,
        width: layer.size.width * canvas.width,
        height: layer.size.height * canvas.height,
      });
    }
  }

  return result;
}
