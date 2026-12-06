"use client";

import { useState } from "react";
import { z } from "zod";
import { AMBIGUOUS_GENERATION_STATUSES, type AspectRatio } from "@hawya/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MaskedProviderConnection } from "@/modules/ai-providers/schemas";
import { GenerationRecordSchema, type GenerationRecord } from "@/modules/generations/schemas";

const GenerationApiResponseSchema = z.object({
  generation: GenerationRecordSchema.optional(),
  error: z.object({ message: z.string().optional() }).optional(),
});

const GenerationListResponseSchema = z.object({
  generations: z.array(GenerationRecordSchema),
});

export function GenerationPanel({
  projectId,
  aspectRatio,
  initialPrompt,
  connections,
  initialGenerations,
  canEdit,
  onUseBackground,
  onAssetsChanged,
}: {
  projectId: string;
  aspectRatio: AspectRatio;
  initialPrompt: string;
  connections: MaskedProviderConnection[];
  initialGenerations: GenerationRecord[];
  canEdit: boolean;
  onUseBackground: (assetId: string) => void;
  onAssetsChanged?: () => Promise<void>;
}) {
  const [generations, setGenerations] = useState<GenerationRecord[]>(initialGenerations);
  const imageConnections = connections.filter(
    (c) => c.isActive && c.capabilities.includes("image_generation"),
  );
  const [selectedConnectionId, setSelectedConnectionId] = useState(imageConnections[0]?.id ?? "");
  const [prompt, setPrompt] = useState(initialPrompt);
  const [generating, setGenerating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refreshGenerations() {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/generations?projectId=${projectId}`);
      if (!res.ok) {
        setError("Failed to refresh generation history.");
        return;
      }
      const raw = await res.json().catch(() => null);
      const parsed = GenerationListResponseSchema.safeParse(raw);
      if (parsed.success) {
        setGenerations(parsed.data.generations);
      }
      if (onAssetsChanged) {
        await onAssetsChanged();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to refresh generation history.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleGenerate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedConnectionId) {
      setError("Select an active AI provider connection with image_generation capability.");
      return;
    }

    setGenerating(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch("/api/generations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          providerConnectionId: selectedConnectionId,
          capability: "image_generation",
          prompt,
          idempotencyKey: `${projectId}:${crypto.randomUUID()}`,
          parameters: { aspectRatio },
        }),
      });
      const data = GenerationApiResponseSchema.parse(await res.json());
      if (!res.ok || !data.generation) {
        throw new Error(data.error?.message ?? "Generation request failed.");
      }

      await refreshGenerations();
      if (data.generation.status === "succeeded" && data.generation.outputAssetIds[0]) {
        onUseBackground(data.generation.outputAssetIds[0]);
      }
      setMessage(`Generation status: ${data.generation.status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleReconcile(id: string) {
    setBusyId(id);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/generations/${id}/reconcile`, { method: "POST" });
      const raw = await res.json().catch(() => null);
      const parsed = GenerationApiResponseSchema.safeParse(raw);
      if (!res.ok) {
        setError(
          (parsed.success ? parsed.data.error?.message : undefined) ?? "Reconciliation failed.",
        );
        return;
      }
      const generation = parsed.success ? parsed.data.generation : undefined;
      setMessage(
        `Reconciliation surfaced status "${generation?.status ?? "unknown"}" (providerRequestId: ${generation?.providerRequestId ?? "none"}).`,
      );
      await refreshGenerations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reconciliation failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRetry(id: string) {
    setBusyId(id);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/generations/${id}/retry`, { method: "POST" });
      const raw = await res.json().catch(() => null);
      const parsed = GenerationApiResponseSchema.safeParse(raw);
      if (!res.ok) {
        setError((parsed.success ? parsed.data.error?.message : undefined) ?? "Retry failed.");
        return;
      }
      await refreshGenerations();
      const generation = parsed.success ? parsed.data.generation : undefined;
      if (generation?.status === "succeeded" && generation.outputAssetIds[0]) {
        onUseBackground(generation.outputAssetIds[0]);
      }
      setMessage(`Retried generation status: ${generation?.status ?? "pending"}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Retry failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Static image generation</CardTitle>
          <CardDescription>
            Generate on-brand background visuals and reconcile or retry safely.
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" disabled={refreshing} onClick={refreshGenerations}>
          {refreshing ? "Refreshing…" : "Refresh"}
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

            {error ? (
              <p role="alert" className="text-sm text-red-600">
                {error}
              </p>
            ) : null}
            {message ? <p className="text-sm text-green-700">{message}</p> : null}

            <Button type="submit" disabled={generating || !selectedConnectionId}>
              {generating ? "Generating…" : "Generate background"}
            </Button>
          </form>
        ) : null}

        {generations.length > 0 ? (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-neutral-900">Generation history</h3>
            <div className="space-y-2">
              {generations.map((gen) => {
                const isAmbiguous = (AMBIGUOUS_GENERATION_STATUSES as readonly string[]).includes(
                  gen.status,
                );
                const isBusy = busyId === gen.id;
                return (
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
                          onClick={() => onUseBackground(gen.outputAssetIds[0] ?? "")}
                        >
                          Use as background
                        </Button>
                      ) : null}
                      {isAmbiguous && canEdit ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isBusy}
                          onClick={() => handleReconcile(gen.id)}
                        >
                          {isBusy ? "Reconciling…" : "Reconcile"}
                        </Button>
                      ) : null}
                      {gen.status === "failed" && canEdit ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => handleRetry(gen.id)}
                        >
                          {isBusy ? "Retrying…" : "Retry"}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
