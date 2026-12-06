"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AspectRatio, ProjectStatus } from "@hawya/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { MaskedProviderConnection } from "@/modules/ai-providers/schemas";
import { fetchWorkspaceAssets } from "@/modules/assets/client";
import type { AssetWithSignedUrl } from "@/modules/assets/services";
import type { BrandKit } from "@/modules/brands/schemas";
import { restoreDesignVersionAction, saveDesignVersionAction } from "@/modules/composition/actions";
import type { CompositionLayer, DesignVersion } from "@/modules/composition/schemas";
import type { GenerationRecord } from "@/modules/generations/schemas";
import { updateProjectStatusAction } from "../actions";
import { ALLOWED_PROJECT_STATUS_TRANSITIONS, type Project } from "../schemas";
import { CompositionStudioPanel } from "./composition-studio-panel";
import { GenerationPanel } from "./generation-panel";
import { VersionExportPanel } from "./version-export-panel";

export function ProjectStudio({
  project: initialProject,
  brandKit,
  initialPrompt,
  initialAspectRatio,
  connections,
  initialGenerations,
  assets: initialAssets,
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
  const [assets, setAssets] = useState<AssetWithSignedUrl[]>(initialAssets);
  const [versions, setVersions] = useState<DesignVersion[]>(initialVersions);
  const [statusError, setStatusError] = useState<string | null>(null);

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
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [restoringVersionId, setRestoringVersionId] = useState<string | null>(null);
  const [compMessage, setCompMessage] = useState<string | null>(null);
  const [compError, setCompError] = useState<string | null>(null);
  const [exportVersionId, setExportVersionId] = useState<string>(latestVersion?.id ?? "");

  async function refreshAssets() {
    const nextAssets = await fetchWorkspaceAssets();
    if (nextAssets) {
      setAssets(nextAssets);
    }
    router.refresh();
  }

  async function handleStatusTransition(nextStatus: ProjectStatus) {
    setUpdatingStatus(true);
    setStatusError(null);
    try {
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
    } finally {
      setUpdatingStatus(false);
    }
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
    setRestoringVersionId(versionId);
    setCompError(null);
    setCompMessage(null);
    try {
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
    } finally {
      setRestoringVersionId(null);
    }
  }

  const imageAssets = assets.filter((a) => a.contentType.startsWith("image/"));
  const nextStatuses = ALLOWED_PROJECT_STATUS_TRANSITIONS[project.status] ?? [];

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
                disabled={updatingStatus}
                onClick={() => handleStatusTransition(status)}
              >
                {updatingStatus ? "Updating…" : `Mark ${status}`}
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

      <GenerationPanel
        projectId={project.id}
        aspectRatio={aspectRatio}
        initialPrompt={initialPrompt}
        connections={connections}
        initialGenerations={initialGenerations}
        canEdit={canEdit}
        onUseBackground={(assetId) => setBackgroundAssetId(assetId || null)}
        onAssetsChanged={refreshAssets}
      />

      <CompositionStudioPanel
        brandKit={brandKit}
        imageAssets={imageAssets}
        aspectRatio={aspectRatio}
        backgroundAssetId={backgroundAssetId}
        layers={layers}
        canEdit={canEdit}
        savingVersion={savingVersion}
        error={compError}
        message={compMessage}
        onAspectRatioChange={setAspectRatio}
        onBackgroundChange={setBackgroundAssetId}
        onLayersChange={setLayers}
        onSaveVersion={handleSaveVersion}
      />

      <VersionExportPanel
        projectName={project.name}
        versions={versions}
        exportVersionId={exportVersionId}
        canEdit={canEdit}
        restoringVersionId={restoringVersionId}
        onSelectExportVersion={setExportVersionId}
        onLoadVersion={(ver) => {
          setAspectRatio(ver.composition.aspectRatio);
          setBackgroundAssetId(ver.backgroundAssetId);
          setLayers(ver.composition.layers);
          setExportVersionId(ver.id);
        }}
        onRestoreVersion={handleRestoreVersion}
      />
    </div>
  );
}
