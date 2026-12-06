import { NextResponse, type NextRequest } from "next/server";
import { PLATFORM_DIMENSIONS } from "@hawya/shared";
import { AppError } from "@/lib/errors/app-error";
import { toErrorResponse } from "@/lib/errors/http";
import { ExportDesignVersionRequestSchema } from "@/modules/assets/schemas";
import { requireWorkspaceContext } from "@/lib/server/auth-context";
import { CompositionService } from "@/server/application/composition.service";
import type { FontFaceAsset, ResolvedRenderAsset } from "@/server/application/ports";
import { createServerContainer, getExportRateLimiter } from "@/lib/server/container";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body: unknown = await request.json();
    const parsed = ExportDesignVersionRequestSchema.parse(body);
    const ctx = await requireWorkspaceContext();

    if (!getExportRateLimiter().check(`export:${ctx.workspace.id}`).allowed) {
      throw AppError.rateLimited("Export rate limit exceeded. Please try again shortly.");
    }

    const container = createServerContainer();
    const version = await container.designVersions.get(ctx.workspace.id, parsed.designVersionId);
    const project = await container.projects.get(ctx.workspace.id, version.projectId);
    const brandKit = project.brandKitId
      ? await container.brandKits.get(ctx.workspace.id, project.brandKitId).catch(() => null)
      : null;

    const composition = new CompositionService();
    const boxes = composition.computeLayout(
      version.composition.aspectRatio,
      version.composition.layers,
    );

    const assetIds = new Set<string>();
    if (version.composition.backgroundAssetId) {
      assetIds.add(version.composition.backgroundAssetId);
    }
    for (const layer of version.composition.layers) {
      if (layer.assetId) assetIds.add(layer.assetId);
    }

    const assets = new Map<string, ResolvedRenderAsset>();
    await Promise.all(
      [...assetIds].map(async (assetId) => {
        const meta = await container.brandAssets.get(ctx.workspace.id, assetId);
        const obj = await container.storage.getObject(meta.storagePath);
        assets.set(assetId, obj);
      }),
    );

    const fontAssets: FontFaceAsset[] = [];
    const fontRefs: Array<{ assetId: string | null | undefined; family: string | undefined }> = [
      { assetId: brandKit?.headingFontAssetId, family: brandKit?.headingFont },
      { assetId: brandKit?.bodyFontAssetId, family: brandKit?.bodyFont },
    ];
    for (const ref of fontRefs) {
      if (!ref.assetId || !ref.family) continue;
      const meta = await container.brandAssets.get(ctx.workspace.id, ref.assetId).catch(() => null);
      if (!meta) continue;
      const obj = await container.storage.getObject(meta.storagePath).catch(() => null);
      if (obj) {
        fontAssets.push({ family: ref.family, bytes: obj.bytes, contentType: meta.contentType });
      }
    }

    const dims = PLATFORM_DIMENSIONS[parsed.platform];
    const rendered = await container.renderer.render({
      document: version.composition,
      boxes,
      targetWidth: dims.width,
      targetHeight: dims.height,
      format: parsed.format,
      assets,
      fontAssets,
      backgroundColor: brandKit?.secondaryColor ?? "#FFFFFF",
      headingFont: brandKit?.headingFont,
      bodyFont: brandKit?.bodyFont,
    });

    await container.audit.record({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: "design.exported",
      targetType: "design_version",
      targetId: version.id,
      metadata: {
        projectId: project.id,
        platform: parsed.platform,
        format: parsed.format,
        width: rendered.width,
        height: rendered.height,
      },
    });

    const safeSlug =
      project.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "hawya-design";
    const fileName = `${safeSlug}-v${version.version}-${parsed.platform}.${parsed.format}`;

    return new NextResponse(Buffer.from(rendered.bytes), {
      status: 200,
      headers: {
        "Content-Type": rendered.contentType,
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
        "X-Export-Dimensions": `${rendered.width}x${rendered.height}`,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
