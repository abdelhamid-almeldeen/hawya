import { randomUUID } from "node:crypto";
import type { Capability, WorkspaceRole } from "@hawya/shared";
import type {
  AuditPort,
  ConnectionValidationResult,
  ProviderConnectionRepository,
  SecretsPort,
} from "@/server/application/ports";
import { ForbiddenError, NotFoundError } from "@/server/domain/errors";
import type { ProviderRegistry } from "@/server/infrastructure/ai/registry";
import { canManageMembers } from "@/server/security/authorization";
import {
  maskSecretRef,
  type CreateConnectionWithKeyInput,
  type MaskedProviderConnection,
  type ProviderConnection,
  type RegisterConnectionInput,
} from "../schemas/index";

export type { ProviderConnectionRepository };

export type ProviderActorContext = {
  workspaceId: string;
  actorId: string;
  role: WorkspaceRole;
};

export class InMemoryProviderConnectionRepository implements ProviderConnectionRepository {
  private readonly rows = new Map<string, ProviderConnection>();

  async create(
    input: { workspaceId: string; createdBy?: string | null } & RegisterConnectionInput,
  ): Promise<ProviderConnection> {
    const now = new Date().toISOString();
    const connection: ProviderConnection = {
      id: randomUUID(),
      workspaceId: input.workspaceId,
      provider: input.provider,
      label: input.label,
      secretRef: input.secretRef,
      capabilities: input.capabilities,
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

  async setActive(id: string, isActive: boolean): Promise<ProviderConnection> {
    const existing = this.rows.get(id);
    if (!existing) throw new NotFoundError("Provider connection not found", { id });
    const updated: ProviderConnection = {
      ...existing,
      isActive,
      updatedAt: new Date().toISOString(),
    };
    this.rows.set(id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    this.rows.delete(id);
  }
}

export class ProviderConnectionService {
  constructor(private readonly repository: ProviderConnectionRepository) {}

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

  async list(workspaceId: string): Promise<ProviderConnection[]> {
    return this.repository.listByWorkspace(workspaceId);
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

export class ProviderConnectionManagementService {
  private readonly base: ProviderConnectionService;

  constructor(
    private readonly repository: ProviderConnectionRepository,
    private readonly secrets: SecretsPort,
    private readonly registry: ProviderRegistry,
    private readonly audit?: AuditPort,
  ) {
    this.base = new ProviderConnectionService(repository);
  }

  private assertAdmin(role: WorkspaceRole): void {
    if (!canManageMembers(role)) {
      throw new ForbiddenError("Only workspace admins and owners can manage provider connections");
    }
  }

  toMasked(connection: ProviderConnection): MaskedProviderConnection {
    const { secretRef, ...rest } = connection;
    return {
      ...rest,
      maskedSecret: maskSecretRef(secretRef),
    };
  }

  async listMasked(workspaceId: string): Promise<MaskedProviderConnection[]> {
    const rows = await this.repository.listByWorkspace(workspaceId);
    return rows.map((row) => this.toMasked(row));
  }

  async createWithApiKey(
    actor: ProviderActorContext,
    input: CreateConnectionWithKeyInput,
  ): Promise<MaskedProviderConnection> {
    this.assertAdmin(actor.role);
    const { ref } = await this.secrets.encrypt(input.apiKey);
    const created = await this.repository.create({
      workspaceId: actor.workspaceId,
      createdBy: actor.actorId,
      provider: input.provider,
      label: input.label,
      secretRef: ref,
      model: input.model,
      capabilities: input.capabilities,
    });

    await this.audit?.record({
      workspaceId: actor.workspaceId,
      actorId: actor.actorId,
      action: "provider_connection.created",
      targetType: "provider_connection",
      targetId: created.id,
      metadata: { provider: created.provider, capabilities: created.capabilities },
    });

    return this.toMasked(created);
  }

  async validate(
    actor: ProviderActorContext,
    connectionId: string,
  ): Promise<ConnectionValidationResult> {
    this.assertAdmin(actor.role);
    const connection = await this.base.get(actor.workspaceId, connectionId);
    const port = this.registry.get(connection.provider);
    const result = await port.validateConnection(connection.secretRef);

    await this.audit?.record({
      workspaceId: actor.workspaceId,
      actorId: actor.actorId,
      action: "provider_connection.validated",
      targetType: "provider_connection",
      targetId: connection.id,
      metadata: { ok: result.ok, provider: connection.provider },
    });

    return result;
  }

  async setActive(
    actor: ProviderActorContext,
    connectionId: string,
    isActive: boolean,
  ): Promise<MaskedProviderConnection> {
    this.assertAdmin(actor.role);
    await this.base.get(actor.workspaceId, connectionId);
    const updated = await this.repository.setActive(connectionId, isActive);

    await this.audit?.record({
      workspaceId: actor.workspaceId,
      actorId: actor.actorId,
      action: isActive ? "provider_connection.enabled" : "provider_connection.disabled",
      targetType: "provider_connection",
      targetId: updated.id,
    });

    return this.toMasked(updated);
  }

  async disconnect(actor: ProviderActorContext, connectionId: string): Promise<void> {
    this.assertAdmin(actor.role);
    const existing = await this.base.get(actor.workspaceId, connectionId);
    await this.secrets.delete(existing.secretRef);
    await this.repository.delete(existing.id);

    await this.audit?.record({
      workspaceId: actor.workspaceId,
      actorId: actor.actorId,
      action: "provider_connection.disconnected",
      targetType: "provider_connection",
      targetId: existing.id,
      metadata: { provider: existing.provider },
    });
  }
}
