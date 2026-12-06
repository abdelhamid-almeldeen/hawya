import Link from "next/link";
import type { WorkspaceRole } from "@hawya/shared";
import { ROUTES } from "../../lib/constants/routes";
import type { SessionUser } from "../../server/application/ports";
import { signOutAction } from "../../modules/auth/actions/sign-out";
import { WorkspaceSwitcher } from "../../modules/workspaces/components/workspace-switcher";
import type { WorkspaceMembership } from "../../modules/workspaces/services";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";

const NAV_ITEMS = [
  { href: ROUTES.dashboard, label: "Overview" },
  { href: ROUTES.brands, label: "Brands" },
  { href: ROUTES.assets, label: "Assets" },
  { href: ROUTES.briefs, label: "Briefs" },
  { href: ROUTES.projects, label: "Projects" },
  { href: ROUTES.providers, label: "Providers" },
];

export function DashboardShell({
  children,
  user,
  memberships = [],
  activeWorkspaceId = null,
  activeRole = null,
}: {
  children: React.ReactNode;
  user?: SessionUser | null;
  memberships?: WorkspaceMembership[];
  activeWorkspaceId?: string | null;
  activeRole?: WorkspaceRole | null;
}) {
  return (
    <div className="flex min-h-screen bg-neutral-50">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-neutral-200 bg-white md:flex">
        <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-5">
          <Link href={ROUTES.dashboard} className="text-lg font-semibold text-neutral-900">
            Hawya
          </Link>
          {activeRole ? <Badge variant="muted">{activeRole}</Badge> : null}
        </div>
        <div className="border-b border-neutral-200 p-3">
          <WorkspaceSwitcher memberships={memberships} activeWorkspaceId={activeWorkspaceId} />
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        {user ? (
          <div className="border-t border-neutral-200 p-4">
            <p className="truncate text-xs font-medium text-neutral-900">
              {user.fullName ?? user.email}
            </p>
            <p className="truncate text-xs text-neutral-500">{user.email}</p>
            <form action={signOutAction} className="mt-3">
              <Button type="submit" variant="outline" size="sm" className="w-full">
                Sign out
              </Button>
            </form>
          </div>
        ) : null}
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3 md:hidden">
          <Link href={ROUTES.dashboard} className="text-base font-semibold text-neutral-900">
            Hawya
          </Link>
          <div className="flex items-center gap-2 overflow-x-auto text-xs">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded px-2 py-1 text-neutral-600 hover:bg-neutral-100"
              >
                {item.label}
              </Link>
            ))}
            {user ? (
              <form action={signOutAction}>
                <Button type="submit" variant="outline" size="sm">
                  Sign out
                </Button>
              </form>
            ) : null}
          </div>
        </header>
        <main className="flex-1 px-6 py-8">{children}</main>
      </div>
    </div>
  );
}
