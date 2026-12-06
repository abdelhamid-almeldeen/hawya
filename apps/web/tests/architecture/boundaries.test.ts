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

const FORBIDDEN_PATTERNS = [
  /infrastructure/,
  /@supabase/,
  /(^|\/)next($|\/)/,
  /(^|\/)react($|\/)/,
  /^next$/,
  /^react$/,
  /^sharp$/,
  /^openai$/,
  /@anthropic-ai/,
  /stripe/,
];

describe("architecture boundaries", () => {
  it("domain layer has no infrastructure, framework, or vendor SDK dependencies", () => {
    const files = walk(join(SERVER, "domain"));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      for (const imported of importsOf(file)) {
        const forbidden = FORBIDDEN_PATTERNS.some((pattern) => pattern.test(imported));
        expect(forbidden, `${file} must not import "${imported}"`).toBe(false);
      }
    }
  });

  it("application layer has no infrastructure, framework, or vendor SDK dependencies", () => {
    const files = walk(join(SERVER, "application"));
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      for (const imported of importsOf(file)) {
        const forbidden = FORBIDDEN_PATTERNS.some((pattern) => pattern.test(imported));
        expect(forbidden, `${file} must not import "${imported}"`).toBe(false);
      }
    }
  });

  it("server layers never depend on feature modules or lib utilities", () => {
    const files = walk(SERVER);
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      for (const imported of importsOf(file)) {
        const leaksOutward = /(^|\/)(modules|lib)(\/|$)/.test(imported);
        expect(leaksOutward, `${file} must not import "${imported}"`).toBe(false);
      }
    }
  });

  it("does not install out-of-scope payment, video, or social-publishing SDKs (ADR-0004)", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const deps = new Set([
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.devDependencies ?? {}),
    ]);
    for (const forbidden of ["stripe", "@stripe/stripe-js", "paddle", "fluent-ffmpeg"]) {
      expect(deps.has(forbidden), `Unexpected out-of-scope dependency "${forbidden}"`).toBe(false);
    }
  });
});
