import Link from "next/link";
import { notFound } from "next/navigation";
import { uuidSchema } from "@hawya/shared";
import { Button } from "../../../../components/ui/button";
import { EmptyState } from "../../../../components/shared/empty-state";
import { ROUTES } from "../../../../lib/constants/routes";
import { ProjectStudio } from "../../../../modules/projects/components/project-studio";
import { loadActiveWorkspaceContext, requirePageSession } from "../../../../server/auth-context";
import { createServerContainer } from "../../../../server/container";
import { canCreateContent } from "../../../../server/security/authorization";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageSession();
  const ctx = await loadActiveWorkspaceContext(user);

  if (!ctx.workspace || !ctx.role) {
    return (
      <div className="mx-auto max-w-2xl">
        <EmptyState
          title="No active workspace"
          description="Create or select a workspace first."
          action={
            <Link href={ROUTES.dashboard}>
              <Button>Go to overview</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const { id } = await params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const container = createServerContainer();
  let project;
  try {
    project = await container.projects.get(ctx.workspace.id, parsedId.data);
  } catch {
    notFound();
  }

  const [brandKit, brief, connections, generations, assets, versions] = await Promise.all([
    project.brandKitId
      ? container.brandKits.get(ctx.workspace.id, project.brandKitId).catch(() => null)
      : Promise.resolve(null),
    project.briefId
      ? container.creativeBriefs.get(ctx.workspace.id, project.briefId).catch(() => null)
      : Promise.resolve(null),
    container.providerManagement.listMasked(ctx.workspace.id),
    container.generations.list(user.id, ctx.workspace.id, project.id),
    container.brandAssets.listWithUrls(ctx.workspace.id),
    container.designVersions.listByProject(ctx.workspace.id, project.id),
  ]);

  const initialPrompt = brief
    ? container.creativeBriefs.renderPrompt(brief, brandKit)
    : `Minimal studio product visual for ${project.name}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="text-sm text-neutral-500">
        <Link href={ROUTES.projects} className="hover:text-neutral-900">
          ← Back to projects
        </Link>
      </div>
      <ProjectStudio
        project={project}
        brandKit={brandKit}
        initialPrompt={initialPrompt}
        initialAspectRatio={brief?.aspectRatio ?? "4:5"}
        connections={connections}
        initialGenerations={generations}
        assets={assets}
        initialVersions={versions}
        canEdit={canCreateContent(ctx.role)}
      />
    </div>
  );
}
