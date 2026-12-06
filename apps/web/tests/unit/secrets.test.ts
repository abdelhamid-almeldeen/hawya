import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetEnvCache } from "../../src/server/config/env";
import {
  AesGcmSecretsAdapter,
  createSecretsPort,
  DevSecretsAdapter,
} from "../../src/server/security/secrets";

describe("Secrets boundary", () => {
  const original = { ...process.env };

  beforeEach(() => {
    resetEnvCache();
  });

  afterEach(() => {
    process.env = { ...original };
    resetEnvCache();
  });

  it("encrypts and decrypts round-trip with distinct nonces", async () => {
    const secrets = new AesGcmSecretsAdapter("key-v1", "test-master-secret-material");
    const first = await secrets.encrypt("sk-live-super-secret-123456");
    const second = await secrets.encrypt("sk-live-super-secret-123456");

    expect(first.ref).toMatch(/^enc:v1:key-v1:/);
    expect(first.ref).not.toContain("sk-live");
    expect(first.ref).not.toBe(second.ref);
    expect(await secrets.decrypt(first.ref)).toBe("sk-live-super-secret-123456");
    expect(await secrets.decrypt(second.ref)).toBe("sk-live-super-secret-123456");
  });

  it("rejects tampered ciphertexts or auth tags", async () => {
    const secrets = new AesGcmSecretsAdapter("key-v1", "test-master-secret-material");
    const { ref } = await secrets.encrypt("sk-live-super-secret-123456");
    const parts = ref.split(":");
    const last = parts[parts.length - 1] ?? "";
    parts[parts.length - 1] = `${last.slice(0, -2)}AA`;
    await expect(secrets.decrypt(parts.join(":"))).rejects.toThrow();
  });

  it("fails fast in production when encryption configuration is missing and blocks DevSecretsAdapter", async () => {
    process.env = {
      ...original,
      NODE_ENV: "production",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-not-an-encryption-key",
    };
    delete process.env.SECRET_ENCRYPTION_KEY_ID;
    delete process.env.SECRET_ENCRYPTION_MASTER_KEY;
    resetEnvCache();

    expect(() => createSecretsPort()).toThrow(/SECRET_ENCRYPTION_KEY_ID/);

    process.env.SECRET_ENCRYPTION_KEY_ID = "prod-kms-key";
    resetEnvCache();
    expect(() => createSecretsPort()).toThrow(/SECRET_ENCRYPTION_MASTER_KEY/);

    const dev = new DevSecretsAdapter();
    await expect(dev.encrypt("sk-123")).rejects.toThrow(/must not be used in production/);
  });

  it("selects AesGcmSecretsAdapter in production when encryption env vars are configured", async () => {
    process.env = {
      ...original,
      NODE_ENV: "production",
      SECRET_ENCRYPTION_KEY_ID: "prod-kms-key",
      SECRET_ENCRYPTION_MASTER_KEY: "super-strong-prod-master-key-32b",
    };
    resetEnvCache();

    const port = createSecretsPort();
    expect(port).toBeInstanceOf(AesGcmSecretsAdapter);
    const { ref } = await port.encrypt("sk-prod-key");
    expect(await port.decrypt(ref)).toBe("sk-prod-key");
  });
});
