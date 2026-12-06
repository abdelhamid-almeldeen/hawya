import type {
  AspectRatio,
  AssetKind,
  Capability,
  Platform,
  ProjectStatus,
  ProviderKind,
  ToneOfVoice,
  Uuid,
  WorkspaceRole,
} from "@hawya/shared";
import type { CompositionDocument } from "./composition";

export type Workspace = {
  id: Uuid;
  name: string;
  slug: string;
  ownerId: Uuid;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceMembership = {
  workspace: Workspace;
  role: WorkspaceRole;
};

export type UpdateWorkspaceData = {
  name?: string;
  slug?: string;
};

export type BrandKit = {
  id: Uuid;
  workspaceId: Uuid;
  name: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  headingFont?: string;
  bodyFont?: string;
  headingFontAssetId?: Uuid | null;
  bodyFontAssetId?: Uuid | null;
  toneOfVoice?: ToneOfVoice;
  guidelines?: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateBrandKitData = {
  name: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  headingFont?: string;
  bodyFont?: string;
  headingFontAssetId?: Uuid | null;
  bodyFontAssetId?: Uuid | null;
  toneOfVoice?: ToneOfVoice;
  guidelines?: string;
};

export type UpdateBrandKitData = Partial<CreateBrandKitData>;

export type BrandAsset = {
  id: Uuid;
  workspaceId: Uuid;
  brandKitId: Uuid | null;
  kind: AssetKind;
  storagePath: string;
  fileName: string;
  contentType: string;
  byteSize: number;
  createdBy: Uuid | null;
  createdAt: string;
};

export type CreateBrandAssetData = {
  id?: Uuid;
  workspaceId: Uuid;
  brandKitId: Uuid | null;
  kind: AssetKind;
  storagePath: string;
  fileName: string;
  contentType: string;
  byteSize: number;
  createdBy: Uuid | null;
};

export type CreativeBrief = {
  id: Uuid;
  workspaceId: Uuid;
  brandKitId: Uuid | null;
  title: string;
  objective?: string;
  audience?: string;
  offer?: string;
  platform: Platform;
  aspectRatio?: AspectRatio;
  language: string;
  headline?: string;
  callToAction?: string;
  visualDirection?: string;
  createdBy?: Uuid | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateCreativeBriefData = {
  title: string;
  brandKitId?: Uuid | null;
  objective?: string;
  audience?: string;
  offer?: string;
  platform: Platform;
  aspectRatio?: AspectRatio;
  language?: string;
  headline?: string;
  callToAction?: string;
  visualDirection?: string;
};

export type UpdateCreativeBriefData = Partial<CreateCreativeBriefData>;

export type ProviderConnection = {
  id: Uuid;
  workspaceId: Uuid;
  provider: ProviderKind;
  label: string;
  secretRef: string;
  capabilities: Capability[];
  model: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CreateProviderConnectionData = {
  provider: ProviderKind;
  label: string;
  secretRef: string;
  model?: string;
  capabilities: Capability[];
};

export type Project = {
  id: Uuid;
  workspaceId: Uuid;
  name: string;
  brandKitId: Uuid | null;
  briefId: Uuid | null;
  status: ProjectStatus;
  createdBy: Uuid | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateProjectData = {
  name: string;
  brandKitId: Uuid | null;
  briefId: Uuid | null;
};

export type DesignVersion = {
  id: Uuid;
  workspaceId: Uuid;
  projectId: Uuid;
  backgroundAssetId: Uuid | null;
  composition: CompositionDocument;
  version: number;
  createdBy: Uuid | null;
  createdAt: string;
};
