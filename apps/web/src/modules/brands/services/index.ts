import { randomUUID } from "node:crypto";
import type { WorkspaceRole } from "@hawya/shared";
import type { BrandKit, CreateBrandKitInput, UpdateBrandKitInput } from "../schemas/index";
import { ForbiddenError, NotFoundError } from "../../../server/domain/errors";
import { canCreateContent } from "../../../server/security/authorization";

export interface BrandKitRepository {
  create(input: { workspaceId: string } & CreateBrandKitInput): Promise<BrandKit>;
  findById(id: string): Promise<BrandKit | null>;
  listByWorkspace(workspaceId: string): Promise<BrandKit[]>;
  update(id: string, input: UpdateBrandKitInput): Promise<BrandKit>;
  delete(id: string): Promise<void>;
}

export class InMemoryBrandKitRepository implements BrandKitRepository {
  private readonly rows = new Map<string, BrandKit>();

  async create(input: { workspaceId: string } & CreateBrandKitInput): Promise<BrandKit> {
    const now = new Date().toISOString();
    const kit: BrandKit = { id: randomUUID(), ...input, createdAt: now, updatedAt: now };
    this.rows.set(kit.id, kit);
    return kit;
  }

  async findById(id: string): Promise<BrandKit | null> {
    return this.rows.get(id) ?? null;
  }

  async listByWorkspace(workspaceId: string): Promise<BrandKit[]> {
    return [...this.rows.values()].filter((kit) => kit.workspaceId === workspaceId);
  }

  async update(id: string, input: UpdateBrandKitInput): Promise<BrandKit> {
    const existing = this.rows.get(id);
    if (!existing) throw new NotFoundError("Brand kit not found", { id });
    const updated: BrandKit = {
      ...existing,
      ...input,
      updatedAt: new Date().toISOString(),
    };
    this.rows.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    this.rows.delete(id);
  }
}

export class BrandKitService {
  constructor(private readonly repository: BrandKitRepository) {}

  private assertWritable(role?: WorkspaceRole): void {
    if (role && !canCreateContent(role)) {
      throw new ForbiddenError("Viewers have read-only access to brand kits");
    }
  }

  async create(
    workspaceId: string,
    input: CreateBrandKitInput,
    role?: WorkspaceRole,
  ): Promise<BrandKit> {
    this.assertWritable(role);
    return this.repository.create({ workspaceId, ...input });
  }

  async get(workspaceId: string, id: string): Promise<BrandKit> {
    const kit = await this.repository.findById(id);
    if (!kit) throw new NotFoundError("Brand kit not found", { id });
    if (kit.workspaceId !== workspaceId) {
      throw new ForbiddenError("Brand kit belongs to another workspace", { id });
    }
    return kit;
  }

  async list(workspaceId: string): Promise<BrandKit[]> {
    return this.repository.listByWorkspace(workspaceId);
  }

  async update(
    workspaceId: string,
    id: string,
    input: UpdateBrandKitInput,
    role?: WorkspaceRole,
  ): Promise<BrandKit> {
    this.assertWritable(role);
    await this.get(workspaceId, id);
    return this.repository.update(id, input);
  }

  async delete(workspaceId: string, id: string, role?: WorkspaceRole): Promise<void> {
    this.assertWritable(role);
    await this.get(workspaceId, id);
    await this.repository.delete(id);
  }
}
