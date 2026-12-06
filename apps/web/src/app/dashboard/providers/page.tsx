import Link from "next/link";
import { Button } from "../../../components/ui/button";
import { EmptyState } from "../../../components/shared/empty-state";
import { ROUTES } from "../../../lib/constants/routes";
import { ProvidersManager } from "../../../modules/ai-providers/components/providers-manager";
import { loadActiveWorkspaceContext, requirePageSession } from "../../../server/auth-context";
import { createServerContainer } from "../../../server/container";
import { canManageMembers } from "../../../server/security/authorization";

export const dynamic = "force-dynamic";

export default async function ProvidersPage() {
  const user = await requirePageSession();
  const ctx = await loadActiveWorkspaceContext(user);

  if (!ctx.workspace || !ctx.role) {
    return (
      <div className="mx-auto max-w-2xl">
        <EmptyState
          title="No active workspace"
          description="Create a workspace first before managing AI provider connections."
          action={
            <Link href={ROUTES.dashboard}>
              <Button>Go to overview</Button>
            </Link>
          }
        />
      </div>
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
      <ProvidersManager
        connections={connections}
        canManage={canManageMembers(ctx.role)}
      />
    </div>
  );
}
