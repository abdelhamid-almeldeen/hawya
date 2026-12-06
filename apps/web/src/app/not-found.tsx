import Link from "next/link";
import { ROUTES } from "../lib/constants/routes";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-sm font-medium text-neutral-500">404</p>
      <h1 className="text-2xl font-semibold text-neutral-900">Page not found</h1>
      <p className="max-w-sm text-sm text-neutral-500">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        href={ROUTES.home}
        className="mt-2 rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
      >
        Back to home
      </Link>
    </div>
  );
}
