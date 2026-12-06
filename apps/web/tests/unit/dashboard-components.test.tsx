import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { MaskedProviderConnection } from "@/modules/ai-providers/schemas";
import type { BrandKit } from "@/modules/brands/schemas";
import type { CompositionLayer } from "@/modules/composition/schemas";
import type { CreativeBrief } from "@/modules/creative-briefs/schemas";
import { BriefsManager } from "@/modules/creative-briefs/components/briefs-manager";
import type { GenerationRecord } from "@/modules/generations/schemas";
import { CompositionStudioPanel } from "@/modules/projects/components/composition-studio-panel";
import { GenerationPanel } from "@/modules/projects/components/generation-panel";
import { WorkspaceSwitcher } from "@/modules/workspaces/components/workspace-switcher";
import type { WorkspaceMembership } from "@/modules/workspaces/services";

const routerRefreshMock = vi.fn();
const routerPushMock = vi.fn();
const selectWorkspaceActionMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: routerRefreshMock,
    push: routerPushMock,
  }),
}));

vi.mock("@/modules/workspaces/actions", () => ({
  selectWorkspaceAction: (...args: unknown[]) => selectWorkspaceActionMock(...args),
}));

const WS_ID = "00000000-0000-4000-8000-000000000001";
const WS_2_ID = "00000000-0000-4000-8000-000000000002";
const USER_ID = "00000000-0000-4000-8000-000000000099";
const KIT_ID = "00000000-0000-4000-8000-000000000010";
const BRIEF_ID = "00000000-0000-4000-8000-000000000020";
const CONN_ID = "00000000-0000-4000-8000-000000000030";
const PROJECT_ID = "00000000-0000-4000-8000-000000000040";
const GEN_AMBIGUOUS_ID = "00000000-0000-4000-8000-000000000050";
const GEN_FAILED_ID = "00000000-0000-4000-8000-000000000051";
const GEN_SUCCEEDED_ID = "00000000-0000-4000-8000-000000000052";
const ASSET_ID = "00000000-0000-4000-8000-000000000060";

const SAMPLE_KIT: BrandKit = {
  id: KIT_ID,
  workspaceId: WS_ID,
  name: "Kala Espresso",
  primaryColor: "#1F2937",
  secondaryColor: "#F9FAFB",
  accentColor: "#F59E0B",
  headingFont: "Playfair Display",
  bodyFont: "Inter",
  toneOfVoice: "playful",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const SAMPLE_CONNECTION: MaskedProviderConnection = {
  id: CONN_ID,
  workspaceId: WS_ID,
  provider: "openai",
  label: "OpenAI Primary",
  capabilities: ["image_generation", "text"],
  model: "gpt-image-1",
  isActive: true,
  maskedSecret: "••••••••abcd",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const SAMPLE_BRIEF: CreativeBrief = {
  id: BRIEF_ID,
  workspaceId: WS_ID,
  brandKitId: KIT_ID,
  title: "Summer Iced Roast",
  platform: "instagram_post",
  aspectRatio: "4:5",
  language: "en",
  headline: "Beat the afternoon slump",
  objective: "Drive afternoon traffic",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const SAMPLE_MEMBERSHIPS: WorkspaceMembership[] = [
  {
    workspace: {
      id: WS_ID,
      name: "Kala Coffee",
      slug: "kala-coffee",
      ownerId: USER_ID,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    role: "owner",
  },
  {
    workspace: {
      id: WS_2_ID,
      name: "Velo Studio",
      slug: "velo-studio",
      ownerId: USER_ID,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    role: "viewer",
  },
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  routerRefreshMock.mockReset();
  selectWorkspaceActionMock.mockReset();
});

describe("WorkspaceSwitcher", () => {
  it("renders empty placeholder when memberships are empty", () => {
    render(<WorkspaceSwitcher memberships={[]} activeWorkspaceId={null} />);
    expect(screen.getByText("No workspace selected")).toBeTruthy();
  });

  it("switches workspace and refreshes router on success, or shows alert on failure", async () => {
    selectWorkspaceActionMock
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: "Not a member" });

    render(<WorkspaceSwitcher memberships={SAMPLE_MEMBERSHIPS} activeWorkspaceId={WS_ID} />);
    const select = screen.getByLabelText("Active workspace") as HTMLSelectElement;

    fireEvent.change(select, { target: { value: WS_2_ID } });
    await waitFor(() => {
      expect(selectWorkspaceActionMock).toHaveBeenCalledWith(WS_2_ID);
      expect(routerRefreshMock).toHaveBeenCalledTimes(1);
    });

    fireEvent.change(select, { target: { value: WS_ID } });
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toBe("Not a member");
    });
  });
});

describe("BriefsManager", () => {
  it("shows live platform validation issues, updates prompt preview, and triggers brief generation", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        generation: {
          id: GEN_SUCCEEDED_ID,
          workspaceId: WS_ID,
          projectId: null,
          providerConnectionId: CONN_ID,
          providerRequestId: "req_123",
          capability: "image_generation",
          status: "succeeded",
          prompt: "Rendered prompt",
          outputAssetIds: [ASSET_ID],
          error: null,
          idempotencyKey: "brief:test",
          correlationId: "corr_1",
          createdAt: "2026-01-01T00:00:00Z",
          updatedAt: "2026-01-01T00:00:00Z",
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <BriefsManager
        briefs={[SAMPLE_BRIEF]}
        brandKits={[SAMPLE_KIT]}
        connections={[SAMPLE_CONNECTION]}
        canEdit={true}
      />,
    );

    fireEvent.change(screen.getByLabelText("Target platform"), {
      target: { value: "instagram_story" },
    });
    fireEvent.change(screen.getByLabelText("Aspect ratio"), {
      target: { value: "16:9" },
    });
    expect(screen.getByText(/Instagram stories are composed at 9:16\./i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Headline"), {
      target: { value: "Sip Boldly" },
    });
    expect(screen.getByText(/Headline: Sip Boldly/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Generate image" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/generations",
        expect.objectContaining({ method: "POST" }),
      );
      expect(screen.getByText(/Generation succeeded\./)).toBeTruthy();
      const assetsLink = screen.getByRole("link", { name: "View in Assets" });
      expect(assetsLink.getAttribute("href")).toBe("/dashboard/assets");
    });
  });

  it("hides mutation controls when canEdit is false", () => {
    render(
      <BriefsManager
        briefs={[SAMPLE_BRIEF]}
        brandKits={[SAMPLE_KIT]}
        connections={[SAMPLE_CONNECTION]}
        canEdit={false}
      />,
    );

    expect(screen.queryByRole("button", { name: "Generate image" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });
});

describe("CompositionStudioPanel", () => {
  const INITIAL_LAYERS: CompositionLayer[] = [
    {
      id: "layer-headline",
      type: "text",
      assetId: null,
      content: "Cold Brew Season",
      position: { x: 0.08, y: 0.1 },
      size: { width: 0.84, height: 0.16 },
      zIndex: 2,
      style: { color: "#111827", fontSize: "48" },
    },
    {
      id: "layer-cta",
      type: "call_to_action",
      assetId: null,
      content: "Order Now",
      position: { x: 0.08, y: 0.8 },
      size: { width: 0.35, height: 0.08 },
      zIndex: 3,
      style: { color: "#FFFFFF", backgroundColor: "#111827" },
    },
  ];

  it("renders color/font controls and propagates style updates", () => {
    let latestLayers = INITIAL_LAYERS;
    const onLayersChange = vi.fn((updater: (prev: CompositionLayer[]) => CompositionLayer[]) => {
      latestLayers = updater(latestLayers);
    });

    render(
      <CompositionStudioPanel
        brandKit={SAMPLE_KIT}
        imageAssets={[]}
        aspectRatio="4:5"
        backgroundAssetId={null}
        layers={INITIAL_LAYERS}
        canEdit={true}
        savingVersion={false}
        error={null}
        message={null}
        onAspectRatioChange={vi.fn()}
        onBackgroundChange={vi.fn()}
        onLayersChange={onLayersChange}
        onSaveVersion={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("text text hex"), {
      target: { value: "#F59E0B" },
    });
    expect(latestLayers[0]?.style?.color).toBe("#F59E0B");

    fireEvent.change(screen.getByLabelText("text font size"), {
      target: { value: "64" },
    });
    expect(latestLayers[0]?.style?.fontSize).toBe("64");

    fireEvent.change(screen.getByLabelText("CTA background hex"), {
      target: { value: "#DC2626" },
    });
    expect(latestLayers[1]?.style?.backgroundColor).toBe("#DC2626");
  });

  it("disables editing and hides Save button when canEdit is false", () => {
    render(
      <CompositionStudioPanel
        brandKit={SAMPLE_KIT}
        imageAssets={[]}
        aspectRatio="4:5"
        backgroundAssetId={null}
        layers={INITIAL_LAYERS}
        canEdit={false}
        savingVersion={false}
        error={null}
        message={null}
        onAspectRatioChange={vi.fn()}
        onBackgroundChange={vi.fn()}
        onLayersChange={vi.fn()}
        onSaveVersion={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: "Save design version" })).toBeNull();
    expect((screen.getByLabelText("text text hex") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText("CTA background hex") as HTMLInputElement).disabled).toBe(true);
  });
});

describe("GenerationPanel", () => {
  const AMBIGUOUS_RECORD: GenerationRecord = {
    id: GEN_AMBIGUOUS_ID,
    workspaceId: WS_ID,
    projectId: PROJECT_ID,
    providerConnectionId: CONN_ID,
    providerRequestId: "req_ambig",
    capability: "image_generation",
    status: "unknown",
    prompt: "Ambiguous shot",
    outputAssetIds: [],
    error: null,
    idempotencyKey: "k-1",
    correlationId: "c-1",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };

  const FAILED_RECORD: GenerationRecord = {
    id: GEN_FAILED_ID,
    workspaceId: WS_ID,
    projectId: PROJECT_ID,
    providerConnectionId: CONN_ID,
    providerRequestId: null,
    capability: "image_generation",
    status: "failed",
    prompt: "Failed shot",
    outputAssetIds: [],
    error: { category: "timeout", message: "Timed out" },
    idempotencyKey: "k-2",
    correlationId: "c-2",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };

  it("shows Reconcile for ambiguous generations and Retry for failed generations", async () => {
    const reconciledRecord: GenerationRecord = {
      ...AMBIGUOUS_RECORD,
      status: "succeeded",
      outputAssetIds: [ASSET_ID],
    };
    const retriedRecord: GenerationRecord = {
      ...FAILED_RECORD,
      id: GEN_SUCCEEDED_ID,
      status: "succeeded",
      outputAssetIds: [ASSET_ID],
      error: null,
    };

    let currentList: GenerationRecord[] = [AMBIGUOUS_RECORD, FAILED_RECORD];
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url === `/api/generations/${GEN_AMBIGUOUS_ID}/reconcile`) {
        currentList = [reconciledRecord, FAILED_RECORD];
        return {
          ok: true,
          json: async () => ({ generation: reconciledRecord }),
        };
      }
      if (url === `/api/generations/${GEN_FAILED_ID}/retry`) {
        currentList = [reconciledRecord, FAILED_RECORD, retriedRecord];
        return {
          ok: true,
          json: async () => ({ generation: retriedRecord }),
        };
      }
      return {
        ok: true,
        json: async () => ({ generations: currentList }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const onAssetsChanged = vi.fn().mockResolvedValue(undefined);

    render(
      <GenerationPanel
        projectId={PROJECT_ID}
        aspectRatio="4:5"
        initialPrompt="Kala espresso background"
        connections={[SAMPLE_CONNECTION]}
        initialGenerations={[AMBIGUOUS_RECORD, FAILED_RECORD]}
        canEdit={true}
        onUseBackground={vi.fn()}
        onAssetsChanged={onAssetsChanged}
      />,
    );

    const reconcileButtons = screen.getAllByRole("button", { name: "Reconcile" });
    const retryButtons = screen.getAllByRole("button", { name: "Retry" });
    expect(reconcileButtons).toHaveLength(1);
    expect(retryButtons).toHaveLength(1);

    fireEvent.click(reconcileButtons[0]!);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/generations/${GEN_AMBIGUOUS_ID}/reconcile`,
        expect.objectContaining({ method: "POST" }),
      );
      expect(screen.getByText("succeeded")).toBeTruthy();
      expect(onAssetsChanged).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/generations/${GEN_FAILED_ID}/retry`,
        expect.objectContaining({ method: "POST" }),
      );
      expect(screen.getAllByText("succeeded")).toHaveLength(2);
      expect(onAssetsChanged).toHaveBeenCalledTimes(2);
    });
  });
});
