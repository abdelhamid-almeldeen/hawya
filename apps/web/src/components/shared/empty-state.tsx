import type { ReactNode } from "react";
import { cn } from "../../lib/utils/cn";

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-neutral-300 px-6 py-12 text-center",
        className,
      )}
    >
      <h3 className="text-sm font-medium text-neutral-900">{title}</h3>
      {description ? <p className="max-w-sm text-sm text-neutral-500">{description}</p> : null}
      {action}
    </div>
  );
}
