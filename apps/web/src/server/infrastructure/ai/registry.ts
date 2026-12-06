import type { ProviderKind } from "@hawya/shared";
import { AppError } from "../../../lib/errors/app-error";
import type { ProviderPort } from "../../application/ports";

/**
 * Registry mapping provider kinds to their adapters.
 *
 * This is the single composition root where concrete AI vendors are wired in.
 * Business logic resolves providers through this registry, never by importing a
 * vendor SDK directly.
 */
export class ProviderRegistry {
  private readonly ports = new Map<ProviderKind, ProviderPort>();

  register(port: ProviderPort): void {
    this.ports.set(port.provider as ProviderKind, port);
  }

  get(provider: ProviderKind): ProviderPort {
    const port = this.ports.get(provider);
    if (!port) {
      throw AppError.notFound(`No adapter registered for provider "${provider}"`);
    }
    return port;
  }

  has(provider: ProviderKind): boolean {
    return this.ports.has(provider);
  }

  list(): ProviderPort[] {
    return [...this.ports.values()];
  }

  asMap(): ReadonlyMap<ProviderKind, ProviderPort> {
    return this.ports;
  }
}
