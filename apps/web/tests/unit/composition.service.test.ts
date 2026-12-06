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
    const layers = [
      layer({
        id: "bg",
        type: "background",
        position: { x: 0, y: 0 },
        size: { width: 1, height: 1 },
      }),
    ];
    const layout = service.computeLayout("1:1", layers);
    const box = layout.get("bg");
    expect(box).toEqual({ x: 0, y: 0, width: 1080, height: 1080 });
  });

  it("scales the canvas to the target aspect ratio", () => {
    const layers = [
      layer({
        id: "bg",
        type: "background",
        position: { x: 0, y: 0 },
        size: { width: 1, height: 1 },
      }),
    ];
    const layout = service.computeLayout("9:16", layers);
    expect(layout.get("bg")).toEqual({ x: 0, y: 0, width: 1080, height: 1920 });
  });

  it("preserves full-canvas bounds for background even when given non-full layer coordinates", () => {
    const layers = [
      layer({
        id: "bg",
        type: "background",
        position: { x: 0.25, y: 0.25 },
        size: { width: 0.5, height: 0.5 },
        zIndex: 0,
      }),
      layer({
        id: "cta",
        type: "call_to_action",
        position: { x: 0.1, y: 0.8 },
        size: { width: 0.4, height: 0.1 },
        zIndex: 2,
      }),
    ];
    const layout = service.computeLayout("4:5", layers);
    expect(layout.get("bg")).toEqual({ x: 0, y: 0, width: 1080, height: 1350 });
    expect(layout.get("cta")).toEqual({
      x: 108,
      y: 1080,
      width: 432,
      height: 135,
    });
  });

  it("computes exact pixel boxes for text layers from validated position and size", () => {
    const layers = [
      layer({
        id: "headline",
        type: "text",
        position: { x: 0.1, y: 0.25 },
        size: { width: 0.8, height: 0.15 },
        zIndex: 1,
      }),
    ];
    const layout = service.computeLayout("4:5", layers);
    expect(layout.get("headline")).toEqual({
      x: 108,
      y: 337.5,
      width: 864,
      height: 202.5,
    });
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
