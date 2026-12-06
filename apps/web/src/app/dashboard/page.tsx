import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { ROUTES } from "../../lib/constants/routes";
import { CreateWorkspaceForm } from "../../modules/workspaces/components/create-workspace-form";
import { loadActiveWorkspaceContext, requirePageSession } from "../../server/auth-context";
import { createServerContainer } from "../../server/container";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requirePageSession();
  const { workspace, role } = await loadActiveWorkspaceContext(user);

  if (!workspace) {
    return (
      <div className="mx-auto max-w-lg">
        <Card>
          <CardHeader>
            <CardTitle>Create your first workspace</CardTitle>
            <CardDescription>
              Your workspace holds your brand kits, assets, creative briefs, AI provider
              connections, and projects.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CreateWorkspaceForm />
          </CardContent>
        </Card>
      </div>
    );
  }

  const container = createServerContainer();
  const [brandKits, assets, briefs, projects, connections] = await Promise.all([
    container.brandKits.list(workspace.id),
    container.brandAssets.listWithUrls(workspace.id),
    container.creativeBriefs.list(workspace.id),
    container.projects.list(workspace.id),
    container.providerManagement.listMasked(workspace.id),
  ]);

  const stats = [
    { label: "Brand Kits", count: brandKits.length, href: ROUTES.brands },
    { label: "Brand Assets", count: assets.length, href: ROUTES.assets },
    { label: "Creative Briefs", count: briefs.length, href: ROUTES.briefs },
    { label: "Projects", count: projects.length, href: ROUTES.projects },
    { label: "AI Providers", count: connections.length, href: ROUTES.providers },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">{workspace.name}</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Workspace slug:{" "}
            <code className="rounded bg-neutral-100 px-1.5 py-0.5">{workspace.slug}</code>
          </p>
        </div>
        <Badge variant="default">Role: {role}</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat) => (
          <Link key={stat.href} href={stat.href} className="block">
            <Card className="transition-colors hover:border-neutral-400">
              <CardHeader className="py-3">
                <CardDescription>{stat.label}</CardDescription>
                <CardTitle className="text-2xl">{stat.count}</CardTitle>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create another workspace</CardTitle>
          <CardDescription>
            Separate each business brand into its own tenant workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="max-w-md">
          <CreateWorkspaceForm />
        </CardContent>
      </Card>
    </div>
  );
}
