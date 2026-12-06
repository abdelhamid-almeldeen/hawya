import sharp, { type OverlayOptions } from "sharp";
import type {
  FontFaceAsset,
  RenderInput,
  RenderOutput,
  RenderPort,
} from "@/server/application/ports";
import type { CompositionLayer } from "@/server/domain/composition";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function safeColor(input: string | undefined, fallback: string): string {
  if (!input) return fallback;
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(input) ? input : fallback;
}

function buildFontFaceDefs(fontAssets: FontFaceAsset[] | undefined): string {
  if (!fontAssets || fontAssets.length === 0) return "";
  const rules = fontAssets
    .map((font) => {
      const b64 = Buffer.from(font.bytes).toString("base64");
      const family = escapeXml(font.family);
      return `@font-face { font-family: '${family}'; src: url('data:${font.contentType};base64,${b64}') format('woff2'); }`;
    })
    .join(" ");
  return `<defs><style>${rules}</style></defs>`;
}

function buildTextOverlaySvg(params: {
  layer: CompositionLayer;
  width: number;
  height: number;
  defaultFont: string;
  fontAssets?: FontFaceAsset[];
}): Buffer {
  const { layer, width, height, defaultFont, fontAssets } = params;
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const text = escapeXml(layer.content);
  const fontFamily = escapeXml(layer.style?.fontFamily || defaultFont);
  const defs = buildFontFaceDefs(fontAssets);

  if (layer.type === "call_to_action") {
    const bg = safeColor(layer.style?.backgroundColor, "#111827");
    const fg = safeColor(layer.style?.color, "#FFFFFF");
    const fontSize = Math.max(14, Math.min(Math.round(h * 0.42), 48));
    const radius = Math.round(Math.min(w, h) * 0.22);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      ${defs}
      <rect x="0" y="0" width="${w}" height="${h}" rx="${radius}" ry="${radius}" fill="${bg}" />
      <text x="${Math.round(w / 2)}" y="${Math.round(h / 2)}" fill="${fg}" font-family="'${fontFamily}', sans-serif" font-size="${fontSize}" font-weight="600" text-anchor="middle" dominant-baseline="central">${text}</text>
    </svg>`;
    return Buffer.from(svg, "utf8");
  }

  const fg = safeColor(layer.style?.color, "#111827");
  const requestedSize = Number(layer.style?.fontSize);
  const defaultSize = layer.type === "disclaimer" ? Math.round(h * 0.45) : Math.round(h * 0.52);
  const fontSize = Math.max(
    12,
    Math.min(Number.isFinite(requestedSize) && requestedSize > 0 ? requestedSize : defaultSize, h),
  );
  const weight = layer.type === "disclaimer" ? "400" : "700";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    ${defs}
    <text x="0" y="${Math.round(h * 0.55)}" fill="${fg}" font-family="'${fontFamily}', sans-serif" font-size="${fontSize}" font-weight="${weight}" dominant-baseline="central">${text}</text>
  </svg>`;
  return Buffer.from(svg, "utf8");
}

/**
 * Deterministic server-side image renderer built on Sharp + SVG overlays.
 *
 * Produces exact pixel dimensions matching target platform specifications with
 * byte-for-byte reproducible output for identical inputs.
 */
export class SharpRenderAdapter implements RenderPort {
  async render(input: RenderInput): Promise<RenderOutput> {
    const scaleX = input.targetWidth / Math.max(1, input.document.width);
    const scaleY = input.targetHeight / Math.max(1, input.document.height);

    const base = sharp({
      create: {
        width: input.targetWidth,
        height: input.targetHeight,
        channels: 4,
        background: safeColor(input.backgroundColor, "#FFFFFF"),
      },
    });

    const ordered = [...input.document.layers].sort(
      (a, b) => a.zIndex - b.zIndex || a.id.localeCompare(b.id),
    );

    const composites: OverlayOptions[] = [];

    // Draw background asset first if set on document even when no explicit background layer exists.
    const hasBgLayer = ordered.some((layer) => layer.type === "background");
    if (!hasBgLayer && input.document.backgroundAssetId) {
      const bgAsset = input.assets.get(input.document.backgroundAssetId);
      if (bgAsset) {
        const resizedBg = await sharp(bgAsset.bytes)
          .resize(input.targetWidth, input.targetHeight, { fit: "cover" })
          .png()
          .toBuffer();
        composites.push({ input: resizedBg, left: 0, top: 0 });
      }
    }

    for (const layer of ordered) {
      const box = input.boxes.get(layer.id);
      if (!box) continue;

      const left = Math.max(0, Math.round(box.x * scaleX));
      const top = Math.max(0, Math.round(box.y * scaleY));
      const width = Math.max(1, Math.min(input.targetWidth - left, Math.round(box.width * scaleX)));
      const height = Math.max(
        1,
        Math.min(input.targetHeight - top, Math.round(box.height * scaleY)),
      );

      if (layer.type === "background") {
        const assetId = layer.assetId ?? input.document.backgroundAssetId;
        const asset = assetId ? input.assets.get(assetId) : undefined;
        if (asset) {
          const resized = await sharp(asset.bytes)
            .resize(input.targetWidth, input.targetHeight, { fit: "cover" })
            .png()
            .toBuffer();
          composites.push({ input: resized, left: 0, top: 0 });
        }
        continue;
      }

      if (layer.type === "logo") {
        const asset = layer.assetId ? input.assets.get(layer.assetId) : undefined;
        if (asset) {
          const resizedLogo = await sharp(asset.bytes)
            .resize(width, height, {
              fit: "contain",
              background: { r: 0, g: 0, b: 0, alpha: 0 },
            })
            .png()
            .toBuffer();
          composites.push({ input: resizedLogo, left, top });
        }
        continue;
      }

      if (layer.content.trim().length > 0) {
        const defaultFont =
          layer.type === "disclaimer"
            ? (input.bodyFont ?? "Inter")
            : (input.headingFont ?? "Plus Jakarta Sans");
        const svgBuffer = buildTextOverlaySvg({
          layer,
          width,
          height,
          defaultFont,
          fontAssets: input.fontAssets,
        });
        composites.push({ input: svgBuffer, left, top });
      }
    }

    const pipeline = composites.length > 0 ? base.composite(composites) : base;

    let bytes: Buffer;
    if (input.format === "jpeg") {
      bytes = await pipeline.jpeg({ quality: 92 }).toBuffer();
    } else if (input.format === "webp") {
      bytes = await pipeline.webp({ quality: 92 }).toBuffer();
    } else {
      bytes = await pipeline.png({ compressionLevel: 9 }).toBuffer();
    }

    return {
      bytes: new Uint8Array(bytes),
      contentType: `image/${input.format}`,
      width: input.targetWidth,
      height: input.targetHeight,
    };
  }
}
