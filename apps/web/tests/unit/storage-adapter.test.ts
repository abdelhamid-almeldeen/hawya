import { describe, expect, it } from "vitest";
import {
  InMemoryStorageAdapter,
  verifyLocalStorageSignature,
} from "../../src/server/infrastructure/storage/in-memory";
import {
  assertWorkspaceStoragePath,
  buildWorkspaceStoragePath,
  sanitizeFileName,
} from "../../src/server/infrastructure/storage/path-validation";

const WS_A = "11111111-1111-4111-8111-111111111111";
const WS_B = "22222222-2222-4222-8222-222222222222";
const ASSET_1 = "33333333-3333-4333-8333-333333333333";

describe("storage path validation and InMemoryStorageAdapter", () => {
  it("sanitizes filenames and enforces workspace prefix isolation", () => {
    expect(sanitizeFileName("../../my logo (final).png")).toBe("my-logo-final-.png");
    const built = buildWorkspaceStoragePath(WS_A, ASSET_1, "logo.png");
    expect(built).toBe(`${WS_A}/${ASSET_1}/logo.png`);
    expect(() => assertWorkspaceStoragePath(built, WS_B)).toThrow(/mismatch/);
    expect(() => assertWorkspaceStoragePath("not-a-uuid/a/b.png")).toThrow(/UUID/);
    expect(() => assertWorkspaceStoragePath(`${WS_A}/../secret.png`)).toThrow(/Invalid/);
  });

  it("issues signed upload/read URLs and rejects unsupported content types", async () => {
    const storage = new InMemoryStorageAdapter();
    const path = buildWorkspaceStoragePath(WS_A, ASSET_1, "brand-logo.png");

    await expect(
      storage.createSignedUploadUrl(path, "application/x-msdownload", 300),
    ).rejects.toThrow(/Unsupported/);

    const uploadUrl = await storage.createSignedUploadUrl(path, "image/png", 120);
    const parsed = new URL(uploadUrl, "http://localhost");
    expect(
      verifyLocalStorageSignature({
        action: "upload",
        path: parsed.searchParams.get("path") ?? "",
        contentType: parsed.searchParams.get("contentType") ?? "",
        expiresAtMs: Number(parsed.searchParams.get("expires")),
        signature: parsed.searchParams.get("sig") ?? "",
      }),
    ).toBe(true);

    await storage.putObject(path, new Uint8Array([1, 2, 3]), "image/png");
    const read = await storage.getObject(path);
    expect(Array.from(read.bytes)).toEqual([1, 2, 3]);
    expect(read.contentType).toBe("image/png");

    const readUrl = await storage.createSignedReadUrl(path, 120);
    expect(readUrl).toContain("/api/assets/local-storage?");

    await storage.delete(path);
    await expect(storage.getObject(path)).rejects.toThrow(/not found/i);
  });
});
