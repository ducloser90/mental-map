export type BranchColorKey =
  | 'indigo'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'violet'
  | 'teal'
  | 'slate';

export type LayoutDirection = 'right' | 'bilateral';
export type NodeShape = 'rounded' | 'diamond' | 'media';

export interface MindNode {
  id: string;
  title: string;
  description?: string;
  notes?: string;
  color?: BranchColorKey;
  shape?: NodeShape;
  imageUrl?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  collapsed?: boolean;
  customWidth?: number;
  customHeight?: number;
  connectorLabel?: string;
  children: MindNode[];
}

export interface MindMapDocument {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  layout: LayoutDirection;
  root: MindNode;
}

export interface DiagramObjectItem {
  id: string;
  name: string;
  description?: string;
  createdAt: number;
  updatedAt: number;
  nodeCount: number;
  node: MindNode;
}

export type NodeSide = 'center' | 'right' | 'left';

export interface MediaImageBox {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

export interface PositionedNode {
  id: string;
  node: MindNode;
  parentId: string | null;
  depth: number;
  side: NodeSide;
  branchColor: BranchColorKey;
  shape: NodeShape;
  x: number; // left edge in world coordinates
  y: number; // top edge in world coordinates
  width: number;
  height: number;
  titleLines: string[];
  descLines: string[];
  imageBox?: MediaImageBox;
  totalDescendants: number;
  hasChildren: boolean;
  isCollapsed: boolean;
  hasNotes: boolean;
}

export interface EdgeConnection {
  id: string;
  fromId: string;
  toId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
  midX: number;
  midY: number;
  label?: string;
  labelWidth: number;
  branchColor: BranchColorKey;
  depth: number;
}

export interface LayoutBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface ComputedLayout {
  nodes: PositionedNode[];
  nodeMap: Map<string, PositionedNode>;
  edges: EdgeConnection[];
  bounds: LayoutBounds;
}

export type ExportFormat = 'svg' | 'png' | 'pdf';
export type ExportBackground = 'canvas' | 'white' | 'dark' | 'transparent';
export type PdfPageMode = 'fit' | 'a3' | 'a4' | 'letter';
export type PngScaleMode = 'dpi' | 'width';

export interface ExportOptions {
  format: ExportFormat;
  expandAll: boolean;
  background: ExportBackground;
  padding: number;
  includeDescriptions: boolean;
  // Resolution & DPI (100..1000)
  pngScaleMode: PngScaleMode;
  dpi: number;
  pngTargetWidth: number;
  // PDF options
  pdfPageMode: PdfPageMode;
}
