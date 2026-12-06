import type {
  AspectRatio,
  CompositionLayerType,
  Uuid,
} from "@hawya/shared";

export type CompositionLayer = {
  id: Uuid;
  type: CompositionLayerType;
  content: string;
  assetId: Uuid | null;
  position: { x: number; y: number };
  size: { width: number; height: number };
  zIndex: number;
  style: Record<string, string> | null;
};

export type CompositionDocument = {
  id: Uuid;
  workspaceId: Uuid;
  projectId: Uuid;
  backgroundAssetId: Uuid | null;
  aspectRatio: AspectRatio;
  width: number;
  height: number;
  layers: CompositionLayer[];
  version: number;
};
