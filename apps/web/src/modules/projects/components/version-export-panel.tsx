"use client";

import { useState } from "react";
import { z } from "zod";
import { PLATFORM_DIMENSIONS, PlatformSchema, type Platform } from "@hawya/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DesignVersion } from "@/modules/composition/schemas";

const ExportErrorSchema = z.object({
  error: z.object({ message: z.string().optional() }).optional(),
});

const ExportFormatSchema = z.enum(["png", "jpeg", "webp"]);
type ExportFormat = z.infer<typeof ExportFormatSchema>;

export function VersionExportPanel({
  projectName,
  versions,
  exportVersionId,
  canEdit,
  restoringVersionId = null,
  onSelectExportVersion,
  onLoadVersion,
  onRestoreVersion,
}: {
  projectName: string;
  versions: DesignVersion[];
  exportVersionId: string;
  canEdit: boolean;
  restoringVersionId?: string | null;
  onSelectExportVersion: (versionId: string) => void;
  onLoadVersion: (version: DesignVersion) => void;
  onRestoreVersion: (versionId: string) => void;
}) {
  const [exportPlatform, setExportPlatform] = useState<Platform>("instagram_post");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("png");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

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
        const parsed = ExportErrorSchema.safeParse(await res.json());
        throw new Error(
          parsed.success ? (parsed.data.error?.message ?? "Export failed.") : "Export failed.",
        );
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${exportPlatform}.${exportFormat}`;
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

  return (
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
                    <Button size="sm" variant="outline" onClick={() => onLoadVersion(ver)}>
                      Load
                    </Button>
                    {canEdit ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={restoringVersionId !== null}
                        onClick={() => onRestoreVersion(ver.id)}
                      >
                        {restoringVersionId === ver.id ? "Restoring…" : "Restore"}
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
              onChange={(e) => onSelectExportVersion(e.target.value)}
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
                onChange={(e) => {
                  const parsed = PlatformSchema.safeParse(e.target.value);
                  if (parsed.success) setExportPlatform(parsed.data);
                }}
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
                onChange={(e) => {
                  const parsed = ExportFormatSchema.safeParse(e.target.value);
                  if (parsed.success) setExportFormat(parsed.data);
                }}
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
  );
}
