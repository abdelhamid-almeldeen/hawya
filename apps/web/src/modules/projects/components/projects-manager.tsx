"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { ROUTES } from "@/lib/constants/routes";
import type { BrandKit } from "@/modules/brands/schemas";
import type { CreativeBrief } from "@/modules/creative-briefs/schemas";
import { createProjectAction, deleteProjectAction, type ProjectActionState } from "../actions";
import type { Project } from "../schemas";

export function ProjectsManager({
  projects,
  brandKits,
  briefs,
  canEdit,
}: {
  projects: Project[];
  brandKits: BrandKit[];
  briefs: CreativeBrief[];
  canEdit: boolean;
}) {
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState<ProjectActionState, FormData>(
    createProjectAction,
    { error: null, success: null },
  );

  return (
    <div className="space-y-8">
      {canEdit ? (
        <Card>
          <CardHeader>
            <CardTitle>New project</CardTitle>
            <CardDescription>
              Link a brand kit and creative brief to start generating and composing marketing
              graphics.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={formAction} className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="proj-name" className="text-sm font-medium text-neutral-700">
                  Project name
                </label>
                <Input id="proj-name" name="name" required placeholder="June Iced Latte Campaign" />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="proj-kit" className="text-sm font-medium text-neutral-700">
                  Brand kit
                </label>
                <select
                  id="proj-kit"
                  name="brandKitId"
                  defaultValue=""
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
                <label htmlFor="proj-brief" className="text-sm font-medium text-neutral-700">
                  Creative brief
                </label>
                <select
                  id="proj-brief"
                  name="briefId"
                  defaultValue=""
                  className="h-10 rounded-md border border-neutral-300 bg-white px-3 text-sm"
                >
                  <option value="">None</option>
                  {briefs.map((brief) => (
                    <option key={brief.id} value={brief.id}>
                      {brief.title}
                    </option>
                  ))}
                </select>
              </div>

              {state.error ? (
                <p role="alert" className="text-sm text-red-600 sm:col-span-3">
                  {state.error}
                </p>
              ) : null}

              <div className="sm:col-span-3">
                <Button type="submit" disabled={pending}>
                  {pending ? "Creating project…" : "Create project"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {deleteError ? (
        <p role="alert" className="text-sm text-red-600">
          {deleteError}
        </p>
      ) : null}

      {projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Create a project above to generate backgrounds, compose deterministic layers, and export platform graphics."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => {
            const kit = brandKits.find((k) => k.id === project.brandKitId);
            const brief = briefs.find((b) => b.id === project.briefId);
            return (
              <Card key={project.id}>
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle>{project.name}</CardTitle>
                    <CardDescription>
                      {kit ? kit.name : "No brand kit"} · {brief ? brief.title : "No brief"}
                    </CardDescription>
                  </div>
                  <Badge variant="default">{project.status}</Badge>
                </CardHeader>
                <CardContent className="flex items-center gap-2">
                  <Link href={`${ROUTES.projects}/${project.id}`}>
                    <Button size="sm">Open studio</Button>
                  </Link>
                  {canEdit ? (
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={deletingId === project.id}
                      onClick={async () => {
                        setDeletingId(project.id);
                        setDeleteError(null);
                        try {
                          const fd = new FormData();
                          fd.set("id", project.id);
                          const res = await deleteProjectAction(fd);
                          if (res.error) setDeleteError(res.error);
                        } finally {
                          setDeletingId(null);
                        }
                      }}
                    >
                      {deletingId === project.id ? "Deleting…" : "Delete"}
                    </Button>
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
