"use client";

import { selectWorkspaceAction } from "../actions";
import type { WorkspaceMembership } from "../services";

export function WorkspaceSwitcher({
  memberships,
  activeWorkspaceId,
}: {
  memberships: WorkspaceMembership[];
  activeWorkspaceId: string | null;
}) {
  if (memberships.length === 0) {
    return (
      <p className="rounded-md bg-neutral-100 px-2.5 py-1.5 text-xs text-neutral-600">
        No workspace selected
      </p>
    );
  }

  return (
    <form action={selectWorkspaceAction} className="flex flex-col gap-1">
      <label htmlFor="active-workspace" className="text-xs font-medium text-neutral-500">
        Active workspace
      </label>
      <select
        id="active-workspace"
        name="workspaceId"
        defaultValue={activeWorkspaceId ?? memberships[0]?.workspace.id}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="h-9 w-full rounded-md border border-neutral-300 bg-white px-2.5 text-sm text-neutral-900"
      >
        {memberships.map((m) => (
          <option key={m.workspace.id} value={m.workspace.id}>
            {m.workspace.name} ({m.role})
          </option>
        ))}
      </select>
    </form>
  );
}
