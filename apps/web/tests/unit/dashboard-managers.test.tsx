import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { MaskedProviderConnection } from "@/modules/ai-providers/schemas";
import { ProvidersManager } from "@/modules/ai-providers/components/providers-manager";
import { AssetsManager } from "@/modules/assets/components/assets-manager";
import type { AssetWithSignedUrl } from "@/modules/assets/services";
import type { BrandKit } from "@/modules/brands/schemas";
import { BrandKitsManager } from "@/modules/brands/components/brand-kits-manager";
import type { DesignVersion } from "@/modules/composition/schemas";
import { ProjectsManager } from "@/modules/projects/components/projects-manager";
import { VersionExportPanel } from "@/modules/projects/components/version-export-panel";
import type { Project } from "@/modules/projects/schemas";

const routerRefreshMock = vi.fn();
const deleteBrandKitActionMock = vi.fn();
const validateProviderConnectionActionMock = vi.fn();
const toggleProviderConnectionActionMock = vi.fn();
const disconnectProviderConnectionActionMock = vi.fn();
const deleteProjectActionMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: routerRefreshMock,
    push: vi.fn(),
  }),
}));

vi.mock("@/modules/brands/actions", () => ({
  createBrandKitAction: vi.fn(),
  updateBrandKitAction: vi.fn(),
  deleteBrandKitAction: (...args: unknown[]) => deleteBrandKitActionMock(...args),
}));

vi.mock("@/modules/ai-providers/actions", () => ({
  createProviderConnectionAction: vi.fn(),
  validateProviderConnectionAction: (...args: unknown[]) =>
    validateProviderConnectionActionMock(...args),
  toggleProviderConnectionAction: (...args: unknown[]) =>
    toggleProviderConnectionActionMock(...args),
  disconnectProviderConnectionAction: (...args: unknown[]) =>
    disconnectProviderConnectionActionMock(...args),
}));

vi.mock("@/modules/projects/actions", () => ({
  createProjectAction: vi.fn(),
  deleteProjectAction: (...args: unknown[]) => deleteProjectActionMock(...args),
}));

const WS_ID = "00000000-0000-4000-8000-000000000001";
const KIT_ID = "00000000-0000-4000-8000-000000000010";
const ASSET_ID = "00000000-0000-4000-8000-000000000020";
const CONN_ID = "00000000-0000-4000-8000-000000000030";
const PROJECT_ID = "00000000-0000-4000-8000-000000000040";
const VERSION_ID = "00000000-0000-4000-8000-000000000050";
const COMP_ID = "00000000-0000-4000-8000-000000000060";

const SAMPLE_KIT: BrandKit = {
  id: KIT_ID,
  workspaceId: WS_ID,
  name: "Kala Espresso",
  primaryColor: "#111827",
  secondaryColor: "#F9FAFB",
  accentColor: "#D97706",
  headingFont: "Playfair Display",
  bodyFont: "Inter",
  guidelines: "Keep generous whitespace around marks.",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const SAMPLE_ASSET: AssetWithSignedUrl = {
  id: ASSET_ID,
  workspaceId: WS_ID,
  brandKitId: KIT_ID,
  kind: "logo",
  fileName: "logo.png",
  storagePath: `${WS_ID}/asset-1/logo.png`,
  contentType: "image/png",
  byteSize: 2048,
  createdBy: null,
  createdAt: "2026-01-01T00:00:00Z",
  signedUrl: "/api/assets/local-storage?path=logo.png",
};

const SAMPLE_CONNECTION: MaskedProviderConnection = {
  id: CONN_ID,
  workspaceId: WS_ID,
  provider: "openai",
  label: "OpenAI Studio",
  capabilities: ["image_generation", "text"],
  model: "gpt-image-1",
  isActive: true,
  maskedSecret: "••••••••abcd",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const SAMPLE_PROJECT: Project = {
  id: PROJECT_ID,
  workspaceId: WS_ID,
  name: "Ramadan Campaign",
  brandKitId: KIT_ID,
  briefId: null,
  status: "draft",
  createdBy: null,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const SAMPLE_VERSION: DesignVersion = {
  id: VERSION_ID,
  workspaceId: WS_ID,
  projectId: PROJECT_ID,
  backgroundAssetId: ASSET_ID,
  version: 1,
  createdBy: null,
  createdAt: "2026-01-01T00:00:00Z",
  composition: {
    id: COMP_ID,
    workspaceId: WS_ID,
    projectId: PROJECT_ID,
    backgroundAssetId: ASSET_ID,
    aspectRatio: "4:5",
    width: 1080,
    height: 1350,
    version: 1,
    layers: [],
  },
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  routerRefreshMock.mockReset();
  deleteBrandKitActionMock.mockReset();
  validateProviderConnectionActionMock.mockReset();
  toggleProviderConnectionActionMock.mockReset();
  disconnectProviderConnectionActionMock.mockReset();
  deleteProjectActionMock.mockReset();
});

describe("AssetsManager", () => {
  it("renders delete network error cleanly and hides mutation UI for viewers", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network down")));

    render(
      <AssetsManager initialAssets={[SAMPLE_ASSET]} brandKits={[SAMPLE_KIT]} canEdit={true} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Network down");
    });

    cleanup();
    render(
      <AssetsManager initialAssets={[SAMPLE_ASSET]} brandKits={[SAMPLE_KIT]} canEdit={false} />,
    );
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });
});

describe("BrandKitsManager", () => {
  it("resets guidelines length on Cancel edit and handles read-only viewers", async () => {
    deleteBrandKitActionMock.mockResolvedValue({ error: "Cannot delete", success: null });

    render(<BrandKitsManager brandKits={[SAMPLE_KIT]} fontAssets={[]} canEdit={true} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByText(`${SAMPLE_KIT.guidelines?.length}/2000`)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cancel edit" }));
    expect(screen.getByText("0/2000")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Cannot delete");
    });

    cleanup();
    render(<BrandKitsManager brandKits={[SAMPLE_KIT]} fontAssets={[]} canEdit={false} />);
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  });
});

describe("ProvidersManager", () => {
  it("runs row validate action with pending state and hides actions for non-admins", async () => {
    let resolveAction!: (val: { error: string | null; success: string | null }) => void;
    validateProviderConnectionActionMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve;
        }),
    );

    render(<ProvidersManager connections={[SAMPLE_CONNECTION]} canManage={true} />);
    fireEvent.click(screen.getByRole("button", { name: "Validate" }));
    expect(screen.getByRole("button", { name: "Working…" })).toBeTruthy();

    resolveAction({ error: null, success: "Connection validated." });
    await waitFor(() => {
      expect(screen.getByText("Connection validated.")).toBeTruthy();
    });

    cleanup();
    render(<ProvidersManager connections={[SAMPLE_CONNECTION]} canManage={false} />);
    expect(screen.queryByRole("button", { name: "Validate" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Disconnect" })).toBeNull();
  });
});

describe("ProjectsManager", () => {
  it("renders empty state, project links, and viewer restrictions", () => {
    render(<ProjectsManager projects={[]} brandKits={[]} briefs={[]} canEdit={false} />);
    expect(screen.getByText("No projects yet")).toBeTruthy();

    cleanup();
    render(
      <ProjectsManager
        projects={[SAMPLE_PROJECT]}
        brandKits={[SAMPLE_KIT]}
        briefs={[]}
        canEdit={true}
      />,
    );
    expect(screen.getByText("Ramadan Campaign")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open studio" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
  });
});

describe("VersionExportPanel", () => {
  it("displays restoring state and updates export platform & format safely", () => {
    const onRestoreVersion = vi.fn();

    render(
      <VersionExportPanel
        projectName="Ramadan Campaign"
        versions={[SAMPLE_VERSION]}
        exportVersionId={VERSION_ID}
        canEdit={true}
        restoringVersionId={VERSION_ID}
        onSelectExportVersion={vi.fn()}
        onLoadVersion={vi.fn()}
        onRestoreVersion={onRestoreVersion}
      />,
    );

    const restoringBtn = screen.getByRole("button", { name: "Restoring…" }) as HTMLButtonElement;
    expect(restoringBtn.disabled).toBe(true);

    const platformSelect = screen.getByLabelText("Target platform") as HTMLSelectElement;
    fireEvent.change(platformSelect, { target: { value: "instagram_story" } });
    expect(platformSelect.value).toBe("instagram_story");

    const formatSelect = screen.getByLabelText("Format") as HTMLSelectElement;
    fireEvent.change(formatSelect, { target: { value: "webp" } });
    expect(formatSelect.value).toBe("webp");
  });
});
