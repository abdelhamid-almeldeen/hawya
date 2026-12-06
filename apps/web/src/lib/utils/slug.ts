import { slugSchema } from "@hawya/shared";

/** Converts free text into a lowercase kebab-case slug. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 128);
}

export function isSlug(value: string): boolean {
  return slugSchema.safeParse(value).success;
}
