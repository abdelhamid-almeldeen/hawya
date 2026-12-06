import {
  computeCompositionLayout,
  validateCompositionLayers,
  type AspectRatio,
  type ComputedBox,
} from "@hawya/shared";
import type { CompositionLayer } from "../domain/composition";
import { ValidationError } from "../domain/errors";

export type { ComputedBox };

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
    const issues = validateCompositionLayers(layers);
    if (issues.length > 0) {
      throw new ValidationError(`Invalid composition layers: ${issues.join("; ")}`);
    }
  }

  computeLayout(aspectRatio: AspectRatio, layers: CompositionLayer[]): Map<string, ComputedBox> {
    this.validateLayers(layers);
    return computeCompositionLayout(aspectRatio, layers);
  }
}
