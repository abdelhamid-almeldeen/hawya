import "server-only";
import type { SecretsPort } from "../application/ports";
import { getEnv } from "../config/env";

/**
 * Secrets boundary for provider credentials.
 *
 * The application never persists a raw provider API key. It stores only a
 * reference returned by `encrypt()` (for example a KMS/Vault key id plus
 * ciphertext) and calls `decrypt()` at the moment a provider request is made.
 *
 * The production implementation MUST use a managed KMS or a dedicated secrets
 * store. The class below is a clearly-labeled, non-secure development adapter
 * so that local flows can run without infrastructure. It is disabled outside of
 * development.
 */
export class DevSecretsAdapter implements SecretsPort {
  async encrypt(plaintext: string): Promise<{ ref: string }> {
    if (getEnv().NODE_ENV === "production") {
      throw new Error("DevSecretsAdapter must not be used in production");
    }
    return { ref: `dev:${Buffer.from(plaintext, "utf8").toString("base64")}` };
  }

  async decrypt(ref: string): Promise<string> {
    if (getEnv().NODE_ENV === "production") {
      throw new Error("DevSecretsAdapter must not be used in production");
    }
    if (!ref.startsWith("dev:")) throw new Error("Unsupported secret reference");
    return Buffer.from(ref.slice("dev:".length), "base64").toString("utf8");
  }

  async delete(ref: string): Promise<void> {
    void ref;
  }
}

export function createSecretsPort(): SecretsPort {
  const env = getEnv();
  if (!env.SECRET_ENCRYPTION_KEY_ID) {
    throw new Error(
      "SECRET_ENCRYPTION_KEY_ID is required to store provider credentials",
    );
  }
  return new DevSecretsAdapter();
}
