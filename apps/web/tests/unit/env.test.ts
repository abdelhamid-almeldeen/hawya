import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getEnv, hasSupabaseConfig, resetEnvCache } from "../../src/server/config/env";

describe("server environment", () => {
  const original = { ...process.env };

  beforeEach(() => {
    resetEnvCache();
  });

  afterEach(() => {
    process.env = { ...original };
    resetEnvCache();
  });

  it("provides safe defaults for a minimal environment", () => {
    const env = getEnv();
    expect(["development", "test", "production"]).toContain(env.NODE_ENV);
    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(env.STRUCTURED_LOGGING).toBe(false);
  });

  it("rejects an invalid URL", () => {
    process.env.NEXT_PUBLIC_APP_URL = "not-a-url";
    expect(() => getEnv()).toThrow(/Invalid environment/);
  });

  it("parses STRUCTURED_LOGGING as a boolean", () => {
    process.env.STRUCTURED_LOGGING = "true";
    expect(getEnv().STRUCTURED_LOGGING).toBe(true);

    resetEnvCache();
    process.env.STRUCTURED_LOGGING = "false";
    expect(getEnv().STRUCTURED_LOGGING).toBe(false);
  });

  it("rejects invalid STRUCTURED_LOGGING values", () => {
    process.env.STRUCTURED_LOGGING = "definitely-not-bool";
    expect(() => getEnv()).toThrow(/Invalid environment/);
  });

  it("reports Supabase configuration state", () => {
    expect(hasSupabaseConfig()).toBe(false);
  });
});
