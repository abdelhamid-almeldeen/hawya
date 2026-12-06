import Link from "next/link";
import { Button } from "../../../components/ui/button";
import { EmptyState } from "../../../components/shared/empty-state";
import { ROUTES } from "../../../lib/constants/routes";
import { BrandKitsManager } from "../../../modules/brands/components/brand-kits-manager";
import { loadActiveWorkspaceContext, requirePageSession } from "../../../server/auth-context";
import { createServerContainer } from "../../../server/container";
import { canCreateContent } from "../../../server/security/authorization";

export const dynamic = "force-dynamic";

export default async function BrandsPage() {
  const user = await requirePageSession();
  const ctx = await loadActiveWorkspaceContext(user);

  if (!ctx.workspace || !ctx.role) {
    return (
      <div className="mx-auto max-w-2xl">
        <EmptyState
          title="No active workspace"
          description="Create a workspace first before setting up brand kits."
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
  const [brandKits, fontAssets] = await Promise.all([
    container.brandKits.list(ctx.workspace.id),
    container.brandAssets.listWithUrls(ctx.workspace.id, "font"),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Brand Kits</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Define colors, typography, and guidelines for {ctx.workspace.name}.
        </p>
      </div>
      <BrandKitsManager
        brandKits={brandKits}
        fontAssets={fontAssets}
        canEdit={canCreateContent(ctx.role)}
      />
    </div>
  );
}
