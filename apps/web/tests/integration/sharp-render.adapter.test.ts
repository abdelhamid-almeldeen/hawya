import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { PLATFORM_DIMENSIONS } from "@hawya/shared";
import { CompositionService } from "../../src/server/application/composition.service";
import type { CompositionDocument } from "../../src/server/domain/composition";
import { SharpRenderAdapter } from "../../src/server/infrastructure/rendering/sharp-render.adapter";

const WS = "11111111-1111-4111-8111-111111111111";
const PROJ = "22222222-2222-4222-8222-222222222222";
const BG_ID = "33333333-3333-4333-8333-333333333333";
const LOGO_ID = "44444444-4444-4444-8444-444444444444";

async function makeFixturePng(color: { r: number; g: number; b: number }, size = 64) {
  return new Uint8Array(
    await sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: { ...color, alpha: 1 },
      },
    })
      .png()
      .toBuffer(),
  );
}

describe("SharpRenderAdapter", () => {
  const composition = new CompositionService();
  const renderer = new SharpRenderAdapter();

  it("renders exact platform pixel dimensions across png, jpeg, and webp deterministically", async () => {
    const bgBytes = await makeFixturePng({ r: 240, g: 230, b: 210 }, 128);
    const logoBytes = await makeFixturePng({ r: 20, g: 20, b: 20 }, 64);

    const doc: CompositionDocument = {
      id: "55555555-5555-4555-8555-555555555555",
      workspaceId: WS,
      projectId: PROJ,
      backgroundAssetId: BG_ID,
      aspectRatio: "4:5",
      width: 1080,
      height: 1350,
      version: 1,
      layers: [
        {
          id: "66666666-6666-4666-8666-666666666661",
          type: "background",
          content: "",
          assetId: BG_ID,
          position: { x: 0, y: 0 },
          size: { width: 1, height: 1 },
          zIndex: 0,
          style: null,
        },
        {
          id: "66666666-6666-4666-8666-666666666662",
          type: "logo",
          content: "",
          assetId: LOGO_ID,
          position: { x: 0.05, y: 0.05 },
          size: { width: 0.15, height: 0.12 },
          zIndex: 1,
          style: null,
        },
        {
          id: "66666666-6666-4666-8666-666666666663",
          type: "text",
          content: "Freshly Roasted & Delivered",
          assetId: null,
          position: { x: 0.06, y: 0.1 },
          size: { width: 0.88, height: 0.12 },
          zIndex: 2,
          style: { color: "#111827", fontSize: "48" },
        },
        {
          id: "66666666-6666-4666-8666-666666666664",
          type: "call_to_action",
          content: "Order Today",
          assetId: null,
          position: { x: 0.06, y: 0.82 },
          size: { width: 0.35, height: 0.08 },
          zIndex: 3,
          style: { backgroundColor: "#D97706", color: "#FFFFFF" },
        },
      ],
    };

    const boxes = composition.computeLayout(doc.aspectRatio, doc.layers);
    const assets = new Map([
      [BG_ID, { bytes: bgBytes, contentType: "image/png" }],
      [LOGO_ID, { bytes: logoBytes, contentType: "image/png" }],
    ]);

    const targets: Array<{
      platform: keyof typeof PLATFORM_DIMENSIONS;
      format: "png" | "jpeg" | "webp";
    }> = [
      { platform: "instagram_post", format: "png" },
      { platform: "instagram_story", format: "jpeg" },
      { platform: "x_post", format: "webp" },
    ];

    for (const target of targets) {
      const dims = PLATFORM_DIMENSIONS[target.platform];
      const out1 = await renderer.render({
        document: doc,
        boxes,
        targetWidth: dims.width,
        targetHeight: dims.height,
        format: target.format,
        assets,
      });
      const out2 = await renderer.render({
        document: doc,
        boxes,
        targetWidth: dims.width,
        targetHeight: dims.height,
        format: target.format,
        assets,
      });

      const meta = await sharp(out1.bytes).metadata();
      expect(meta.width).toBe(dims.width);
      expect(meta.height).toBe(dims.height);
      expect(meta.format).toBe(target.format);
      expect(out1.contentType).toBe(`image/${target.format}`);
      expect(Buffer.compare(Buffer.from(out1.bytes), Buffer.from(out2.bytes))).toBe(0);
    }
  });
});
