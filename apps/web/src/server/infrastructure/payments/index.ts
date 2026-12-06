import type { Uuid } from "@hawya/shared";

export type PlanId = "free" | "pro" | "team" | "enterprise";

export type Entitlements = {
  maxWorkspaces: number;
  maxBrandKits: number;
  maxGenerationsPerMonth: number;
  allowedCapabilities: string[];
};

export interface BillingPort {
  getSubscription(workspaceId: Uuid): Promise<{ plan: PlanId; status: string } | null>;
  getEntitlements(workspaceId: Uuid): Promise<Entitlements>;
  recordUsage(workspaceId: Uuid, metric: string, quantity: number): Promise<void>;
}

export const DEFAULT_ENTITLEMENTS: Entitlements = {
  maxWorkspaces: 1,
  maxBrandKits: 1,
  maxGenerationsPerMonth: 50,
  allowedCapabilities: ["text", "image_generation"],
};

/**
 * Billing is intentionally deferred.
 *
 * No payment SDK is installed and no provider is selected until eligibility,
 * regional support, and business requirements are verified. This file defines
 * only the port so that the rest of the application can depend on entitlements
 * without coupling to a vendor. See docs/architecture/extension-points.md.
 */
export function isBillingConfigured(): boolean {
  return false;
}
