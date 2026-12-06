import type { ReactNode } from "react";
import { cn } from "../../lib/utils/cn";

export interface ErrorStateProps {
  title?: string;
  message: string;
  retry?: ReactNode;
  className?: string;
}

export function ErrorState({
  title = "Something went wrong",
  message,
  retry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-red-200 bg-red-50 px-6 py-12 text-center",
        className,
      )}
    >
      <h3 className="text-sm font-medium text-red-900">{title}</h3>
      <p className="max-w-sm text-sm text-red-700">{message}</p>
      {retry}
    </div>
  );
}
