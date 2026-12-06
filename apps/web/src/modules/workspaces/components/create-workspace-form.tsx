"use client";

import { useActionState, useState } from "react";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { slugify } from "../../../lib/utils/slug";
import { createWorkspaceAction, type WorkspaceActionState } from "../actions";

export function CreateWorkspaceForm() {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [state, formAction, pending] = useActionState<WorkspaceActionState, FormData>(
    createWorkspaceAction,
    { error: null, success: null },
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="ws-name" className="text-sm font-medium text-neutral-700">
          Business name
        </label>
        <Input
          id="ws-name"
          name="name"
          required
          value={name}
          onChange={(e) => {
            const nextName = e.target.value;
            setName(nextName);
            if (!slugTouched) {
              setSlug(slugify(nextName));
            }
          }}
          placeholder="Acme Roasters"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="ws-slug" className="text-sm font-medium text-neutral-700">
          Workspace slug
        </label>
        <Input
          id="ws-slug"
          name="slug"
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value);
          }}
          placeholder="acme-roasters"
          pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
        />
        <span className="text-xs text-neutral-500">
          Lowercase letters, numbers, and hyphens only.
        </span>
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      ) : null}
      {state.success ? <p className="text-sm text-green-700">{state.success}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Creating workspace…" : "Create workspace"}
      </Button>
    </form>
  );
}
