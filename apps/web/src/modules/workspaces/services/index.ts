import { randomUUID } from "node:crypto";
import type { CreateWorkspaceInput, Workspace } from "../schemas/index";
import { slugify } from "../../../lib/utils/slug";
import { ConflictError, NotFoundError } from "../../../server/domain/errors";

export interface WorkspaceRepository {
  create(input: { ownerId: string; name: string; slug: string }): Promise<Workspace>;
  findBySlug(slug: string): Promise<Workspace | null>;
  findById(id: string): Promise<Workspace | null>;
  listByOwner(ownerId: string): Promise<Workspace[]>;
}

/** Repository backed by process memory. For tests and local development. */
export class InMemoryWorkspaceRepository implements WorkspaceRepository {
  private readonly rows = new Map<string, Workspace>();

  async create(input: { ownerId: string; name: string; slug: string }): Promise<Workspace> {
    const now = new Date().toISOString();
    const workspace: Workspace = { id: randomUUID(), ...input, createdAt: now, updatedAt: now };
    this.rows.set(workspace.id, workspace);
    return workspace;
  }

  async findBySlug(slug: string): Promise<Workspace | null> {
    for (const workspace of this.rows.values()) {
      if (workspace.slug === slug) return workspace;
    }
    return null;
  }

  async findById(id: string): Promise<Workspace | null> {
    return this.rows.get(id) ?? null;
  }

  async listByOwner(ownerId: string): Promise<Workspace[]> {
    return [...this.rows.values()].filter((workspace) => workspace.ownerId === ownerId);
  }
}

export class WorkspaceService {
  constructor(private readonly repository: WorkspaceRepository) {}

  async create(ownerId: string, input: CreateWorkspaceInput): Promise<Workspace> {
    const slug = input.slug ?? slugify(input.name);
    const existing = await this.repository.findBySlug(slug);
    if (existing) {
      throw new ConflictError(`Workspace slug "${slug}" is already taken`, { slug });
    }
    return this.repository.create({ ownerId, name: input.name, slug });
  }

  async get(ownerId: string, id: string): Promise<Workspace> {
    const workspace = await this.repository.findById(id);
    if (!workspace) throw new NotFoundError("Workspace not found", { id });
    if (workspace.ownerId !== ownerId) {
      throw new NotFoundError("Workspace not found", { id });
    }
    return workspace;
  }
}
