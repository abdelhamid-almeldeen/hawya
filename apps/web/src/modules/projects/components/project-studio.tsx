"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ASPECT_RATIO_DIMENSIONS,
  AspectRatioSchema,
  PLATFORM_DIMENSIONS,
  PlatformSchema,
  type AspectRatio,
  type CompositionLayerType,
  type Platform,
  type ProjectStatus,
} from "@hawya/shared";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import { CompositionService } from "../../../server/application/composition.service";
import { AMBIGUOUS_STATUSES, canRetry } from "../../../server/domain/provider/status";
import type { MaskedProviderConnection } from "../../ai-providers/schemas";
import type { AssetWithSignedUrl } from "../../assets/services";
import type { BrandKit } from "../../brands/schemas";
import { restoreDesignVersionAction, saveDesignVersionAction } from "../../composition/actions";
import type { CompositionLayer, DesignVersion } from "../../composition/schemas";
import type { GenerationRecord } from "../../generations/schemas";
import { updateProjectStatusAction } from "../actions";
import type { Project } from "../schemas";

const compositionService = new CompositionService();

const STATUS_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  draft: ["in_progress"],
  in_progress: ["ready", "archived"],
  ready: ["in_progress", "archived"],
  archived: [],
};

export function ProjectStudio({
  project: initialProject,
  brandKit,
  initialPrompt,
  initialAspectRatio,
  connections,
  initialGenerations,
  assets,
  initialVersions,
  canEdit,
}: {
  project: Project;
  brandKit: BrandKit | null;
  initialPrompt: string;
  initialAspectRatio: AspectRatio;
  connections: MaskedProviderConnection[];
  initialGenerations: GenerationRecord[];
  assets: AssetWithSignedUrl[];
  initialVersions: DesignVersion[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [project, setProject] = useState<Project>(initialProject);
  const [generations, setGenerations] = useState<GenerationRecord[]>(initialGenerations);
  const [versions, setVersions] = useState<DesignVersion[]>(initialVersions);

  // Generation state
  const imageConnections = connections.filter(
    (c) => c.isActive && c.capabilities.includes("image_generation"),
  );
  const [selectedConnectionId, setSelectedConnectionId] = useState(imageConnections[0]?.id ?? "");
  const [prompt, setPrompt] = useState(initialPrompt);
  const [generating, setGenerating] = useState(false);
  const [genMessage, setGenMessage] = useState<string | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  // Composition state
  const latestVersion = initialVersions[0] ?? null;
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(
    latestVersion?.composition.aspectRatio ?? initialAspectRatio,
  );
  const [backgroundAssetId, setBackgroundAssetId] = useState<string | null>(
    latestVersion?.backgroundAssetId ?? null,
  );
  const [layers, setLayers] = useState<CompositionLayer[]>(
    latestVersion?.composition.layers ?? [
      {
        id: crypto.randomUUID(),
        type: "text",
        content: project.name,
        assetId: null,
        position: { x: 0.06, y: 0.08 },
        size: { width: 0.88, height: 0.12 },
        zIndex: 2,
        style: { color: brandKit?.primaryColor ?? "#111827", fontSize: "48" },
      },
      {
        id: crypto.randomUUID(),
        type: "call_to_action",
        content: "Learn More",
        assetId: null,
        position: { x: 0.06, y: 0.82 },
        size: { width: 0.36, height: 0.08 },
        zIndex: 3,
        style: {
          backgroundColor: brandKit?.accentColor ?? "#111827",
          color: "#FFFFFF",
        },
      },
    ],
  );
  const [savingVersion, setSavingVersion] = useState(false);
  const [compMessage, setCompMessage] = useState<string | null>(null);
  const [compError, setCompError] = useState<string | null>(null);

  // Export state
  const [exportVersionId, setExportVersionId] = useState<string>(latestVersion?.id ?? "");
  const [exportPlatform, setExportPlatform] = useState<Platform>("instagram_post");
  const [exportFormat, setExportFormat] = useState<"png" | "jpeg" | "webp">("png");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Status transition state
  const [statusError, setStatusError] = useState<string | null>(null);

  const canvasDims = ASPECT_RATIO_DIMENSIONS[aspectRatio];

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

  const layoutBoxes = useMemo(() => {
    try {
      return {
        boxes: compositionService.computeLayout(aspectRatio, allRenderLayers),
        error: null,
      };
    } catch (err) {
      return {
        boxes: new Map<string, { x: number; y: number; width: number; height: number }>(),
        error: err instanceof Error ? err.message : "Invalid layers",
      };
    }
  }, [allRenderLayers, aspectRatio]);

  async function refreshGenerations() {
    const res = await fetch(`/api/generations?projectId=${project.id}`);
    if (res.ok) {
      const data = (await res.json()) as { generations: GenerationRecord[] };
      setGenerations(data.generations);
    }
    router.refresh();
  }

  async function handleGenerate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedConnectionId) {
      setGenError("Select an active AI provider connection with image_generation capability.");
      return;
    }

    setGenerating(true);
    setGenError(null);
    setGenMessage(null);

    try {
      const res = await fetch("/api/generations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          providerConnectionId: selectedConnectionId,
          capability: "image_generation",
          prompt,
          idempotencyKey: `${project.id}:${crypto.randomUUID()}`,
          parameters: { aspectRatio },
        }),
      });
      const data = (await res.json()) as {
        generation?: GenerationRecord;
        error?: { message?: string };
      };
      if (!res.ok || !data.generation) {
        throw new Error(data.error?.message ?? "Generation request failed.");
      }

      if (data.generation.status === "succeeded" && data.generation.outputAssetIds[0]) {
        setBackgroundAssetId(data.generation.outputAssetIds[0]);
      }
      setGenMessage(`Generation status: ${data.generation.status}`);
      await refreshGenerations();
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleReconcile(id: string) {
    setGenError(null);
    setGenMessage(null);
    const res = await fetch(`/api/generations/${id}/reconcile`, { method: "POST" });
    const data = (await res.json()) as {
      generation?: GenerationRecord;
      error?: { message?: string };
    };
    if (!res.ok) {
      setGenError(data.error?.message ?? "Reconciliation failed.");
      return;
    }
    setGenMessage(
      `Reconciliation surfaced status "${data.generation?.status}" (providerRequestId: ${data.generation?.providerRequestId ?? "none"}).`,
    );
    await refreshGenerations();
  }

  async function handleRetry(id: string) {
    setGenError(null);
    setGenMessage(null);
    const res = await fetch(`/api/generations/${id}/retry`, { method: "POST" });
    const data = (await res.json()) as {
      generation?: GenerationRecord;
      error?: { message?: string };
    };
    if (!res.ok) {
      setGenError(data.error?.message ?? "Retry failed.");
      return;
    }
    setGenMessage(`Retried generation status: ${data.generation?.status}`);
    await refreshGenerations();
  }

  async function handleStatusTransition(nextStatus: ProjectStatus) {
    setStatusError(null);
    const fd = new FormData();
    fd.set("id", project.id);
    fd.set("status", nextStatus);
    const res = await updateProjectStatusAction(fd);
    if (res.error) {
      setStatusError(res.error);
      return;
    }
    setProject((prev) => ({ ...prev, status: nextStatus }));
    router.refresh();
  }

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
        style: { color: brandKit?.primaryColor ?? "#111827", fontSize: "40" },
      },
      logo: {
        content: "",
        assetId: assets.find((a) => a.kind === "logo")?.id ?? null,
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
        style: { color: "#4B5563", fontSize: "18" },
      },
    };
    const preset = defaults[type];
    setLayers((prev) => [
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
    setLayers((prev) => prev.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)));
  }

  async function handleSaveVersion() {
    setSavingVersion(true);
    setCompError(null);
    setCompMessage(null);
    const res = await saveDesignVersionAction({
      projectId: project.id,
      backgroundAssetId,
      aspectRatio,
      layers,
    });
    setSavingVersion(false);
    if (!res.ok) {
      setCompError(res.error);
      return;
    }
    setVersions((prev) => [res.version, ...prev]);
    setExportVersionId(res.version.id);
    setCompMessage(`Saved design version v${res.version.version}.`);
    router.refresh();
  }

  async function handleRestoreVersion(versionId: string) {
    setCompError(null);
    setCompMessage(null);
    const res = await restoreDesignVersionAction(versionId);
    if (!res.ok) {
      setCompError(res.error);
      return;
    }
    setVersions((prev) => [res.version, ...prev]);
    setAspectRatio(res.version.composition.aspectRatio);
    setBackgroundAssetId(res.version.backgroundAssetId);
    setLayers(res.version.composition.layers);
    setExportVersionId(res.version.id);
    setCompMessage(`Restored into new version v${res.version.version}.`);
    router.refresh();
  }

  async function handleExport() {
    if (!exportVersionId) {
      setExportError("Save a design version first before exporting.");
      return;
    }
    setExporting(true);
    setExportError(null);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          designVersionId: exportVersionId,
          platform: exportPlatform,
          format: exportFormat,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: { message?: string } };
        throw new Error(data.error?.message ?? "Export failed.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${exportPlatform}.${exportFormat}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  }

  const imageAssets = assets.filter((a) => a.contentType.startsWith("image/"));
  const bgAssetUrl = imageAssets.find((a) => a.id === backgroundAssetId)?.signedUrl ?? null;
  const nextStatuses = STATUS_TRANSITIONS[project.status] ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-neutral-900">{project.name}</h1>
            <Badge variant="default">{project.status}</Badge>
          </div>
          {brandKit ? (
            <p className="mt-1 text-sm text-neutral-600">Brand kit: {brandKit.name}</p>
          ) : null}
        </div>
        {canEdit && nextStatuses.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {nextStatuses.map((status) => (
              <Button
                key={status}
                size="sm"
                variant={status === "archived" ? "outline" : "secondary"}
                onClick={() => handleStatusTransition(status)}
              >
                Mark {status}
              </Button>
            ))}
          </div>
        ) : null}
      </div>
      {statusError ? (
        <p role="alert" className="text-sm text-red-600">
          {statusError}
        </p>
      ) : null}

      {/* 1. Static Image Generation */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Static image generation</CardTitle>
            <CardDescription>
              Generate on-brand background visuals and reconcile or retry safely.
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={refreshGenerations}>
            Refresh
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          {canEdit ? (
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="gen-conn" className="text-sm font-medium text-neutral-700">
                    Provider connection
                  </label>
                  <select
                    id="gen-conn"
                    value={selectedConnectionId}
                    onChange={(e) => setSelectedConnectionId(e.target.value)}
                    className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                  >
                    {imageConnections.length === 0 ? (
                      <option value="">No active image provider connection</option>
                    ) : null}
                    {imageConnections.map((conn) => (
                      <option key={conn.id} value={conn.id}>
                        {conn.label} ({conn.provider})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="gen-prompt" className="text-sm font-medium text-neutral-700">
                  Prompt
                </label>
                <textarea
                  id="gen-prompt"
                  rows={3}
                  required
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              {genError ? (
                <p role="alert" className="text-sm text-red-600">
                  {genError}
                </p>
              ) : null}
              {genMessage ? <p className="text-sm text-green-700">{genMessage}</p> : null}

              <Button type="submit" disabled={generating || !selectedConnectionId}>
                {generating ? "Generating…" : "Generate background"}
              </Button>
            </form>
          ) : null}

          {generations.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-neutral-900">Generation history</h3>
              <div className="space-y-2">
                {generations.map((gen) => (
                  <div
                    key={gen.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-neutral-200 p-3 text-sm"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            gen.status === "succeeded"
                              ? "success"
                              : gen.status === "failed"
                                ? "error"
                                : "warning"
                          }
                        >
                          {gen.status}
                        </Badge>
                        {gen.providerRequestId ? (
                          <span className="text-xs text-neutral-500">
                            ref: {gen.providerRequestId}
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-neutral-600">{gen.prompt}</p>
                      {gen.error ? (
                        <p className="text-xs text-red-600">
                          {gen.error.category}: {gen.error.message}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                      {gen.status === "succeeded" && gen.outputAssetIds[0] ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setBackgroundAssetId(gen.outputAssetIds[0] ?? null)}
                        >
                          Use as background
                        </Button>
                      ) : null}
                      {AMBIGUOUS_STATUSES.includes(gen.status) && canEdit ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleReconcile(gen.id)}
                        >
                          Reconcile
                        </Button>
                      ) : null}
                      {canRetry(gen.status) && canEdit ? (
                        <Button size="sm" variant="outline" onClick={() => handleRetry(gen.id)}>
                          Retry
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* 2. Deterministic Composition Studio */}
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
                    return (
                      <div
                        key={layer.id}
                        className="absolute flex items-center justify-center rounded-md px-2 text-center text-xs font-semibold"
                        style={{
                          ...stylePct,
                          backgroundColor: layer.style?.backgroundColor ?? "#111827",
                          color: layer.style?.color ?? "#FFFFFF",
                        }}
                      >
                        {layer.content}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={layer.id}
                      className="absolute flex items-center overflow-hidden font-semibold"
                      style={{
                        ...stylePct,
                        color: layer.style?.color ?? "#111827",
                        fontSize: layer.type === "disclaimer" ? "11px" : "16px",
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
              Adjust aspect ratio, background asset, and editable overlay layers without
              regenerating the background.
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
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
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
                  onChange={(e) => setBackgroundAssetId(e.target.value || null)}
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

            <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
              {layers.map((layer) => (
                <div key={layer.id} className="space-y-2 rounded-md border border-neutral-200 p-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="muted">{layer.type}</Badge>
                    {canEdit ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setLayers((prev) => prev.filter((item) => item.id !== layer.id))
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

            {compError ? (
              <p role="alert" className="text-sm text-red-600">
                {compError}
              </p>
            ) : null}
            {compMessage ? <p className="text-sm text-green-700">{compMessage}</p> : null}

            {canEdit ? (
              <Button
                onClick={handleSaveVersion}
                disabled={savingVersion || Boolean(layoutBoxes.error)}
              >
                {savingVersion ? "Saving version…" : "Save design version"}
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* 3. Version History & Platform Export */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Version history</CardTitle>
            <CardDescription>
              Immutable sequentially numbered snapshots. Load or restore any earlier version.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {versions.length === 0 ? (
              <p className="text-sm text-neutral-500">
                No saved versions yet. Save your current composition to create v1.
              </p>
            ) : (
              <div className="space-y-2">
                {versions.map((ver) => (
                  <div
                    key={ver.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-neutral-200 p-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-neutral-900">
                        v{ver.version} · {ver.composition.aspectRatio}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {ver.composition.layers.length} layers
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setAspectRatio(ver.composition.aspectRatio);
                          setBackgroundAssetId(ver.backgroundAssetId);
                          setLayers(ver.composition.layers);
                          setExportVersionId(ver.id);
                        }}
                      >
                        Load
                      </Button>
                      {canEdit ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleRestoreVersion(ver.id)}
                        >
                          Restore
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Platform export</CardTitle>
            <CardDescription>
              Render any saved design version deterministically at exact platform pixel dimensions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="exp-ver" className="text-sm font-medium text-neutral-700">
                Design version
              </label>
              <select
                id="exp-ver"
                value={exportVersionId}
                onChange={(e) => setExportVersionId(e.target.value)}
                className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
              >
                {versions.length === 0 ? <option value="">Save a version first</option> : null}
                {versions.map((ver) => (
                  <option key={ver.id} value={ver.id}>
                    v{ver.version} ({ver.composition.aspectRatio})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="exp-platform" className="text-sm font-medium text-neutral-700">
                  Target platform
                </label>
                <select
                  id="exp-platform"
                  value={exportPlatform}
                  onChange={(e) => setExportPlatform(e.target.value as Platform)}
                  className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                >
                  {PlatformSchema.options.map((p) => {
                    const d = PLATFORM_DIMENSIONS[p];
                    return (
                      <option key={p} value={p}>
                        {d.label} ({d.width}×{d.height})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="exp-format" className="text-sm font-medium text-neutral-700">
                  Format
                </label>
                <select
                  id="exp-format"
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as "png" | "jpeg" | "webp")}
                  className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                >
                  <option value="png">PNG</option>
                  <option value="jpeg">JPEG</option>
                  <option value="webp">WebP</option>
                </select>
              </div>
            </div>

            {exportError ? (
              <p role="alert" className="text-sm text-red-600">
                {exportError}
              </p>
            ) : null}

            <Button onClick={handleExport} disabled={exporting || !exportVersionId}>
              {exporting ? "Rendering export…" : "Export graphic"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
