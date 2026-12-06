import Link from "next/link";
import { ROUTES } from "../../lib/constants/routes";

const NAV_ITEMS = [
  { href: ROUTES.brands, label: "Brands" },
  { href: ROUTES.briefs, label: "Briefs" },
  { href: ROUTES.projects, label: "Projects" },
  { href: ROUTES.assets, label: "Assets" },
];

export function MarketingNav() {
  return (
    <header className="border-b border-neutral-200 bg-white">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href={ROUTES.home} className="text-lg font-semibold text-neutral-900">
          Hawya
        </Link>
        <div className="flex items-center gap-6">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm text-neutral-600 hover:text-neutral-900"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}
