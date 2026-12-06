import { DashboardShell } from "../../components/layout/dashboard-shell";
import { loadActiveWorkspaceContext, requirePageSession } from "../../server/auth-context";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageSession();
  const context = await loadActiveWorkspaceContext(user);

  return (
    <DashboardShell
      user={user}
      memberships={context.memberships}
      activeWorkspaceId={context.workspace?.id ?? null}
      activeRole={context.role}
    >
      {children}
    </DashboardShell>
  );
}
