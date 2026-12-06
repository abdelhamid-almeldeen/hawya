import { describe, expect, it } from "vitest";
import { CompositionService } from "../../src/server/application/composition.service";
import type { CompositionLayer } from "../../src/server/domain/composition";

const service = new CompositionService();

function layer(overrides: Partial<CompositionLayer> = {}): CompositionLayer {
  return {
    id: "layer-1",
    type: "text",
    content: "Hello",
    assetId: null,
    position: { x: 0.04, y: 0.04 },
    size: { width: 0.92, height: 0.08 },
    zIndex: 1,
    style: null,
    ...overrides,
  };
}

describe("CompositionService", () => {
  it("produces a deterministic layout for the same input", () => {
    const layers = [layer()];
    const first = service.computeLayout("4:5", layers);
    const second = service.computeLayout("4:5", layers);
    expect(first).toEqual(second);
  });

  it("places a background across the full canvas", () => {
    const layers = [layer({ id: "bg", type: "background", position: { x: 0, y: 0 }, size: { width: 1, height: 1 } })];
    const layout = service.computeLayout("1:1", layers);
    const box = layout.get("bg");
    expect(box).toEqual({ x: 0, y: 0, width: 1080, height: 1080 });
  });

  it("scales the canvas to the target aspect ratio", () => {
    const layers = [layer({ id: "bg", type: "background", position: { x: 0, y: 0 }, size: { width: 1, height: 1 } })];
    const layout = service.computeLayout("9:16", layers);
    expect(layout.get("bg")).toEqual({ x: 0, y: 0, width: 1080, height: 1920 });
  });

  it("rejects out-of-bounds positions", () => {
    const layers = [layer({ position: { x: 1.5, y: 0 } })];
    expect(() => service.computeLayout("4:5", layers)).toThrow(/position/);
  });

  it("rejects oversized content", () => {
    const layers = [layer({ content: "x".repeat(501) })];
    expect(() => service.computeLayout("4:5", layers)).toThrow(/500 characters/);
  });
});
