import { describe, expect, it } from "vitest";
import {
  InMemoryWorkspaceRepository,
  WorkspaceService,
} from "../../src/modules/workspaces/services";

function makeService() {
  return new WorkspaceService(new InMemoryWorkspaceRepository());
}

describe("WorkspaceService", () => {
  it("derives a slug from the name", async () => {
    const service = makeService();
    const workspace = await service.create("user-1", { name: "Acme Coffee" });
    expect(workspace.slug).toBe("acme-coffee");
  });

  it("rejects duplicate slugs", async () => {
    const service = makeService();
    await service.create("user-1", { name: "Acme Coffee" });
    await expect(service.create("user-2", { name: "Acme Coffee" })).rejects.toThrow(
      /already taken/,
    );
  });

  it("enforces ownership on read", async () => {
    const service = makeService();
    const workspace = await service.create("user-1", { name: "Acme Coffee" });
    await expect(service.get("user-2", workspace.id)).rejects.toThrow(/not found/);
  });
});
