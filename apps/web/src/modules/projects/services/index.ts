import { randomUUID } from "node:crypto";
import type { ProjectStatus } from "@hawya/shared";
import type { CreateProjectInput, Project } from "../schemas/index";
import { ForbiddenError, NotFoundError } from "../../../server/domain/errors";

export interface ProjectRepository {
  create(input: { workspaceId: string; createdBy: string | null } & CreateProjectInput): Promise<Project>;
  findById(id: string): Promise<Project | null>;
  listByWorkspace(workspaceId: string): Promise<Project[]>;
  updateStatus(id: string, status: ProjectStatus): Promise<Project>;
}

export class InMemoryProjectRepository implements ProjectRepository {
  private readonly rows = new Map<string, Project>();

  async create(input: { workspaceId: string; createdBy: string | null } & CreateProjectInput): Promise<Project> {
    const now = new Date().toISOString();
    const project: Project = {
      id: randomUUID(),
      ...input,
      status: "draft",
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(project.id, project);
    return project;
  }

  async findById(id: string): Promise<Project | null> {
    return this.rows.get(id) ?? null;
  }

  async listByWorkspace(workspaceId: string): Promise<Project[]> {
    return [...this.rows.values()].filter((project) => project.workspaceId === workspaceId);
  }

  async updateStatus(id: string, status: ProjectStatus): Promise<Project> {
    const project = this.rows.get(id);
    if (!project) throw new NotFoundError("Project not found", { id });
    const updated: Project = { ...project, status, updatedAt: new Date().toISOString() };
    this.rows.set(id, updated);
    return updated;
  }
}

const ALLOWED_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  draft: ["in_progress"],
  in_progress: ["ready", "archived"],
  ready: ["in_progress", "archived"],
  archived: [],
};

export class ProjectService {
  constructor(private readonly repository: ProjectRepository) {}

  async create(
    workspaceId: string,
    createdBy: string | null,
    input: CreateProjectInput,
  ): Promise<Project> {
    return this.repository.create({ workspaceId, createdBy, ...input });
  }

  async get(workspaceId: string, id: string): Promise<Project> {
    const project = await this.repository.findById(id);
    if (!project) throw new NotFoundError("Project not found", { id });
    if (project.workspaceId !== workspaceId) {
      throw new ForbiddenError("Project belongs to another workspace", { id });
    }
    return project;
  }

  async updateStatus(workspaceId: string, id: string, status: ProjectStatus): Promise<Project> {
    const project = await this.get(workspaceId, id);
    const allowed = ALLOWED_TRANSITIONS[project.status] ?? [];
    if (!allowed.includes(status)) {
      throw new ForbiddenError(
        `Cannot transition project from ${project.status} to ${status}`,
        { from: project.status, to: status },
      );
    }
    return this.repository.updateStatus(id, status);
  }
}
