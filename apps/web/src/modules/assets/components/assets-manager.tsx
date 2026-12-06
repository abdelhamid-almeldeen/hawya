"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { AssetKindSchema, type AssetKind } from "@hawya/shared";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { BrandKit } from "@/modules/brands/schemas";
import { fetchWorkspaceAssets } from "../client";
import type { AssetWithSignedUrl } from "../services";

const PresignUploadResponseSchema = z.object({
  assetId: z.uuid().optional(),
  storagePath: z.string().optional(),
  uploadUrl: z.string().optional(),
  error: z.object({ message: z.string().optional() }).optional(),
});

const ApiErrorResponseSchema = z.object({
  error: z.object({ message: z.string().optional() }).optional(),
});

export function AssetsManager({
  initialAssets,
  brandKits,
  canEdit,
}: {
  initialAssets: AssetWithSignedUrl[];
  brandKits: BrandKit[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [assets, setAssets] = useState<AssetWithSignedUrl[]>(initialAssets);
  const [filterKind, setFilterKind] = useState<AssetKind | "all">("all");
  const [kind, setKind] = useState<AssetKind>("logo");
  const [brandKitId, setBrandKitId] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const visibleAssets =
    filterKind === "all" ? assets : assets.filter((asset) => asset.kind === filterKind);

  async function refreshAssets() {
    const nextAssets = await fetchWorkspaceAssets();
    if (nextAssets) {
      setAssets(nextAssets);
    }
    router.refresh();
  }

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) {
      setError("Select a file to upload.");
      return;
    }

    setUploading(true);
    setError(null);
    setSuccess(null);

    try {
      const contentType = file.type || "application/octet-stream";
      const presignRes = await fetch("/api/assets/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          contentType,
          byteSize: file.size,
          kind,
          brandKitId: brandKitId || null,
        }),
      });

      const presignData = PresignUploadResponseSchema.parse(await presignRes.json());

      if (
        !presignRes.ok ||
        !presignData.uploadUrl ||
        !presignData.assetId ||
        !presignData.storagePath
      ) {
        throw new Error(presignData.error?.message ?? "Failed to request upload URL.");
      }

      const uploadRes = await fetch(presignData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: file,
      });

      if (!uploadRes.ok) {
        throw new Error("Direct upload to private storage failed.");
      }

      const finalizeRes = await fetch("/api/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: presignData.assetId,
          storagePath: presignData.storagePath,
          fileName: file.name,
          contentType,
          byteSize: file.size,
          kind,
          brandKitId: brandKitId || null,
        }),
      });

      const finalizeData = ApiErrorResponseSchema.parse(await finalizeRes.json());
      if (!finalizeRes.ok) {
        throw new Error(finalizeData.error?.message ?? "Failed to finalize asset metadata.");
      }

      setFile(null);
      setSuccess(`Uploaded "${file.name}".`);
      await refreshAssets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/assets/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const raw = await res.json().catch(() => null);
        const parsed = ApiErrorResponseSchema.safeParse(raw);
        setError(
          (parsed.success ? parsed.data.error?.message : undefined) ?? "Failed to delete asset.",
        );
        return;
      }
      setSuccess("Asset deleted.");
      await refreshAssets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete asset.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-8">
      {canEdit ? (
        <Card>
          <CardHeader>
            <CardTitle>Upload brand asset</CardTitle>
            <CardDescription>
              Files are uploaded directly to private workspace storage via short-lived signed URLs
              (PNG, JPEG, WebP, SVG, or WOFF2 up to 25 MB).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="asset-kind" className="text-sm font-medium text-neutral-700">
                  Asset kind
                </label>
                <select
                  id="asset-kind"
                  value={kind}
                  onChange={(e) => {
                    const parsed = AssetKindSchema.safeParse(e.target.value);
                    if (parsed.success) setKind(parsed.data);
                  }}
                  className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                >
                  {AssetKindSchema.options
                    .filter((item) => item !== "generated_image")
                    .map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="asset-kit" className="text-sm font-medium text-neutral-700">
                  Brand kit (optional)
                </label>
                <select
                  id="asset-kit"
                  value={brandKitId}
                  onChange={(e) => setBrandKitId(e.target.value)}
                  className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                >
                  <option value="">Workspace-wide</option>
                  {brandKits.map((kit) => (
                    <option key={kit.id} value={kit.id}>
                      {kit.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="asset-file" className="text-sm font-medium text-neutral-700">
                  File
                </label>
                <input
                  id="asset-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml,font/woff2"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="h-10 rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm"
                />
              </div>

              {error ? (
                <p role="alert" className="text-sm text-red-600 sm:col-span-3">
                  {error}
                </p>
              ) : null}
              {success ? <p className="text-sm text-green-700 sm:col-span-3">{success}</p> : null}

              <div className="sm:col-span-3">
                <Button type="submit" disabled={uploading}>
                  {uploading ? "Uploading…" : "Upload asset"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <p className="rounded-md border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-600">
          You have viewer access in this workspace. Assets are read-only.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={filterKind === "all" ? "primary" : "outline"}
          onClick={() => setFilterKind("all")}
        >
          All ({assets.length})
        </Button>
        {AssetKindSchema.options.map((item) => (
          <Button
            key={item}
            size="sm"
            variant={filterKind === item ? "primary" : "outline"}
            onClick={() => setFilterKind(item)}
          >
            {item} ({assets.filter((a) => a.kind === item).length})
          </Button>
        ))}
      </div>

      {visibleAssets.length === 0 ? (
        <EmptyState
          title="No assets match this filter"
          description="Upload a logo, product photo, reference image, or custom WOFF2 font to get started."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleAssets.map((asset) => {
            const isImage = asset.contentType.startsWith("image/");
            return (
              <Card key={asset.id} className="overflow-hidden">
                <div className="flex h-40 items-center justify-center bg-neutral-100">
                  {isImage ? (
                    <img
                      src={asset.signedUrl}
                      alt={asset.fileName}
                      className="h-full w-full object-contain p-2"
                    />
                  ) : (
                    <span className="text-xs font-medium text-neutral-500">
                      {asset.contentType}
                    </span>
                  )}
                </div>
                <CardHeader className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="truncate text-sm">{asset.fileName}</CardTitle>
                    <Badge variant="muted">{asset.kind}</Badge>
                  </div>
                  <CardDescription>{Math.ceil(asset.byteSize / 1024)} KB</CardDescription>
                </CardHeader>
                {canEdit ? (
                  <CardContent className="pt-0">
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={deletingId === asset.id}
                      onClick={() => handleDelete(asset.id)}
                    >
                      {deletingId === asset.id ? "Deleting…" : "Delete"}
                    </Button>
                  </CardContent>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
