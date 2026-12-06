import { ASPECT_RATIO_DIMENSIONS, type AspectRatio } from "@hawya/shared";
import type { CompositionLayer } from "../domain/composition";
import { ValidationError } from "../domain/errors";

export type ComputedBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

const MARGIN = 0.04;

/**
 * Deterministic composition engine.
 *
 * Given a set of validated layers, produces pixel-accurate placement for a
 * target aspect ratio. No randomness, no provider involvement: the same input
 * always yields the same output, which is what makes designs reproducible and
 * diffable across versions.
 */
export class CompositionService {
  validateLayers(layers: CompositionLayer[]): void {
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
      throw new ValidationError(`Invalid composition layers: ${issues.join("; ")}`);
    }
  }

  computeLayout(aspectRatio: AspectRatio, layers: CompositionLayer[]): Map<string, ComputedBox> {
    this.validateLayers(layers);

    const canvas = ASPECT_RATIO_DIMENSIONS[aspectRatio];
    const result = new Map<string, ComputedBox>();
    const ordered = [...layers].sort((a, b) => a.zIndex - b.zIndex || a.id.localeCompare(b.id));

    const textLayers = ordered.filter((layer) => layer.type === "text");
    const others = ordered.filter((layer) => layer.type !== "text" && layer.type !== "background");

    for (const layer of ordered) {
      if (layer.type === "background") {
        result.set(layer.id, { x: 0, y: 0, width: canvas.width, height: canvas.height });
      }
    }

    others.forEach((layer) => {
      result.set(layer.id, this.boxFor(layer, canvas.width, canvas.height));
    });

    const textBlockWidth = canvas.width * (1 - MARGIN * 2);
    const lineHeight = canvas.height * 0.08;
    textLayers.forEach((layer, index) => {
      const height = layer.size.height * canvas.height;
      const width = layer.size.width * textBlockWidth;
      const x = canvas.width * layer.position.x;
      const y = canvas.height * (MARGIN + index * 0.1) + lineHeight * index;
      result.set(layer.id, { x, y, width, height });
    });

    return result;
  }

  private boxFor(layer: CompositionLayer, canvasWidth: number, canvasHeight: number): ComputedBox {
    const width = layer.size.width * canvasWidth;
    const height = layer.size.height * canvasHeight;
    const x = layer.position.x * canvasWidth;
    const y = layer.position.y * canvasHeight;
    return { x, y, width, height };
  }
}
