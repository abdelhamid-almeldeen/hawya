import { randomUUID } from "node:crypto";
import type { Capability } from "@hawya/shared";
import type { ProviderConnection, RegisterConnectionInput } from "../schemas/index";
import { ForbiddenError, NotFoundError } from "../../../server/domain/errors";

export interface ProviderConnectionRepository {
  create(input: { workspaceId: string } & RegisterConnectionInput): Promise<ProviderConnection>;
  findById(id: string): Promise<ProviderConnection | null>;
  listByWorkspace(workspaceId: string): Promise<ProviderConnection[]>;
}

export class InMemoryProviderConnectionRepository implements ProviderConnectionRepository {
  private readonly rows = new Map<string, ProviderConnection>();

  async create(input: { workspaceId: string } & RegisterConnectionInput): Promise<ProviderConnection> {
    const now = new Date().toISOString();
    const connection: ProviderConnection = {
      id: randomUUID(),
      ...input,
      model: input.model ?? null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(connection.id, connection);
    return connection;
  }

  async findById(id: string): Promise<ProviderConnection | null> {
    return this.rows.get(id) ?? null;
  }

  async listByWorkspace(workspaceId: string): Promise<ProviderConnection[]> {
    return [...this.rows.values()].filter((connection) => connection.workspaceId === workspaceId);
  }
}

export class ProviderConnectionService {
  constructor(private readonly repository: ProviderConnectionRepository) {}

  /**
   * Registers a provider connection.
   *
   * `secretRef` must be a reference to an encrypted secret, never a raw key.
   * The service rejects empty capability sets so a connection cannot be created
   * in a state that is guaranteed to fail.
   */
  async register(workspaceId: string, input: RegisterConnectionInput): Promise<ProviderConnection> {
    if (input.capabilities.length === 0) {
      throw new ForbiddenError("A provider connection must declare at least one capability");
    }
    return this.repository.create({ workspaceId, ...input });
  }

  async get(workspaceId: string, id: string): Promise<ProviderConnection> {
    const connection = await this.repository.findById(id);
    if (!connection) throw new NotFoundError("Provider connection not found", { id });
    if (connection.workspaceId !== workspaceId) {
      throw new ForbiddenError("Provider connection belongs to another workspace", { id });
    }
    return connection;
  }

  assertCapability(connection: ProviderConnection, capability: Capability): void {
    if (!connection.isActive) {
      throw new ForbiddenError(`Provider connection "${connection.label}" is disabled`);
    }
    if (!connection.capabilities.includes(capability)) {
      throw new ForbiddenError(
        `Provider connection "${connection.label}" does not support ${capability}`,
      );
    }
  }
}
