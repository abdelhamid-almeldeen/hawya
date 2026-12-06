import { describe, expect, it } from "vitest";
import { ProviderRegistry } from "../../src/server/infrastructure/ai/registry";
import { InMemoryProviderAdapter } from "../../src/server/infrastructure/ai/in-memory.adapter";

describe("ProviderRegistry", () => {
  it("registers and resolves adapters by provider kind", () => {
    const registry = new ProviderRegistry();
    const adapter = new InMemoryProviderAdapter({ provider: "openai" });
    registry.register(adapter);

    expect(registry.has("openai")).toBe(true);
    expect(registry.get("openai")).toBe(adapter);
    expect(registry.list()).toEqual([adapter]);
  });

  it("throws for an unregistered provider", () => {
    const registry = new ProviderRegistry();
    expect(() => registry.get("anthropic")).toThrow(/No adapter registered/);
  });
});
