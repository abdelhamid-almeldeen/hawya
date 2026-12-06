import { randomUUID } from "node:crypto";
import { ASPECT_RATIO_DIMENSIONS, type WorkspaceRole } from "@hawya/shared";
import { CompositionService } from "../../../server/application/composition.service";
import { ForbiddenError, NotFoundError } from "../../../server/domain/errors";
import { canCreateContent } from "../../../server/security/authorization";
import type {
  CompositionDocument,
  DesignVersion,
  SaveDesignVersionInput,
} from "../schemas/index";

export { CompositionService };
export type { ComputedBox } from "../../../server/application/composition.service";

export interface DesignVersionRepository {
  createNextVersion(input: {
    workspaceId: string;
    projectId: string;
    backgroundAssetId: string | null;
    composition: CompositionDocument;
    createdBy: string | null;
  }): Promise<DesignVersion>;
  findById(id: string): Promise<DesignVersion | null>;
  listByProject(workspaceId: string, projectId: string): Promise<DesignVersion[]>;
}

export class InMemoryDesignVersionRepository implements DesignVersionRepository {
  private readonly rows = new Map<string, DesignVersion>();

  async createNextVersion(input: {
    workspaceId: string;
    projectId: string;
    backgroundAssetId: string | null;
    composition: CompositionDocument;
    createdBy: string | null;
  }): Promise<DesignVersion> {
    const existing = await this.listByProject(input.workspaceId, input.projectId);
    const nextVersion = existing.reduce((max, item) => Math.max(max, item.version), 0) + 1;
    const id = randomUUID();
    const record: DesignVersion = {
      id,
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      backgroundAssetId: input.backgroundAssetId,
      composition: { ...input.composition, id, version: nextVersion },
      version: nextVersion,
      createdBy: input.createdBy,
      createdAt: new Date().toISOString(),
    };
    this.rows.set(record.id, record);
    return record;
  }

  async findById(id: string): Promise<DesignVersion | null> {
    return this.rows.get(id) ?? null;
  }

  async listByProject(workspaceId: string, projectId: string): Promise<DesignVersion[]> {
    return [...this.rows.values()]
      .filter((row) => row.workspaceId === workspaceId && row.projectId === projectId)
      .sort((a, b) => b.version - a.version);
  }
}

export class DesignVersionService {
  private readonly composition = new CompositionService();

  constructor(private readonly repository: DesignVersionRepository) {}

  private assertWritable(role?: WorkspaceRole): void {
    if (role && !canCreateContent(role)) {
      throw new ForbiddenError("Viewers have read-only access to design versions");
    }
  }

  async saveVersion(
    workspaceId: string,
    userId: string | null,
    input: SaveDesignVersionInput,
    role?: WorkspaceRole,
  ): Promise<DesignVersion> {
    this.assertWritable(role);
    this.composition.validateLayers(input.layers);
    const dims = ASPECT_RATIO_DIMENSIONS[input.aspectRatio];

    const document: CompositionDocument = {
      id: randomUUID(),
      workspaceId,
      projectId: input.projectId,
      backgroundAssetId: input.backgroundAssetId,
      aspectRatio: input.aspectRatio,
      width: dims.width,
      height: dims.height,
      layers: input.layers,
      version: 1,
    };

    return this.repository.createNextVersion({
      workspaceId,
      projectId: input.projectId,
      backgroundAssetId: input.backgroundAssetId,
      composition: document,
      createdBy: userId,
    });
  }

  async get(workspaceId: string, id: string): Promise<DesignVersion> {
    const version = await this.repository.findById(id);
    if (!version) throw new NotFoundError("Design version not found", { id });
    if (version.workspaceId !== workspaceId) {
      throw new ForbiddenError("Design version belongs to another workspace", { id });
    }
    return version;
  }

  async listByProject(workspaceId: string, projectId: string): Promise<DesignVersion[]> {
    return this.repository.listByProject(workspaceId, projectId);
  }

  async restoreVersion(
    workspaceId: string,
    userId: string | null,
    versionId: string,
    role?: WorkspaceRole,
  ): Promise<DesignVersion> {
    this.assertWritable(role);
    const target = await this.get(workspaceId, versionId);
    return this.saveVersion(
      workspaceId,
      userId,
      {
        projectId: target.projectId,
        backgroundAssetId: target.backgroundAssetId,
        aspectRatio: target.composition.aspectRatio,
        layers: target.composition.layers,
      },
      role,
    );
  }
}
