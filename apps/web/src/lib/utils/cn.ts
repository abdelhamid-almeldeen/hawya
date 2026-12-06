type ClassValue = string | number | false | null | undefined | ClassValue[];

/** Joins truthy class names. Dependency-free alternative to clsx/tailwind-merge. */
export function cn(...values: ClassValue[]): string {
  const out: string[] = [];
  for (const value of values) {
    if (!value) continue;
    if (typeof value === "string" || typeof value === "number") {
      out.push(String(value));
    } else if (Array.isArray(value)) {
      const inner = cn(...value);
      if (inner) out.push(inner);
    }
  }
  return out.join(" ");
}
