import { redirect } from "next/navigation";
import { DashboardShell } from "../../components/layout/dashboard-shell";
import { ROUTES } from "../../lib/constants/routes";
import { createAuthService } from "../../modules/auth/services";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const auth = await createAuthService();
  const user = await auth.getSession();
  if (!user) {
    redirect(ROUTES.login);
  }

  return <DashboardShell user={user}>{children}</DashboardShell>;
}
