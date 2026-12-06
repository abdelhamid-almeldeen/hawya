import { NoWorkspaceState } from "@/components/shared/no-workspace-state";
import { loadActiveWorkspaceContext, requirePageSession } from "@/lib/server/auth-context";
import { createServerContainer } from "@/lib/server/container";
import { ProvidersManager } from "@/modules/ai-providers/components/providers-manager";
import { canManageMembers } from "@/server/security/authorization";

export const dynamic = "force-dynamic";

export default async function ProvidersPage() {
  const user = await requirePageSession();
  const ctx = await loadActiveWorkspaceContext(user);

  if (!ctx.workspace || !ctx.role) {
    return (
      <NoWorkspaceState description="Create a workspace first before managing AI provider connections." />
    );
  }

  const container = createServerContainer();
  const connections = await container.providerManagement.listMasked(ctx.workspace.id);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">AI Provider Connections</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Bring your own AI vendor keys. Credentials are encrypted via the secrets boundary and
          masked across the UI.
        </p>
      </div>
      <ProvidersManager connections={connections} canManage={canManageMembers(ctx.role)} />
    </div>
  );
}
