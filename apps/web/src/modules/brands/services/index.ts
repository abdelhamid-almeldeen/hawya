import { randomUUID } from "node:crypto";
import type { BrandKit, CreateBrandKitInput } from "../schemas/index";
import { ForbiddenError, NotFoundError } from "../../../server/domain/errors";

export interface BrandKitRepository {
  create(input: { workspaceId: string } & CreateBrandKitInput): Promise<BrandKit>;
  findById(id: string): Promise<BrandKit | null>;
  listByWorkspace(workspaceId: string): Promise<BrandKit[]>;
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
}

export class BrandKitService {
  constructor(private readonly repository: BrandKitRepository) {}

  async create(workspaceId: string, input: CreateBrandKitInput): Promise<BrandKit> {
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
}
