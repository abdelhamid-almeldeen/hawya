import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { SecretsPort } from "../application/ports";
import { getEnv } from "../config/env";
import { ValidationError } from "../domain/errors";

const ENVELOPE_PREFIX = "enc:v1:";

function deriveAes256Key(keyId: string, masterKey: string): Buffer {
  return createHash("sha256").update(`${keyId}:${masterKey}`).digest();
}

/**
 * Authenticated symmetric envelope encryption adapter (AES-256-GCM).
 *
 * Produces self-contained refs `enc:v1:<keyId>:<ivB64Url>:<tagB64Url>:<cipherB64Url>`
 * without embedding raw secrets. Key material is derived from the configured
 * `SECRET_ENCRYPTION_KEY_ID` and `SECRET_ENCRYPTION_MASTER_KEY`.
 */
export class AesGcmSecretsAdapter implements SecretsPort {
  private readonly key: Buffer;

  constructor(
    private readonly keyId: string,
    masterKey: string,
  ) {
    if (!keyId.trim() || keyId.includes(":")) {
      throw new Error("SECRET_ENCRYPTION_KEY_ID must be non-empty and must not contain ':'");
    }
    if (!masterKey.trim()) {
      throw new Error("SECRET_ENCRYPTION_MASTER_KEY must be non-empty");
    }
    this.key = deriveAes256Key(keyId, masterKey);
  }

  async encrypt(plaintext: string): Promise<{ ref: string }> {
    if (!plaintext) {
      throw new ValidationError("Secret plaintext must not be empty");
    }
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    const ref = [
      "enc",
      "v1",
      this.keyId,
      iv.toString("base64url"),
      tag.toString("base64url"),
      ciphertext.toString("base64url"),
    ].join(":");
    return { ref };
  }

  async decrypt(ref: string): Promise<string> {
    if (!ref.startsWith(ENVELOPE_PREFIX)) {
      throw new Error("Unsupported secret reference format");
    }
    const parts = ref.split(":");
    if (parts.length !== 6) {
      throw new Error("Malformed encrypted secret reference");
    }
    const [, , keyId, ivB64, tagB64, cipherB64] = parts;
    if (keyId !== this.keyId || !ivB64 || !tagB64 || !cipherB64) {
      throw new Error("Secret key id mismatch or missing envelope segment");
    }

    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const ciphertext = Buffer.from(cipherB64, "base64url");

    const decipher = createDecipheriv("aes-256-gcm", this.key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plaintext.toString("utf8");
  }

  async delete(ref: string): Promise<void> {
    void ref;
  }
}

/**
 * Non-secure development adapter for local testing without encryption keys.
 * Strictly blocked in production.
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
  if (env.NODE_ENV === "production") {
    if (!env.SECRET_ENCRYPTION_KEY_ID) {
      throw new Error(
        "SECRET_ENCRYPTION_KEY_ID is required to store provider credentials in production",
      );
    }
    const masterKey = env.SECRET_ENCRYPTION_MASTER_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
    if (!masterKey) {
      throw new Error(
        "SECRET_ENCRYPTION_MASTER_KEY is required to encrypt provider credentials in production",
      );
    }
    return new AesGcmSecretsAdapter(env.SECRET_ENCRYPTION_KEY_ID, masterKey);
  }

  if (env.SECRET_ENCRYPTION_KEY_ID) {
    const masterKey = env.SECRET_ENCRYPTION_MASTER_KEY ?? "hawya-local-dev-master-key";
    return new AesGcmSecretsAdapter(env.SECRET_ENCRYPTION_KEY_ID, masterKey);
  }

  return new DevSecretsAdapter();
}
