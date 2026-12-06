"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { z } from "zod";
import {
  AspectRatioSchema,
  MAX_CTA_LENGTH,
  MAX_HEADLINE_LENGTH,
  PlatformSchema,
  type AspectRatio,
  type Platform,
} from "@hawya/shared";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/lib/constants/routes";
import type { MaskedProviderConnection } from "@/modules/ai-providers/schemas";
import type { BrandKit } from "@/modules/brands/schemas";
import { GenerationRecordSchema } from "@/modules/generations/schemas";
import {
  createBriefAction,
  deleteBriefAction,
  updateBriefAction,
  type BriefActionState,
} from "../actions";
import type { CreativeBrief } from "../schemas";
import { BriefValidationService } from "../services";

const validator = new BriefValidationService();

const BriefGenerationResponseSchema = z.object({
  generation: GenerationRecordSchema.optional(),
  error: z.object({ message: z.string().optional() }).optional(),
});

export function BriefsManager({
  briefs,
  brandKits,
  connections = [],
  canEdit,
}: {
  briefs: CreativeBrief[];
  brandKits: BrandKit[];
  connections?: MaskedProviderConnection[];
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState<CreativeBrief | null>(null);
  const [title, setTitle] = useState("");
  const [brandKitId, setBrandKitId] = useState("");
  const [platform, setPlatform] = useState<Platform>("instagram_post");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio | "">("4:5");
  const [language, setLanguage] = useState("en");
  const [objective, setObjective] = useState("");
  const [audience, setAudience] = useState("");
  const [offer, setOffer] = useState("");
  const [headline, setHeadline] = useState("");
  const [callToAction, setCallToAction] = useState("");
  const [visualDirection, setVisualDirection] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const imageConnections = connections.filter(
    (c) => c.isActive && c.capabilities.includes("image_generation"),
  );
  const [selectedConnectionId, setSelectedConnectionId] = useState(imageConnections[0]?.id ?? "");
  const [generatingBriefId, setGeneratingBriefId] = useState<string | null>(null);
  const [genStatusByBrief, setGenStatusByBrief] = useState<
    Record<string, { error: string | null; status: string | null }>
  >({});

  const [createState, createAction, createPending] = useActionState<BriefActionState, FormData>(
    createBriefAction,
    { error: null, success: null },
  );
  const [updateState, updateAction, updatePending] = useActionState<BriefActionState, FormData>(
    updateBriefAction,
    { error: null, success: null },
  );

  function loadBriefIntoForm(brief: CreativeBrief | null) {
    setEditing(brief);
    setTitle(brief?.title ?? "");
    setBrandKitId(brief?.brandKitId ?? "");
    setPlatform(brief?.platform ?? "instagram_post");
    setAspectRatio(brief?.aspectRatio ?? "4:5");
    setLanguage(brief?.language ?? "en");
    setObjective(brief?.objective ?? "");
    setAudience(brief?.audience ?? "");
    setOffer(brief?.offer ?? "");
    setHeadline(brief?.headline ?? "");
    setCallToAction(brief?.callToAction ?? "");
    setVisualDirection(brief?.visualDirection ?? "");
  }

  async function handleGenerateFromBrief(brief: CreativeBrief, prompt: string) {
    if (!selectedConnectionId) {
      setGenStatusByBrief((prev) => ({
        ...prev,
        [brief.id]: { error: "Select an active image provider connection first.", status: null },
      }));
      return;
    }

    setGeneratingBriefId(brief.id);
    setGenStatusByBrief((prev) => ({ ...prev, [brief.id]: { error: null, status: null } }));

    try {
      const res = await fetch("/api/generations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerConnectionId: selectedConnectionId,
          capability: "image_generation",
          prompt,
          idempotencyKey: `brief:${brief.id}:${crypto.randomUUID()}`,
          parameters: {
            briefId: brief.id,
            aspectRatio: brief.aspectRatio ?? "4:5",
          },
        }),
      });
      const parsed = BriefGenerationResponseSchema.parse(await res.json());
      if (!res.ok || !parsed.generation) {
        throw new Error(parsed.error?.message ?? "Generation request failed.");
      }
      setGenStatusByBrief((prev) => ({
        ...prev,
        [brief.id]: { error: null, status: parsed.generation?.status ?? "pending" },
      }));
    } catch (err) {
      setGenStatusByBrief((prev) => ({
        ...prev,
        [brief.id]: {
          error: err instanceof Error ? err.message : "Generation failed.",
          status: null,
        },
      }));
    } finally {
      setGeneratingBriefId(null);
    }
  }

  const selectedBrandKit = useMemo(
    () => brandKits.find((kit) => kit.id === brandKitId) ?? null,
    [brandKits, brandKitId],
  );

  const draftInput = useMemo(
    () => ({
      title: title || "Untitled",
      brandKitId: brandKitId || null,
      objective: objective || undefined,
      audience: audience || undefined,
      offer: offer || undefined,
      platform,
      aspectRatio: aspectRatio === "" ? undefined : aspectRatio,
      language: language || "en",
      headline: headline || undefined,
      callToAction: callToAction || undefined,
      visualDirection: visualDirection || undefined,
    }),
    [
      aspectRatio,
      audience,
      brandKitId,
      callToAction,
      headline,
      language,
      objective,
      offer,
      platform,
      title,
      visualDirection,
    ],
  );

  const validationIssues = useMemo(() => validator.validateForPlatform(draftInput), [draftInput]);
  const promptPreview = useMemo(
    () => validator.toProviderPrompt(draftInput, selectedBrandKit),
    [draftInput, selectedBrandKit],
  );

  const activeState = editing ? updateState : createState;
  const activePending = editing ? updatePending : createPending;

  return (
    <div className="space-y-8">
      {canEdit ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle>{editing ? `Edit "${editing.title}"` : "New creative brief"}</CardTitle>
                <CardDescription>
                  Structured business intent rendered deterministically into AI prompts.
                </CardDescription>
              </div>
              {editing ? (
                <Button variant="outline" size="sm" onClick={() => loadBriefIntoForm(null)}>
                  Cancel edit
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              <form
                action={editing ? updateAction : createAction}
                className="grid gap-4 sm:grid-cols-2"
              >
                {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label htmlFor="brief-title" className="text-sm font-medium text-neutral-700">
                    Brief title
                  </label>
                  <Input
                    id="brief-title"
                    name="title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Summer Cold Brew Launch"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="brief-kit" className="text-sm font-medium text-neutral-700">
                    Brand kit
                  </label>
                  <select
                    id="brief-kit"
                    name="brandKitId"
                    value={brandKitId}
                    onChange={(e) => setBrandKitId(e.target.value)}
                    className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                  >
                    <option value="">None</option>
                    {brandKits.map((kit) => (
                      <option key={kit.id} value={kit.id}>
                        {kit.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="brief-platform" className="text-sm font-medium text-neutral-700">
                    Target platform
                  </label>
                  <select
                    id="brief-platform"
                    name="platform"
                    value={platform}
                    onChange={(e) => {
                      const parsed = PlatformSchema.safeParse(e.target.value);
                      if (parsed.success) setPlatform(parsed.data);
                    }}
                    className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                  >
                    {PlatformSchema.options.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="brief-ratio" className="text-sm font-medium text-neutral-700">
                    Aspect ratio
                  </label>
                  <select
                    id="brief-ratio"
                    name="aspectRatio"
                    value={aspectRatio}
                    onChange={(e) => {
                      if (e.target.value === "") {
                        setAspectRatio("");
                        return;
                      }
                      const parsed = AspectRatioSchema.safeParse(e.target.value);
                      if (parsed.success) setAspectRatio(parsed.data);
                    }}
                    className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                  >
                    <option value="">Unspecified</option>
                    {AspectRatioSchema.options.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="brief-lang" className="text-sm font-medium text-neutral-700">
                    Language
                  </label>
                  <Input
                    id="brief-lang"
                    name="language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    placeholder="en"
                  />
                </div>

                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label htmlFor="brief-objective" className="text-sm font-medium text-neutral-700">
                    Objective
                  </label>
                  <Input
                    id="brief-objective"
                    name="objective"
                    value={objective}
                    onChange={(e) => setObjective(e.target.value)}
                    placeholder="Drive afternoon foot traffic for iced coffee"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="brief-audience" className="text-sm font-medium text-neutral-700">
                    Target audience
                  </label>
                  <Input
                    id="brief-audience"
                    name="audience"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    placeholder="Local remote workers, 22-40"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="brief-offer" className="text-sm font-medium text-neutral-700">
                    Offer
                  </label>
                  <Input
                    id="brief-offer"
                    name="offer"
                    value={offer}
                    onChange={(e) => setOffer(e.target.value)}
                    placeholder="20% off before 3 PM"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="brief-headline"
                      className="text-sm font-medium text-neutral-700"
                    >
                      Headline
                    </label>
                    <span className="text-xs text-neutral-500">
                      {headline.length}/{MAX_HEADLINE_LENGTH}
                    </span>
                  </div>
                  <Input
                    id="brief-headline"
                    name="headline"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Afternoon Brew, Reimagined"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="brief-cta" className="text-sm font-medium text-neutral-700">
                      Call to action
                    </label>
                    <span className="text-xs text-neutral-500">
                      {callToAction.length}/{MAX_CTA_LENGTH}
                    </span>
                  </div>
                  <Input
                    id="brief-cta"
                    name="callToAction"
                    value={callToAction}
                    onChange={(e) => setCallToAction(e.target.value)}
                    placeholder="Order now"
                  />
                </div>

                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label htmlFor="brief-visual" className="text-sm font-medium text-neutral-700">
                    Visual direction
                  </label>
                  <textarea
                    id="brief-visual"
                    name="visualDirection"
                    rows={3}
                    value={visualDirection}
                    onChange={(e) => setVisualDirection(e.target.value)}
                    placeholder="Sunlit marble counter, condensation on glass, warm editorial shadows."
                    className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
                  />
                </div>

                {validationIssues.length > 0 ? (
                  <div
                    role="status"
                    className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 sm:col-span-2"
                  >
                    <p className="font-medium">Platform validation feedback:</p>
                    <ul className="mt-1 list-disc pl-5">
                      {validationIssues.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {activeState.error ? (
                  <p role="alert" className="text-sm text-red-600 sm:col-span-2">
                    {activeState.error}
                  </p>
                ) : null}
                {activeState.success ? (
                  <p className="text-sm text-green-700 sm:col-span-2">{activeState.success}</p>
                ) : null}

                <div className="sm:col-span-2">
                  <Button type="submit" disabled={activePending || validationIssues.length > 0}>
                    {activePending
                      ? editing
                        ? "Saving…"
                        : "Creating…"
                      : editing
                        ? "Save changes"
                        : "Create brief"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Deterministic prompt preview</CardTitle>
              <CardDescription>
                Exact structured prompt rendered from your brief and linked brand kit.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="whitespace-pre-wrap rounded-md bg-neutral-100 p-3 text-xs text-neutral-800">
                {promptPreview}
              </pre>
            </CardContent>
          </Card>
        </div>
      ) : (
        <p className="rounded-md border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-600">
          You have viewer access in this workspace. Creative briefs are read-only.
        </p>
      )}

      {deleteError ? (
        <p role="alert" className="text-sm text-red-600">
          {deleteError}
        </p>
      ) : null}

      {canEdit && briefs.length > 0 && imageConnections.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-neutral-200 bg-white px-4 py-3 text-sm">
          <label htmlFor="brief-gen-provider" className="font-medium text-neutral-700">
            Generate from brief using:
          </label>
          <select
            id="brief-gen-provider"
            value={selectedConnectionId}
            onChange={(e) => setSelectedConnectionId(e.target.value)}
            className="h-9 rounded-md border border-neutral-300 bg-white px-2.5 text-sm"
          >
            {imageConnections.map((conn) => (
              <option key={conn.id} value={conn.id}>
                {conn.label} ({conn.provider})
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {briefs.length === 0 ? (
        <EmptyState
          title="No creative briefs yet"
          description="Author a structured brief above so AI generation produces reproducible on-brand visuals."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {briefs.map((brief) => {
            const linkedKit = brandKits.find((k) => k.id === brief.brandKitId) ?? null;
            const renderedPrompt = validator.toProviderPrompt(brief, linkedKit);
            const genState = genStatusByBrief[brief.id];
            const isGenerating = generatingBriefId === brief.id;

            return (
              <Card key={brief.id}>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle>{brief.title}</CardTitle>
                    <CardDescription>
                      {brief.platform}
                      {brief.aspectRatio ? ` · ${brief.aspectRatio}` : ""}
                      {linkedKit ? ` · ${linkedKit.name}` : ""}
                    </CardDescription>
                  </div>
                  <Badge variant="muted">{brief.language}</Badge>
                </CardHeader>
                <CardContent className="space-y-3">
                  {brief.headline ? (
                    <p className="text-sm font-medium text-neutral-900">{brief.headline}</p>
                  ) : null}
                  {brief.objective ? (
                    <p className="text-sm text-neutral-600">{brief.objective}</p>
                  ) : null}
                  <pre className="whitespace-pre-wrap rounded bg-neutral-50 p-2.5 text-xs text-neutral-700">
                    {renderedPrompt}
                  </pre>

                  {genState?.error ? (
                    <p role="alert" className="text-xs text-red-600">
                      {genState.error}
                    </p>
                  ) : null}
                  {genState?.status ? (
                    <p className="text-xs text-green-700">
                      Generation {genState.status}.{" "}
                      <Link href={ROUTES.assets} className="underline">
                        View in Assets
                      </Link>
                    </p>
                  ) : null}

                  {canEdit ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        disabled={isGenerating || imageConnections.length === 0}
                        onClick={() => handleGenerateFromBrief(brief, renderedPrompt)}
                      >
                        {isGenerating ? "Generating…" : "Generate image"}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => loadBriefIntoForm(brief)}>
                        Edit
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={deletingId === brief.id}
                        onClick={async () => {
                          setDeletingId(brief.id);
                          setDeleteError(null);
                          try {
                            const fd = new FormData();
                            fd.set("id", brief.id);
                            const res = await deleteBriefAction(fd);
                            if (res.error) setDeleteError(res.error);
                          } finally {
                            setDeletingId(null);
                          }
                        }}
                      >
                        {deletingId === brief.id ? "Deleting…" : "Delete"}
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
