"use client";

import { useMemo } from "react";
import {
  ASPECT_RATIO_DIMENSIONS,
  AspectRatioSchema,
  type AspectRatio,
  type CompositionLayerType,
} from "@hawya/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { AssetWithSignedUrl } from "@/modules/assets/services";
import type { BrandKit } from "@/modules/brands/schemas";
import { computeDeterministicLayout } from "@/modules/composition/layout";
import type { CompositionLayer } from "@/modules/composition/schemas";

const PREVIEW_MAX_WIDTH = 448;

export function CompositionStudioPanel({
  brandKit,
  imageAssets,
  aspectRatio,
  backgroundAssetId,
  layers,
  canEdit,
  savingVersion,
  error,
  message,
  onAspectRatioChange,
  onBackgroundChange,
  onLayersChange,
  onSaveVersion,
}: {
  brandKit: BrandKit | null;
  imageAssets: AssetWithSignedUrl[];
  aspectRatio: AspectRatio;
  backgroundAssetId: string | null;
  layers: CompositionLayer[];
  canEdit: boolean;
  savingVersion: boolean;
  error: string | null;
  message: string | null;
  onAspectRatioChange: (ratio: AspectRatio) => void;
  onBackgroundChange: (assetId: string | null) => void;
  onLayersChange: (updater: (prev: CompositionLayer[]) => CompositionLayer[]) => void;
  onSaveVersion: () => void;
}) {
  const canvasDims = ASPECT_RATIO_DIMENSIONS[aspectRatio];
  const previewScale = PREVIEW_MAX_WIDTH / canvasDims.width;

  const allRenderLayers = useMemo<CompositionLayer[]>(() => {
    const hasBg = layers.some((l) => l.type === "background");
    if (!backgroundAssetId || hasBg) return layers;
    return [
      {
        id: "00000000-0000-4000-8000-000000000099",
        type: "background",
        content: "",
        assetId: backgroundAssetId,
        position: { x: 0, y: 0 },
        size: { width: 1, height: 1 },
        zIndex: 0,
        style: null,
      },
      ...layers,
    ];
  }, [backgroundAssetId, layers]);

  const layoutBoxes = useMemo(
    () => computeDeterministicLayout(aspectRatio, allRenderLayers),
    [allRenderLayers, aspectRatio],
  );

  function addLayer(type: Exclude<CompositionLayerType, "background">) {
    const defaults: Record<
      Exclude<CompositionLayerType, "background">,
      Partial<CompositionLayer>
    > = {
      text: {
        content: "New headline",
        position: { x: 0.06, y: 0.12 },
        size: { width: 0.88, height: 0.1 },
        zIndex: 2,
        style: { color: brandKit?.primaryColor ?? "#111827", fontSize: "48" },
      },
      logo: {
        content: "",
        assetId: imageAssets.find((a) => a.kind === "logo")?.id ?? null,
        position: { x: 0.05, y: 0.05 },
        size: { width: 0.15, height: 0.12 },
        zIndex: 4,
        style: null,
      },
      call_to_action: {
        content: "Shop Now",
        position: { x: 0.06, y: 0.82 },
        size: { width: 0.36, height: 0.08 },
        zIndex: 3,
        style: {
          backgroundColor: brandKit?.accentColor ?? "#111827",
          color: "#FFFFFF",
        },
      },
      disclaimer: {
        content: "Terms apply.",
        position: { x: 0.06, y: 0.92 },
        size: { width: 0.88, height: 0.05 },
        zIndex: 5,
        style: { color: "#4B5563", fontSize: "20" },
      },
    };
    const preset = defaults[type];
    onLayersChange((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        type,
        content: preset.content ?? "",
        assetId: preset.assetId ?? null,
        position: preset.position ?? { x: 0.1, y: 0.1 },
        size: preset.size ?? { width: 0.4, height: 0.1 },
        zIndex: preset.zIndex ?? 2,
        style: preset.style ?? null,
      },
    ]);
  }

  function updateLayer(id: string, patch: Partial<CompositionLayer>) {
    onLayersChange((prev) =>
      prev.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)),
    );
  }

  function updateLayerStyle(
    id: string,
    currentStyle: Record<string, string> | null,
    key: string,
    value: string,
  ) {
    updateLayer(id, {
      style: {
        ...(currentStyle ?? {}),
        [key]: value,
      },
    });
  }

  const bgAssetUrl = imageAssets.find((a) => a.id === backgroundAssetId)?.signedUrl ?? null;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Deterministic composition preview</CardTitle>
          <CardDescription>
            Canvas {canvasDims.width}×{canvasDims.height} ({aspectRatio}). Every layer box is
            computed deterministically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            className="relative mx-auto w-full max-w-md overflow-hidden rounded-md border border-neutral-300"
            style={{
              aspectRatio: `${canvasDims.width} / ${canvasDims.height}`,
              backgroundColor: brandKit?.secondaryColor ?? "#F9FAFB",
            }}
          >
            {bgAssetUrl ? (
              <img
                src={bgAssetUrl}
                alt="Background"
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : null}

            {layers
              .slice()
              .sort((a, b) => a.zIndex - b.zIndex || a.id.localeCompare(b.id))
              .map((layer) => {
                const box = layoutBoxes.boxes.get(layer.id);
                if (!box) return null;
                const stylePct = {
                  left: `${(box.x / canvasDims.width) * 100}%`,
                  top: `${(box.y / canvasDims.height) * 100}%`,
                  width: `${(box.width / canvasDims.width) * 100}%`,
                  height: `${(box.height / canvasDims.height) * 100}%`,
                  zIndex: layer.zIndex,
                };

                if (layer.type === "logo") {
                  const logoUrl = imageAssets.find((a) => a.id === layer.assetId)?.signedUrl;
                  return (
                    <div key={layer.id} className="absolute" style={stylePct}>
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt="Logo layer"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center border border-dashed border-neutral-400 text-[10px] text-neutral-500">
                          Logo
                        </div>
                      )}
                    </div>
                  );
                }

                if (layer.type === "call_to_action") {
                  const ctaPx = Math.max(10, Math.round(box.height * 0.42 * previewScale));
                  return (
                    <div
                      key={layer.id}
                      className="absolute flex items-center justify-center rounded-md px-2 text-center font-semibold"
                      style={{
                        ...stylePct,
                        backgroundColor: layer.style?.backgroundColor ?? "#111827",
                        color: layer.style?.color ?? "#FFFFFF",
                        fontFamily:
                          layer.style?.fontFamily || brandKit?.headingFont || "sans-serif",
                        fontSize: `${ctaPx}px`,
                      }}
                    >
                      {layer.content}
                    </div>
                  );
                }

                const rawSize = Number(layer.style?.fontSize);
                const defaultPx =
                  layer.type === "disclaimer" ? box.height * 0.45 : box.height * 0.52;
                const exportFontPx =
                  Number.isFinite(rawSize) && rawSize > 0
                    ? Math.min(rawSize, box.height)
                    : defaultPx;
                const scaledFontPx = Math.max(9, Math.round(exportFontPx * previewScale));
                const defaultFamily =
                  layer.type === "disclaimer"
                    ? (brandKit?.bodyFont ?? "sans-serif")
                    : (brandKit?.headingFont ?? "sans-serif");

                return (
                  <div
                    key={layer.id}
                    className="absolute flex items-center overflow-hidden"
                    style={{
                      ...stylePct,
                      color: layer.style?.color ?? "#111827",
                      fontFamily: layer.style?.fontFamily || defaultFamily,
                      fontSize: `${scaledFontPx}px`,
                      fontWeight: layer.type === "disclaimer" ? 400 : 700,
                    }}
                  >
                    {layer.content}
                  </div>
                );
              })}
          </div>

          {layoutBoxes.error ? (
            <p role="alert" className="text-sm text-red-600">
              {layoutBoxes.error}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Layers & canvas controls</CardTitle>
          <CardDescription>
            Adjust aspect ratio, background asset, copy, colors, and layout without regenerating the
            background.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="comp-ratio" className="text-sm font-medium text-neutral-700">
                Aspect ratio
              </label>
              <select
                id="comp-ratio"
                value={aspectRatio}
                disabled={!canEdit}
                onChange={(e) => onAspectRatioChange(e.target.value as AspectRatio)}
                className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
              >
                {AspectRatioSchema.options.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="comp-bg" className="text-sm font-medium text-neutral-700">
                Background asset
              </label>
              <select
                id="comp-bg"
                value={backgroundAssetId ?? ""}
                disabled={!canEdit}
                onChange={(e) => onBackgroundChange(e.target.value || null)}
                className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
              >
                <option value="">Solid brand background</option>
                {imageAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fileName} ({a.kind})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {canEdit ? (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => addLayer("text")}>
                + Text
              </Button>
              <Button size="sm" variant="outline" onClick={() => addLayer("logo")}>
                + Logo
              </Button>
              <Button size="sm" variant="outline" onClick={() => addLayer("call_to_action")}>
                + CTA
              </Button>
              <Button size="sm" variant="outline" onClick={() => addLayer("disclaimer")}>
                + Disclaimer
              </Button>
            </div>
          ) : null}

          <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
            {layers.map((layer) => (
              <div key={layer.id} className="space-y-2 rounded-md border border-neutral-200 p-3">
                <div className="flex items-center justify-between">
                  <Badge variant="muted">{layer.type}</Badge>
                  {canEdit ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        onLayersChange((prev) => prev.filter((item) => item.id !== layer.id))
                      }
                    >
                      Remove
                    </Button>
                  ) : null}
                </div>

                {layer.type === "logo" ? (
                  <select
                    aria-label="Logo asset"
                    value={layer.assetId ?? ""}
                    disabled={!canEdit}
                    onChange={(e) => updateLayer(layer.id, { assetId: e.target.value || null })}
                    className="h-9 w-full rounded-md border border-neutral-300 bg-white px-2 text-sm"
                  >
                    <option value="">Select logo asset…</option>
                    {imageAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.fileName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    aria-label={`${layer.type} content`}
                    value={layer.content}
                    disabled={!canEdit}
                    onChange={(e) => updateLayer(layer.id, { content: e.target.value })}
                  />
                )}

                {layer.type !== "logo" && layer.type !== "background" ? (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="flex flex-col gap-1">
                      <span>Text color</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          aria-label={`${layer.type} text color`}
                          disabled={!canEdit}
                          value={
                            /^#[0-9a-fA-F]{6}$/.test(layer.style?.color ?? "")
                              ? layer.style?.color
                              : "#111827"
                          }
                          onChange={(e) =>
                            updateLayerStyle(layer.id, layer.style, "color", e.target.value)
                          }
                          className="h-8 w-8 cursor-pointer rounded border border-neutral-300 bg-white p-0.5"
                        />
                        <Input
                          aria-label={`${layer.type} text hex`}
                          disabled={!canEdit}
                          value={layer.style?.color ?? "#111827"}
                          onChange={(e) =>
                            updateLayerStyle(layer.id, layer.style, "color", e.target.value)
                          }
                        />
                      </div>
                    </label>

                    {layer.type === "call_to_action" ? (
                      <label className="flex flex-col gap-1">
                        <span>CTA background</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            aria-label="CTA background color"
                            disabled={!canEdit}
                            value={
                              /^#[0-9a-fA-F]{6}$/.test(layer.style?.backgroundColor ?? "")
                                ? layer.style?.backgroundColor
                                : "#111827"
                            }
                            onChange={(e) =>
                              updateLayerStyle(
                                layer.id,
                                layer.style,
                                "backgroundColor",
                                e.target.value,
                              )
                            }
                            className="h-8 w-8 cursor-pointer rounded border border-neutral-300 bg-white p-0.5"
                          />
                          <Input
                            aria-label="CTA background hex"
                            disabled={!canEdit}
                            value={layer.style?.backgroundColor ?? "#111827"}
                            onChange={(e) =>
                              updateLayerStyle(
                                layer.id,
                                layer.style,
                                "backgroundColor",
                                e.target.value,
                              )
                            }
                          />
                        </div>
                      </label>
                    ) : (
                      <label className="flex flex-col gap-1">
                        <span>Font size (px)</span>
                        <Input
                          type="number"
                          min="12"
                          max="200"
                          aria-label={`${layer.type} font size`}
                          disabled={!canEdit}
                          value={layer.style?.fontSize ?? "48"}
                          onChange={(e) =>
                            updateLayerStyle(layer.id, layer.style, "fontSize", e.target.value)
                          }
                        />
                      </label>
                    )}
                  </div>
                ) : null}

                <div className="grid grid-cols-5 gap-2 text-xs">
                  <label className="flex flex-col gap-1">
                    <span>X</span>
                    <Input
                      type="number"
                      step="0.02"
                      min="0"
                      max="1"
                      disabled={!canEdit}
                      value={layer.position.x}
                      onChange={(e) =>
                        updateLayer(layer.id, {
                          position: { ...layer.position, x: Number(e.target.value) },
                        })
                      }
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>Y</span>
                    <Input
                      type="number"
                      step="0.02"
                      min="0"
                      max="1"
                      disabled={!canEdit}
                      value={layer.position.y}
                      onChange={(e) =>
                        updateLayer(layer.id, {
                          position: { ...layer.position, y: Number(e.target.value) },
                        })
                      }
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>W</span>
                    <Input
                      type="number"
                      step="0.02"
                      min="0.02"
                      max="1"
                      disabled={!canEdit}
                      value={layer.size.width}
                      onChange={(e) =>
                        updateLayer(layer.id, {
                          size: { ...layer.size, width: Number(e.target.value) },
                        })
                      }
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>H</span>
                    <Input
                      type="number"
                      step="0.02"
                      min="0.02"
                      max="1"
                      disabled={!canEdit}
                      value={layer.size.height}
                      onChange={(e) =>
                        updateLayer(layer.id, {
                          size: { ...layer.size, height: Number(e.target.value) },
                        })
                      }
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span>Z</span>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      disabled={!canEdit}
                      value={layer.zIndex}
                      onChange={(e) => updateLayer(layer.id, { zIndex: Number(e.target.value) })}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          {error ? (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          ) : null}
          {message ? <p className="text-sm text-green-700">{message}</p> : null}

          {canEdit ? (
            <Button onClick={onSaveVersion} disabled={savingVersion || Boolean(layoutBoxes.error)}>
              {savingVersion ? "Saving version…" : "Save design version"}
            </Button>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
