import Link from "next/link";
import { ROUTES } from "../../lib/constants/routes";

import type { SessionUser } from "../../server/application/ports";

const NAV_ITEMS = [
  { href: ROUTES.dashboard, label: "Overview" },
  { href: ROUTES.brands, label: "Brands" },
  { href: ROUTES.briefs, label: "Briefs" },
  { href: ROUTES.projects, label: "Projects" },
  { href: ROUTES.assets, label: "Assets" },
];

export function DashboardShell({
  children,
  user: _user,
}: {
  children: React.ReactNode;
  user?: SessionUser | null;
}) {
  return (
    <div className="flex min-h-screen bg-neutral-50">
      <aside className="hidden w-56 shrink-0 border-r border-neutral-200 bg-white md:block">
        <div className="flex h-16 items-center border-b border-neutral-200 px-6">
          <Link href={ROUTES.dashboard} className="text-lg font-semibold text-neutral-900">
            Hawya
          </Link>
        </div>
        <nav className="flex flex-col gap-1 p-3">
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
      </aside>
      <main className="flex-1 px-6 py-8">{children}</main>
    </div>
  );
}
