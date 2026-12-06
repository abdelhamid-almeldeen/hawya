import { NextRequest } from "next/server";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorCodes } from "@hawya/shared";
import { GET as healthGet } from "../../src/app/api/health/route";
import { POST as uploadUrlPost } from "../../src/app/api/assets/upload-url/route";
import { GET as assetsGet, POST as assetsPost } from "../../src/app/api/assets/route";
import { DELETE as assetDelete } from "../../src/app/api/assets/[id]/route";
import { POST as generationsPost } from "../../src/app/api/generations/route";
import { POST as reconcilePost } from "../../src/app/api/generations/[id]/reconcile/route";
import { POST as retryPost } from "../../src/app/api/generations/[id]/retry/route";
import { POST as exportPost } from "../../src/app/api/export/route";
import { StubAuthService } from "../../src/modules/auth/services";
import { createServerContainer } from "../../src/lib/server/container";

let currentUser: { id: string; email: string; fullName: string | null } | null = null;
let currentWorkspaceId: string | null = null;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      if (name === "hawya_dev_session" && currentUser) {
        return { value: JSON.stringify(currentUser) };
      }
      if (name === "hawya_workspace_id" && currentWorkspaceId) {
        return { value: currentWorkspaceId };
      }
      return undefined;
    },
    set: () => {},
    delete: () => {},
    getAll: () => [],
  }),
}));

describe("HTTP API Route Boundaries (Seam 2)", () => {
  beforeEach(() => {
    currentUser = null;
    currentWorkspaceId = null;
    delete (globalThis as { __hawyaDevStores?: unknown }).__hawyaDevStores;
    delete (globalThis as { __hawyaGenerationLimiter?: unknown }).__hawyaGenerationLimiter;
  });

  it("health route returns ok without Supabase configured", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
  });

  it("rejects unauthenticated requests with 401 and invalid payloads with 400", async () => {
    const unauthRes = await assetsGet(new NextRequest("http://localhost:3000/api/assets"));
    expect(unauthRes.status).toBe(401);

    const auth = new StubAuthService();
    const signed = await auth.signUp({
      email: "api-owner@example.com",
      password: "password123",
      fullName: "API Owner",
    });
    currentUser = signed.user;
    const container = createServerContainer();
    const ws = await container.workspaces.create(currentUser!.id, { name: "API Studio" });
    currentWorkspaceId = ws.id;

    const badUpload = await uploadUrlPost(
      new NextRequest("http://localhost:3000/api/assets/upload-url", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fileName: "malware.exe",
          contentType: "application/x-msdownload",
          byteSize: 100,
          kind: "logo",
        }),
      }),
    );
    expect(badUpload.status).toBe(400);
    const badBody = await badUpload.json();
    expect(badBody.error.code).toBe(ErrorCodes.Validation);
  });

  it("handles upload -> generation -> export binary stream end-to-end through HTTP routes", async () => {
    const auth = new StubAuthService();
    const signed = await auth.signUp({
      email: "studio@example.com",
      password: "password123",
      fullName: "Studio Owner",
    });
    currentUser = signed.user;

    const container = createServerContainer();
    const ws = await container.workspaces.create(currentUser!.id, { name: "Studio WS" });
    currentWorkspaceId = ws.id;

    // 1. Presign + upload + finalize asset
    const pngBytes = new Uint8Array(
      await sharp({
        create: { width: 32, height: 32, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } },
      })
        .png()
        .toBuffer(),
    );

    const presignRes = await uploadUrlPost(
      new NextRequest("http://localhost:3000/api/assets/upload-url", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fileName: "logo.png",
          contentType: "image/png",
          byteSize: pngBytes.byteLength,
          kind: "logo",
        }),
      }),
    );
    expect(presignRes.status).toBe(200);
    const presign = (await presignRes.json()) as {
      assetId: string;
      storagePath: string;
      uploadUrl: string;
    };
    await container.storage.putObject(presign.storagePath, pngBytes, "image/png");

    const finalizeRes = await assetsPost(
      new NextRequest("http://localhost:3000/api/assets", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: presign.assetId,
          storagePath: presign.storagePath,
          fileName: "logo.png",
          contentType: "image/png",
          byteSize: pngBytes.byteLength,
          kind: "logo",
        }),
      }),
    );
    expect(finalizeRes.status).toBe(201);

    // 2. Register local provider + project + trigger generation
    const conn = await container.providerManagement.createWithApiKey(
      { workspaceId: ws.id, actorId: currentUser!.id, role: "owner" },
      {
        provider: "other",
        label: "Local",
        apiKey: "sk-local-1234",
        capabilities: ["image_generation", "text", "image_editing"],
      },
    );
    const project = await container.projects.create(
      ws.id,
      currentUser!.id,
      { name: "HTTP Project", brandKitId: null, briefId: null },
      "owner",
    );

    // Text capability is handled cleanly (201 succeeded)
    const textGenRes = await generationsPost(
      new NextRequest("http://localhost:3000/api/generations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          providerConnectionId: conn.id,
          capability: "text",
          prompt: "Write a short tagline",
        }),
      }),
    );
    expect(textGenRes.status).toBe(201);
    const textGenData = (await textGenRes.json()) as { generation: { status: string } };
    expect(textGenData.generation.status).toBe("succeeded");

    // Unhandled capability (image_editing) must return 400 validation error, never 500
    const unsupportedGenRes = await generationsPost(
      new NextRequest("http://localhost:3000/api/generations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          providerConnectionId: conn.id,
          capability: "image_editing",
          prompt: "Edit backdrop",
        }),
      }),
    );
    expect(unsupportedGenRes.status).toBe(400);

    const genRes = await generationsPost(
      new NextRequest("http://localhost:3000/api/generations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          providerConnectionId: conn.id,
          capability: "image_generation",
          prompt: "Minimal product backdrop",
        }),
      }),
    );
    expect(genRes.status).toBe(201);
    const genData = (await genRes.json()) as {
      generation: { id: string; status: string; outputAssetIds: string[] };
    };
    expect(genData.generation.status).toBe("succeeded");

    // Reconcile / retry on succeeded generation must return 409 Conflict (not 500!)
    const badReconcile = await reconcilePost(
      new NextRequest(`http://localhost:3000/api/generations/${genData.generation.id}/reconcile`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: genData.generation.id }) },
    );
    expect(badReconcile.status).toBe(409);

    const badRetry = await retryPost(
      new NextRequest(`http://localhost:3000/api/generations/${genData.generation.id}/retry`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: genData.generation.id }) },
    );
    expect(badRetry.status).toBe(409);

    // 3. Save version + export exact platform dimensions via POST /api/export
    const version = await container.designVersions.saveVersion(
      ws.id,
      currentUser!.id,
      {
        projectId: project.id,
        backgroundAssetId: genData.generation.outputAssetIds[0] ?? null,
        aspectRatio: "1:1",
        layers: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            type: "text",
            content: "Ready for Launch",
            assetId: null,
            position: { x: 0.06, y: 0.1 },
            size: { width: 0.88, height: 0.12 },
            zIndex: 2,
            style: { color: "#111827" },
          },
        ],
      },
      "owner",
    );

    const exportRes = await exportPost(
      new NextRequest("http://localhost:3000/api/export", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          designVersionId: version.id,
          platform: "instagram_story",
          format: "png",
        }),
      }),
    );
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers.get("Content-Type")).toBe("image/png");
    expect(exportRes.headers.get("X-Export-Dimensions")).toBe("1080x1920");

    const exportedBuf = Buffer.from(await exportRes.arrayBuffer());
    const meta = await sharp(exportedBuf).metadata();
    expect(meta.width).toBe(1080);
    expect(meta.height).toBe(1920);

    // 4. Delete uploaded logo asset cleanly
    const delRes = await assetDelete(
      new NextRequest(`http://localhost:3000/api/assets/${presign.assetId}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: presign.assetId }) },
    );
    expect(delRes.status).toBe(200);
  });
});
