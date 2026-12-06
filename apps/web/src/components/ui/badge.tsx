import type { HTMLAttributes } from "react";
import { cn } from "../../lib/utils/cn";

export type BadgeVariant = "default" | "success" | "warning" | "error" | "muted";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  default: "bg-neutral-100 text-neutral-800",
  success: "bg-green-100 text-green-800",
  warning: "bg-amber-100 text-amber-800",
  error: "bg-red-100 text-red-800",
  muted: "bg-neutral-50 text-neutral-500",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
