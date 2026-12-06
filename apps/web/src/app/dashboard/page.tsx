import { headers } from "next/headers";
import { EmptyState } from "../../components/shared/empty-state";
import { Badge } from "../../components/ui/badge";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  // Force dynamic rendering so the dashboard never executes at build time.
  await headers();

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-neutral-900">Overview</h1>
        <Badge variant="muted">Scaffold</Badge>
      </div>

      <p className="mt-2 text-sm text-neutral-600">
        This workspace is running on the Hawya foundation. Brand setup, briefs, and generation are
        wired through the module and server layers.
      </p>

      <div className="mt-8">
        <EmptyState
          title="No projects yet"
          description="Projects appear here once you create a brand kit and a creative brief. The data layer is scaffolded and ready for the V1 milestone."
        />
      </div>
    </div>
  );
}
