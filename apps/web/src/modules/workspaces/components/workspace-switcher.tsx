"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { selectWorkspaceAction } from "../actions";
import type { WorkspaceMembership } from "../services";

export function WorkspaceSwitcher({
  memberships,
  activeWorkspaceId,
}: {
  memberships: WorkspaceMembership[];
  activeWorkspaceId: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (memberships.length === 0) {
    return (
      <p className="rounded-md bg-neutral-100 px-2.5 py-1.5 text-xs text-neutral-600">
        No workspace selected
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <label htmlFor="active-workspace" className="text-xs font-medium text-neutral-500">
          Active workspace
        </label>
        {isPending ? <span className="text-xs text-neutral-400">Switching…</span> : null}
      </div>
      <select
        id="active-workspace"
        name="workspaceId"
        disabled={isPending}
        value={activeWorkspaceId ?? memberships[0]?.workspace.id}
        onChange={(e) => {
          const nextId = e.target.value;
          setError(null);
          startTransition(async () => {
            const res = await selectWorkspaceAction(nextId);
            if (res.error) {
              setError(res.error);
              return;
            }
            router.refresh();
          });
        }}
        className="h-9 w-full rounded-md border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900 disabled:opacity-60"
      >
        {memberships.map((m) => (
          <option key={m.workspace.id} value={m.workspace.id}>
            {m.workspace.name} ({m.role})
          </option>
        ))}
      </select>
      {error ? (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
