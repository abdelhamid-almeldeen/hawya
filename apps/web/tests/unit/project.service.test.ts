import { describe, expect, it } from "vitest";
import { InMemoryProjectRepository, ProjectService } from "../../src/modules/projects/services";

const service = new ProjectService(new InMemoryProjectRepository());

describe("ProjectService", () => {
  it("creates a project in draft state", async () => {
    const project = await service.create("workspace-1", "user-1", {
      name: "Spring launch",
      brandKitId: null,
      briefId: null,
    });
    expect(project.status).toBe("draft");
  });

  it("allows draft -> in_progress -> ready", async () => {
    const project = await service.create("workspace-1", "user-1", {
      name: "Spring launch",
      brandKitId: null,
      briefId: null,
    });
    await service.updateStatus("workspace-1", project.id, "in_progress");
    const ready = await service.updateStatus("workspace-1", project.id, "ready");
    expect(ready.status).toBe("ready");
  });

  it("rejects an illegal transition", async () => {
    const project = await service.create("workspace-1", "user-1", {
      name: "Spring launch",
      brandKitId: null,
      briefId: null,
    });
    await expect(service.updateStatus("workspace-1", project.id, "ready")).rejects.toThrow(
      /Cannot transition/,
    );
  });

  it("enforces workspace isolation", async () => {
    const project = await service.create("workspace-1", "user-1", {
      name: "Spring launch",
      brandKitId: null,
      briefId: null,
    });
    await expect(service.get("workspace-2", project.id)).rejects.toThrow(/another workspace/);
  });
});
