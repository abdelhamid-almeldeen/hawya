import { randomUUID } from "node:crypto";
import type { WorkspaceRole } from "@hawya/shared";
import type { CreateWorkspaceInput, UpdateWorkspaceInput, Workspace } from "../schemas/index";
import { slugify } from "../../../lib/utils/slug";
import { ConflictError, ForbiddenError, NotFoundError } from "../../../server/domain/errors";
import type { WorkspaceAuthorization } from "../../../server/security/authorization";

export type WorkspaceMembership = {
  workspace: Workspace;
  role: WorkspaceRole;
};

export interface WorkspaceRepository {
  create(input: { ownerId: string; name: string; slug: string }): Promise<Workspace>;
  findBySlug(slug: string): Promise<Workspace | null>;
  findById(id: string): Promise<Workspace | null>;
  listByOwner(ownerId: string): Promise<Workspace[]>;
  listByUser(userId: string): Promise<WorkspaceMembership[]>;
  getMemberRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null>;
  update(id: string, patch: UpdateWorkspaceInput): Promise<Workspace>;
  delete(id: string): Promise<void>;
}

/** Repository backed by process memory. For tests and local development. */
export class InMemoryWorkspaceRepository implements WorkspaceRepository {
  private readonly rows = new Map<string, Workspace>();
  private readonly members = new Map<string, WorkspaceRole>();

  private memberKey(workspaceId: string, userId: string): string {
    return `${workspaceId}:${userId}`;
  }

  addMember(workspaceId: string, userId: string, role: WorkspaceRole): void {
    this.members.set(this.memberKey(workspaceId, userId), role);
  }

  async create(input: { ownerId: string; name: string; slug: string }): Promise<Workspace> {
    const now = new Date().toISOString();
    const workspace: Workspace = { id: randomUUID(), ...input, createdAt: now, updatedAt: now };
    this.rows.set(workspace.id, workspace);
    this.members.set(this.memberKey(workspace.id, input.ownerId), "owner");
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

  async listByUser(userId: string): Promise<WorkspaceMembership[]> {
    const memberships: WorkspaceMembership[] = [];
    for (const workspace of this.rows.values()) {
      const role = this.members.get(this.memberKey(workspace.id, userId));
      if (role) {
        memberships.push({ workspace, role });
      }
    }
    return memberships;
  }

  async getMemberRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null> {
    return this.members.get(this.memberKey(workspaceId, userId)) ?? null;
  }

  async update(id: string, patch: UpdateWorkspaceInput): Promise<Workspace> {
    const existing = this.rows.get(id);
    if (!existing) throw new NotFoundError("Workspace not found", { id });
    const updated: Workspace = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.rows.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    this.rows.delete(id);
    for (const key of this.members.keys()) {
      if (key.startsWith(`${id}:`)) {
        this.members.delete(key);
      }
    }
  }
}

export class WorkspaceService {
  constructor(private readonly repository: WorkspaceRepository) {}

  async create(ownerId: string, input: CreateWorkspaceInput): Promise<Workspace> {
    const slug = input.slug ?? slugify(input.name);
    if (!slug) {
      throw new ConflictError("Workspace slug cannot be empty");
    }
    const existing = await this.repository.findBySlug(slug);
    if (existing) {
      throw new ConflictError(`Workspace slug "${slug}" is already taken`, { slug });
    }
    return this.repository.create({ ownerId, name: input.name, slug });
  }

  async get(userId: string, id: string): Promise<Workspace> {
    const workspace = await this.repository.findById(id);
    if (!workspace) throw new NotFoundError("Workspace not found", { id });
    const role = await this.repository.getMemberRole(id, userId);
    if (!role && workspace.ownerId !== userId) {
      throw new NotFoundError("Workspace not found", { id });
    }
    return workspace;
  }

  async listForUser(userId: string): Promise<WorkspaceMembership[]> {
    return this.repository.listByUser(userId);
  }

  async authorize(workspaceId: string, userId: string): Promise<WorkspaceAuthorization> {
    const role = await this.repository.getMemberRole(workspaceId, userId);
    if (!role) {
      throw new ForbiddenError("You are not a member of this workspace", { workspaceId });
    }
    return { workspaceId, userId, role };
  }
}
