import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/lib/constants/routes";
import { EmptyState } from "./empty-state";

export function NoWorkspaceState({ description }: { description: string }) {
  return (
    <div className="mx-auto max-w-2xl">
      <EmptyState
        title="No active workspace"
        description={description}
        action={
          <Link href={ROUTES.dashboard}>
            <Button>Go to overview</Button>
          </Link>
        }
      />
    </div>
  );
}
