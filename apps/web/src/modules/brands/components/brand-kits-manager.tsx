"use client";

import { useActionState, useState } from "react";
import { ToneOfVoiceSchema } from "@hawya/shared";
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
import { EmptyState } from "../../../components/shared/empty-state";
import type { AssetMetadata } from "../../assets/schemas";
import {
  createBrandKitAction,
  deleteBrandKitAction,
  updateBrandKitAction,
  type BrandKitActionState,
} from "../actions";
import type { BrandKit } from "../schemas";

const DEFAULT_FONTS = [
  "Inter",
  "Plus Jakarta Sans",
  "Playfair Display",
  "Merriweather",
  "DM Sans",
  "Space Grotesk",
  "Lora",
];

function ColorField({
  id,
  name,
  label,
  defaultValue,
}: {
  id: string;
  name: string;
  label: string;
  defaultValue: string;
}) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-neutral-700">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#111827"}
          onChange={(e) => setValue(e.target.value)}
          className="h-10 w-10 cursor-pointer rounded border border-neutral-300 bg-white p-1"
        />
        <Input
          id={id}
          name={name}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="#111827"
        />
      </div>
    </div>
  );
}

export function BrandKitsManager({
  brandKits,
  fontAssets,
  canEdit,
}: {
  brandKits: BrandKit[];
  fontAssets: AssetMetadata[];
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState<BrandKit | null>(null);
  const [guidelinesLen, setGuidelinesLen] = useState(editing?.guidelines?.length ?? 0);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [createState, createAction, createPending] = useActionState<BrandKitActionState, FormData>(
    createBrandKitAction,
    { error: null, success: null },
  );

  const [updateState, updateAction, updatePending] = useActionState<BrandKitActionState, FormData>(
    updateBrandKitAction,
    { error: null, success: null },
  );

  const activeState = editing ? updateState : createState;
  const activePending = editing ? updatePending : createPending;

  return (
    <div className="space-y-8">
      {canEdit ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>{editing ? `Edit "${editing.name}"` : "New brand kit"}</CardTitle>
              <CardDescription>
                Capture your brand colors, typography, tone of voice, and guidelines.
              </CardDescription>
            </div>
            {editing ? (
              <Button variant="outline" size="sm" onClick={() => setEditing(null)}>
                Cancel edit
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            <form
              key={editing?.id ?? "new"}
              action={editing ? updateAction : createAction}
              className="grid gap-4 sm:grid-cols-2"
            >
              {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label htmlFor="bk-name" className="text-sm font-medium text-neutral-700">
                  Brand kit name
                </label>
                <Input
                  id="bk-name"
                  name="name"
                  required
                  defaultValue={editing?.name ?? ""}
                  placeholder="Core Identity"
                />
              </div>

              <ColorField
                id="bk-primary"
                name="primaryColor"
                label="Primary color"
                defaultValue={editing?.primaryColor ?? "#111827"}
              />
              <ColorField
                id="bk-secondary"
                name="secondaryColor"
                label="Secondary color"
                defaultValue={editing?.secondaryColor ?? "#F3F4F6"}
              />
              <ColorField
                id="bk-accent"
                name="accentColor"
                label="Accent color"
                defaultValue={editing?.accentColor ?? "#D97706"}
              />

              <div className="flex flex-col gap-1.5">
                <label htmlFor="bk-tone" className="text-sm font-medium text-neutral-700">
                  Tone of voice
                </label>
                <select
                  id="bk-tone"
                  name="toneOfVoice"
                  defaultValue={editing?.toneOfVoice ?? "professional"}
                  className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                >
                  {ToneOfVoiceSchema.options.map((tone) => (
                    <option key={tone} value={tone}>
                      {tone}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="bk-heading-font" className="text-sm font-medium text-neutral-700">
                  Heading font
                </label>
                <Input
                  id="bk-heading-font"
                  name="headingFont"
                  list="hawya-fonts"
                  defaultValue={editing?.headingFont ?? "Plus Jakarta Sans"}
                  placeholder="Plus Jakarta Sans"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="bk-body-font" className="text-sm font-medium text-neutral-700">
                  Body font
                </label>
                <Input
                  id="bk-body-font"
                  name="bodyFont"
                  list="hawya-fonts"
                  defaultValue={editing?.bodyFont ?? "Inter"}
                  placeholder="Inter"
                />
              </div>

              <datalist id="hawya-fonts">
                {DEFAULT_FONTS.map((font) => (
                  <option key={font} value={font} />
                ))}
              </datalist>

              {fontAssets.length > 0 ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="bk-heading-font-asset"
                      className="text-sm font-medium text-neutral-700"
                    >
                      Custom heading font asset
                    </label>
                    <select
                      id="bk-heading-font-asset"
                      name="headingFontAssetId"
                      defaultValue={editing?.headingFontAssetId ?? ""}
                      className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                    >
                      <option value="">None</option>
                      {fontAssets.map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.fileName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="bk-body-font-asset"
                      className="text-sm font-medium text-neutral-700"
                    >
                      Custom body font asset
                    </label>
                    <select
                      id="bk-body-font-asset"
                      name="bodyFontAssetId"
                      defaultValue={editing?.bodyFontAssetId ?? ""}
                      className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                    >
                      <option value="">None</option>
                      {fontAssets.map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.fileName}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : null}

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="bk-guidelines" className="text-sm font-medium text-neutral-700">
                    Brand guidelines
                  </label>
                  <span className="text-xs text-neutral-500">{guidelinesLen}/2000</span>
                </div>
                <textarea
                  id="bk-guidelines"
                  name="guidelines"
                  rows={3}
                  maxLength={2000}
                  defaultValue={editing?.guidelines ?? ""}
                  onChange={(e) => setGuidelinesLen(e.target.value.length)}
                  placeholder="Warm daylight photography, generous whitespace, avoid neon gradients."
                  className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              {activeState.error ? (
                <p role="alert" className="text-sm text-red-600 sm:col-span-2">
                  {activeState.error}
                </p>
              ) : null}
              {activeState.success ? (
                <p className="text-sm text-green-700 sm:col-span-2">{activeState.success}</p>
              ) : null}

              <div className="sm:col-span-2">
                <Button type="submit" disabled={activePending}>
                  {activePending
                    ? editing
                      ? "Saving…"
                      : "Creating…"
                    : editing
                      ? "Save changes"
                      : "Create brand kit"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <p className="rounded-md border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-600">
          You have viewer access in this workspace. Brand kits are read-only.
        </p>
      )}

      {deleteError ? (
        <p role="alert" className="text-sm text-red-600">
          {deleteError}
        </p>
      ) : null}

      {brandKits.length === 0 ? (
        <EmptyState
          title="No brand kits yet"
          description="Create your first brand kit above to keep colors, typography, and tone consistent."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {brandKits.map((kit) => (
            <Card key={kit.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>{kit.name}</CardTitle>
                  <CardDescription>
                    {kit.headingFont ?? "Default heading"} / {kit.bodyFont ?? "Default body"}
                  </CardDescription>
                </div>
                {kit.toneOfVoice ? <Badge variant="muted">{kit.toneOfVoice}</Badge> : null}
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  {[
                    { label: "Primary", color: kit.primaryColor },
                    { label: "Secondary", color: kit.secondaryColor },
                    { label: "Accent", color: kit.accentColor },
                  ].map((swatch) =>
                    swatch.color ? (
                      <div key={swatch.label} className="flex items-center gap-1.5 text-xs">
                        <span
                          className="h-5 w-5 rounded border border-neutral-300"
                          style={{ backgroundColor: swatch.color }}
                        />
                        <span className="text-neutral-600">{swatch.color}</span>
                      </div>
                    ) : null,
                  )}
                </div>
                {kit.guidelines ? (
                  <p className="text-sm text-neutral-600">{kit.guidelines}</p>
                ) : null}
                {canEdit ? (
                  <div className="flex items-center gap-2 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditing(kit);
                        setGuidelinesLen(kit.guidelines?.length ?? 0);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={async () => {
                        setDeleteError(null);
                        const fd = new FormData();
                        fd.set("id", kit.id);
                        const res = await deleteBrandKitAction(fd);
                        if (res.error) setDeleteError(res.error);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
