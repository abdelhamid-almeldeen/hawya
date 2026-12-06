import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname, "../..");
const SERVER = join(ROOT, "src/server");

function walk(dir: string): string[] {
  const entries = readdirSync(dir);
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...walk(full));
    } else if (full.endsWith(".ts")) {
      files.push(full);
    }
  }
  return files;
}

function importsOf(file: string): string[] {
  const source = readFileSync(file, "utf8");
  return [...source.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1] as string);
}

const DOMAIN_FORBIDDEN = [
  /infrastructure/,
  /@supabase/,
  /(^|\/)next($|\/)/,
  /(^|\/)react($|\/)/,
  /^next$/,
  /^react$/,
];

const APPLICATION_FORBIDDEN = [
  /infrastructure/,
  /@supabase/,
  /(^|\/)next($|\/)/,
  /(^|\/)react($|\/)/,
  /^next$/,
  /^react$/,
];

describe("architecture boundaries", () => {
  it("domain layer has no infrastructure or framework dependencies", () => {
    const files = walk(join(SERVER, "domain"));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      for (const imported of importsOf(file)) {
        const forbidden = DOMAIN_FORBIDDEN.some((pattern) => pattern.test(imported));
        expect(forbidden, `${file} must not import "${imported}"`).toBe(false);
      }
    }
  });

  it("application layer has no infrastructure or framework dependencies", () => {
    const files = walk(join(SERVER, "application"));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      for (const imported of importsOf(file)) {
        const forbidden = APPLICATION_FORBIDDEN.some((pattern) => pattern.test(imported));
        expect(forbidden, `${file} must not import "${imported}"`).toBe(false);
      }
    }
  });
});
