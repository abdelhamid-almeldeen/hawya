import Link from "next/link";
import { Button } from "../../../components/ui/button";
import { EmptyState } from "../../../components/shared/empty-state";
import { ROUTES } from "../../../lib/constants/routes";
import { AssetsManager } from "../../../modules/assets/components/assets-manager";
import { loadActiveWorkspaceContext, requirePageSession } from "../../../server/auth-context";
import { createServerContainer } from "../../../server/container";
import { canCreateContent } from "../../../server/security/authorization";

export const dynamic = "force-dynamic";

export default async function AssetsPage() {
  const user = await requirePageSession();
  const ctx = await loadActiveWorkspaceContext(user);

  if (!ctx.workspace || !ctx.role) {
    return (
      <div className="mx-auto max-w-2xl">
        <EmptyState
          title="No active workspace"
          description="Create a workspace first before uploading brand assets."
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
  const [assets, brandKits] = await Promise.all([
    container.brandAssets.listWithUrls(ctx.workspace.id),
    container.brandKits.list(ctx.workspace.id),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Brand Assets</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Private workspace storage for logos, product photos, reference images, and generated
          visuals.
        </p>
      </div>
      <AssetsManager
        initialAssets={assets}
        brandKits={brandKits}
        canEdit={canCreateContent(ctx.role)}
      />
    </div>
  );
}
