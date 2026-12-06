import { NoWorkspaceState } from "@/components/shared/no-workspace-state";
import { loadActiveWorkspaceContext, requirePageSession } from "@/lib/server/auth-context";
import { createServerContainer } from "@/lib/server/container";
import { BriefsManager } from "@/modules/creative-briefs/components/briefs-manager";
import { canCreateContent } from "@/server/security/authorization";

export const dynamic = "force-dynamic";

export default async function BriefsPage() {
  const user = await requirePageSession();
  const ctx = await loadActiveWorkspaceContext(user);

  if (!ctx.workspace || !ctx.role) {
    return (
      <NoWorkspaceState description="Create a workspace first before authoring creative briefs." />
    );
  }

  const container = createServerContainer();
  const [briefs, brandKits, connections] = await Promise.all([
    container.creativeBriefs.list(ctx.workspace.id),
    container.brandKits.list(ctx.workspace.id),
    container.providerManagement.listMasked(ctx.workspace.id),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Creative Briefs</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Define structured campaign intent with platform validation and deterministic prompt
          previews.
        </p>
      </div>
      <BriefsManager
        briefs={briefs}
        brandKits={brandKits}
        connections={connections}
        canEdit={canCreateContent(ctx.role)}
      />
    </div>
  );
}
