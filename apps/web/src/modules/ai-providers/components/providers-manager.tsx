"use client";

import { useActionState, useState } from "react";
import {
  CapabilitySchema,
  ProviderKindSchema,
  type Capability,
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
import { EmptyState } from "../../../components/shared/empty-state";
import {
  createProviderConnectionAction,
  disconnectProviderConnectionAction,
  toggleProviderConnectionAction,
  validateProviderConnectionAction,
  type ProviderActionState,
} from "../actions";
import type { MaskedProviderConnection } from "../schemas";

const V1_CAPABILITIES: readonly Capability[] = [
  "image_generation",
  "text",
  "image_editing",
  "reference_understanding",
];

export function ProvidersManager({
  connections,
  canManage,
}: {
  connections: MaskedProviderConnection[];
  canManage: boolean;
}) {
  const [statusMessage, setStatusMessage] = useState<{
    error: string | null;
    success: string | null;
  }>({ error: null, success: null });

  const [createState, createAction, createPending] = useActionState<
    ProviderActionState,
    FormData
  >(createProviderConnectionAction, { error: null, success: null });

  async function runRowAction(
    fn: (fd: FormData) => Promise<ProviderActionState>,
    entries: Record<string, string>,
  ) {
    setStatusMessage({ error: null, success: null });
    const fd = new FormData();
    for (const [k, v] of Object.entries(entries)) {
      fd.set(k, v);
    }
    const res = await fn(fd);
    setStatusMessage(res);
  }

  return (
    <div className="space-y-8">
      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle>Register AI provider connection</CardTitle>
            <CardDescription>
              API keys are encrypted immediately via the server secrets boundary and never stored
              or logged in plaintext. Choose &ldquo;other&rdquo; for the deterministic local adapter.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={createAction} className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="prov-kind" className="text-sm font-medium text-neutral-700">
                  Provider
                </label>
                <select
                  id="prov-kind"
                  name="provider"
                  defaultValue="openai"
                  className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                >
                  {ProviderKindSchema.options.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="prov-label" className="text-sm font-medium text-neutral-700">
                  Connection label
                </label>
                <Input
                  id="prov-label"
                  name="label"
                  required
                  placeholder="Production OpenAI"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="prov-key" className="text-sm font-medium text-neutral-700">
                  API key
                </label>
                <Input
                  id="prov-key"
                  name="apiKey"
                  type="password"
                  required
                  autoComplete="off"
                  placeholder="sk-..."
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="prov-model" className="text-sm font-medium text-neutral-700">
                  Default model (optional)
                </label>
                <Input
                  id="prov-model"
                  name="model"
                  placeholder="gpt-image-1"
                />
              </div>

              <fieldset className="sm:col-span-2">
                <legend className="text-sm font-medium text-neutral-700">
                  Supported capabilities
                </legend>
                <div className="mt-2 flex flex-wrap gap-4">
                  {CapabilitySchema.options
                    .filter((cap) => V1_CAPABILITIES.includes(cap))
                    .map((cap) => (
                      <label key={cap} className="flex items-center gap-2 text-sm text-neutral-700">
                        <input
                          type="checkbox"
                          name="capabilities"
                          value={cap}
                          defaultChecked={cap === "image_generation"}
                        />
                        {cap}
                      </label>
                    ))}
                </div>
              </fieldset>

              {createState.error ? (
                <p role="alert" className="text-sm text-red-600 sm:col-span-2">
                  {createState.error}
                </p>
              ) : null}
              {createState.success ? (
                <p className="text-sm text-green-700 sm:col-span-2">{createState.success}</p>
              ) : null}

              <div className="sm:col-span-2">
                <Button type="submit" disabled={createPending}>
                  {createPending ? "Encrypting & saving…" : "Register connection"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <p className="rounded-md border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-600">
          Only workspace admins and owners can register, modify, or disconnect AI provider
          credentials.
        </p>
      )}

      {statusMessage.error ? (
        <p role="alert" className="text-sm text-red-600">
          {statusMessage.error}
        </p>
      ) : null}
      {statusMessage.success ? (
        <p className="text-sm text-green-700">{statusMessage.success}</p>
      ) : null}

      {connections.length === 0 ? (
        <EmptyState
          title="No provider connections yet"
          description="Workspace admins can connect an OpenAI key (or local stub provider) to enable image generation."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {connections.map((conn) => (
            <Card key={conn.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle>{conn.label}</CardTitle>
                  <CardDescription>
                    {conn.provider}
                    {conn.model ? ` · ${conn.model}` : ""} · Secret {conn.maskedSecret}
                  </CardDescription>
                </div>
                <Badge variant={conn.isActive ? "success" : "muted"}>
                  {conn.isActive ? "Active" : "Disabled"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {conn.capabilities.map((cap) => (
                    <Badge key={cap} variant="default">
                      {cap}
                    </Badge>
                  ))}
                </div>
                {canManage ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        runRowAction(validateProviderConnectionAction, {
                          connectionId: conn.id,
                        })
                      }
                    >
                      Validate
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        runRowAction(toggleProviderConnectionAction, {
                          connectionId: conn.id,
                          isActive: String(!conn.isActive),
                        })
                      }
                    >
                      {conn.isActive ? "Disable" : "Enable"}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() =>
                        runRowAction(disconnectProviderConnectionAction, {
                          connectionId: conn.id,
                        })
                      }
                    >
                      Disconnect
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
