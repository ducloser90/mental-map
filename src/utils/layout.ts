import {
  BranchColorKey,
  ComputedLayout,
  EdgeConnection,
  LayoutDirection,
  MindNode,
  NodeShape,
  NodeSide,
  PositionedNode,
} from '../types/mindmap';
import { AUTO_BRANCH_COLORS } from './colors';
import { countDescendants } from './treeOps';

// Offscreen canvas for accurate text measurement
let measureCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCtx) {
    const canvas = document.createElement('canvas');
    measureCtx = canvas.getContext('2d');
  }
  return measureCtx;
}

export function measureTextWidth(
  text: string,
  fontSpec: string
): number {
  const ctx = getMeasureContext();
  if (!ctx) {
    return text.length * 7.8;
  }
  ctx.font = fontSpec;
  return ctx.measureText(text).width;
}

export function wrapTextToLines(
  text: string,
  maxWidth: number,
  fontSpec: string,
  maxLines = 4
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const paragraphs = trimmed.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const pTrimmed = paragraph.trim();
    if (!pTrimmed) continue;
    const words = pTrimmed.split(/\s+/);
    let current = '';

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const candidate = current ? `${current} ${word}` : word;
      if (measureTextWidth(candidate, fontSpec) <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          if (lines.length >= maxLines) {
            const last = lines[lines.length - 1];
            lines[lines.length - 1] =
              last.length > 3 ? `${last.slice(0, -1)}…` : `${last}…`;
            return lines;
          }
          current = word;
        } else {
          let sliced = word;
          while (
            sliced.length > 1 &&
            measureTextWidth(`${sliced}…`, fontSpec) > maxWidth
          ) {
            sliced = sliced.slice(0, -1);
          }
          lines.push(lines.length + 1 >= maxLines ? `${sliced}…` : sliced);
          if (lines.length >= maxLines) return lines;
          current = '';
        }
      }
    }
    if (current) {
      lines.push(current);
      if (lines.length >= maxLines) return lines;
    }
  }
  return lines;
}

export interface LayoutConfig {
  horizontalGap: number;
  verticalGap: number;
  includeDescriptions: boolean;
  forceExpandAll?: boolean;
}

const DEFAULT_CONFIG: LayoutConfig = {
  horizontalGap: 78,
  verticalGap: 18,
  includeDescriptions: true,
  forceExpandAll: false,
};

interface SubtreeBlock {
  node: MindNode;
  depth: number;
  side: NodeSide;
  branchColor: BranchColorKey;
  shape: NodeShape;
  parentId: string | null;
  width: number;
  height: number;
  titleLines: string[];
  descLines: string[];
  imageOffset?: {
    dx: number;
    dy: number;
    width: number;
    height: number;
    radius: number;
  };
  totalDescendants: number;
  hasChildren: boolean;
  isCollapsed: boolean;
  hasNotes: boolean;
  connectorLabel?: string;
  connectorLabelWidth: number;
  children: SubtreeBlock[];
  subtreeHeight: number;
  relY: number; // Y offset within parent subtree
  x: number;
  y: number;
}

function measureNodeBlock(
  node: MindNode,
  depth: number,
  side: NodeSide,
  branchColor: BranchColorKey,
  parentId: string | null,
  config: LayoutConfig
): SubtreeBlock {
  const isRoot = depth === 0;
  const shape: NodeShape =
    node.shape === 'diamond'
      ? 'diamond'
      : node.shape === 'media'
        ? 'media'
        : 'rounded';
  const isDiamond = shape === 'diamond';
  const isMedia = shape === 'media';
  const hasNotes = Boolean(node.notes && node.notes.trim().length > 0);
  const padX = isMedia ? (isRoot ? 16 : 14) : isRoot ? 20 : 16;
  const padY = isMedia ? (isRoot ? 12 : 10) : isRoot ? 14 : 10;
  const extraRightForIcon = !isDiamond && hasNotes ? 18 : 0;

  const hasCustomWidth =
    typeof node.customWidth === 'number' && Number.isFinite(node.customWidth);
  const minCustomW = isMedia ? 140 : isDiamond ? 120 : 104;
  const clampedCustomWidth = hasCustomWidth
    ? Math.max(minCustomW, Math.min(640, Math.round(node.customWidth!)))
    : null;

  const maxTextWidth = clampedCustomWidth
    ? isDiamond
      ? Math.max(48, Math.floor(clampedCustomWidth * 0.48))
      : Math.max(44, clampedCustomWidth - padX * 2 - extraRightForIcon)
    : isDiamond
      ? isRoot
        ? 180
        : 150
      : isMedia
        ? isRoot
          ? 272
          : 248
        : isRoot
          ? 240
          : depth === 1
            ? 210
            : 196;

  const titleFont = isRoot
    ? '600 15px "Plus Jakarta Sans", sans-serif'
    : depth === 1
      ? '600 13.5px "Plus Jakarta Sans", sans-serif'
      : '500 13px "DM Sans", sans-serif';
  const descFont = '400 11.5px "DM Sans", sans-serif';

  const titleLines = wrapTextToLines(
    node.title || 'Untitled',
    maxTextWidth,
    titleFont,
    hasCustomWidth ? 12 : isMedia ? 6 : 4
  );
  const descLines =
    config.includeDescriptions && node.description?.trim()
      ? wrapTextToLines(
          node.description,
          maxTextWidth,
          descFont,
          hasCustomWidth ? 20 : isMedia ? 10 : 2
        )
      : [];

  let widestLine = 0;
  for (const line of titleLines) {
    widestLine = Math.max(widestLine, measureTextWidth(line, titleFont));
  }
  for (const line of descLines) {
    widestLine = Math.max(widestLine, measureTextWidth(line, descFont));
  }

  const titleLineHeight = isRoot ? 21 : 18;
  const descLineHeight = 15;
  const descGap = descLines.length > 0 ? 5 : 0;
  const textContentH =
    titleLines.length * titleLineHeight +
    descGap +
    descLines.length * descLineHeight;

  let width: number;
  let contentMinHeight: number;
  let baseImgH = 0;
  const imgPad = 8;
  const imgBottomGap = 10;

  if (isDiamond) {
    const autoDiamondW = Math.min(
      360,
      Math.max(isRoot ? 170 : 148, Math.ceil(widestLine * 2.08 + 24))
    );
    width = clampedCustomWidth ?? autoDiamondW;
    contentMinHeight = Math.max(
      isRoot ? 92 : 78,
      Math.ceil(textContentH * 2.18 + 20)
    );
  } else if (isMedia) {
    const minWidth = isRoot ? 230 : 210;
    const maxWidth = isRoot ? 310 : 286;
    const autoWidth = Math.min(
      maxWidth,
      Math.max(minWidth, Math.ceil(widestLine + padX * 2 + extraRightForIcon))
    );
    width = clampedCustomWidth ?? autoWidth;
    const imgW = Math.max(80, width - imgPad * 2);
    if (node.imageUrl) {
      const aspect =
        node.imageWidth &&
        node.imageHeight &&
        node.imageWidth > 0 &&
        node.imageHeight > 0
          ? Math.min(1.45, Math.max(0.35, node.imageHeight / node.imageWidth))
          : 0.6;
      baseImgH = Math.round(Math.min(280, Math.max(76, imgW * aspect)));
    } else {
      baseImgH = 74;
    }
    contentMinHeight = Math.max(
      118,
      imgPad + baseImgH + imgBottomGap + textContentH + padY
    );
  } else {
    const minWidth = isRoot ? 150 : 112;
    const maxWidth = isRoot ? 290 : 256;
    const autoWidth = Math.min(
      maxWidth,
      Math.max(minWidth, Math.ceil(widestLine + padX * 2 + extraRightForIcon))
    );
    width = clampedCustomWidth ?? autoWidth;
    contentMinHeight = Math.max(isRoot ? 48 : 38, padY * 2 + textContentH);
  }

  const hasCustomHeight =
    typeof node.customHeight === 'number' && Number.isFinite(node.customHeight);
  const maxAllowedH = isMedia ? 680 : 480;
  const height = hasCustomHeight
    ? Math.max(
        contentMinHeight,
        Math.min(maxAllowedH, Math.round(node.customHeight!))
      )
    : contentMinHeight;

  const actualImgH = isMedia
    ? baseImgH + Math.max(0, height - contentMinHeight)
    : 0;
  const imageOffset = isMedia
    ? {
        dx: imgPad,
        dy: imgPad,
        width: Math.max(40, width - imgPad * 2),
        height: actualImgH,
        radius: 7,
      }
    : undefined;

  const hasChildren = node.children.length > 0;
  const isCollapsed = config.forceExpandAll ? false : Boolean(node.collapsed);
  const visibleChildren = isCollapsed ? [] : node.children;

  const childBlocks = visibleChildren.map((child, idx) => {
    const childColor: BranchColorKey =
      depth === 0
        ? child.color ?? AUTO_BRANCH_COLORS[idx % AUTO_BRANCH_COLORS.length]
        : child.color ?? branchColor;
    return measureNodeBlock(child, depth + 1, side, childColor, node.id, config);
  });

  let subtreeHeight = height;
  if (childBlocks.length > 0) {
    const childrenSum = childBlocks.reduce(
      (acc, c, idx) => acc + c.subtreeHeight + (idx > 0 ? config.verticalGap : 0),
      0
    );
    subtreeHeight = Math.max(height, childrenSum);
  }

  const rawLabel = node.connectorLabel?.trim() ?? '';
  const connectorLabel = rawLabel ? rawLabel : undefined;
  const connectorLabelWidth = connectorLabel
    ? Math.min(
        180,
        Math.max(
          36,
          Math.ceil(
            measureTextWidth(
              connectorLabel,
              '500 11px "DM Sans", sans-serif'
            ) + 16
          )
        )
      )
    : 0;

  return {
    node,
    depth,
    side,
    branchColor,
    shape,
    parentId,
    width,
    height,
    titleLines,
    descLines,
    imageOffset,
    totalDescendants: countDescendants(node),
    hasChildren,
    isCollapsed,
    hasNotes,
    connectorLabel,
    connectorLabelWidth,
    children: childBlocks,
    subtreeHeight,
    relY: 0,
    x: 0,
    y: 0,
  };
}

function getEdgeGap(children: SubtreeBlock[], baseGap: number): number {
  let maxLabel = 0;
  for (const c of children) {
    if (c.connectorLabelWidth > maxLabel) maxLabel = c.connectorLabelWidth;
  }
  return maxLabel > 0 ? Math.max(baseGap, maxLabel + 56) : baseGap;
}

function cubicBezierPoint(
  t: number,
  x1: number,
  y1: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x2: number,
  y2: number
) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * x1 + 3 * uu * t * cx1 + 3 * u * tt * cx2 + ttt * x2,
    y: uuu * y1 + 3 * uu * t * cy1 + 3 * u * tt * cy2 + ttt * y2,
  };
}

function assignCoordinates(
  block: SubtreeBlock,
  x: number,
  topY: number,
  config: LayoutConfig
) {
  if (block.side === 'left') {
    // x represents the right anchor edge when growing leftwards
    block.x = x - block.width;
  } else {
    block.x = x;
  }
  block.y = topY + (block.subtreeHeight - block.height) / 2;

  if (block.children.length === 0) return;

  const totalChildrenHeight = block.children.reduce(
    (acc, c, idx) => acc + c.subtreeHeight + (idx > 0 ? config.verticalGap : 0),
    0
  );

  const gap = getEdgeGap(block.children, config.horizontalGap);

  let cursorY = topY + (block.subtreeHeight - totalChildrenHeight) / 2;
  for (const child of block.children) {
    const childAnchorX =
      block.side === 'left' ? block.x - gap : block.x + block.width + gap;
    assignCoordinates(child, childAnchorX, cursorY, config);
    cursorY += child.subtreeHeight + config.verticalGap;
  }
}

export function computeMindMapLayout(
  root: MindNode,
  direction: LayoutDirection,
  partialConfig?: Partial<LayoutConfig>
): ComputedLayout {
  const config: LayoutConfig = { ...DEFAULT_CONFIG, ...partialConfig };
  const rootColor: BranchColorKey = root.color ?? 'indigo';

  const nodes: PositionedNode[] = [];
  const nodeMap = new Map<string, PositionedNode>();
  const edges: EdgeConnection[] = [];

  if (direction === 'right' || root.children.length <= 1 || (!config.forceExpandAll && root.collapsed)) {
    const rootBlock = measureNodeBlock(root, 0, 'right', rootColor, null, config);
    rootBlock.side = 'center';
    assignCoordinates(rootBlock, 0, -rootBlock.subtreeHeight / 2, config);

    const collect = (b: SubtreeBlock) => {
      const pNode: PositionedNode = {
        id: b.node.id,
        node: b.node,
        parentId: b.parentId,
        depth: b.depth,
        side: b.side,
        branchColor: b.branchColor,
        shape: b.shape,
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
        titleLines: b.titleLines,
        descLines: b.descLines,
        imageBox: b.imageOffset
          ? {
              x: b.x + b.imageOffset.dx,
              y: b.y + b.imageOffset.dy,
              width: b.imageOffset.width,
              height: b.imageOffset.height,
              radius: b.imageOffset.radius,
            }
          : undefined,
        totalDescendants: b.totalDescendants,
        hasChildren: b.hasChildren,
        isCollapsed: b.isCollapsed,
        hasNotes: b.hasNotes,
      };
      nodes.push(pNode);
      nodeMap.set(pNode.id, pNode);

      for (const child of b.children) {
        const x1 = b.x + b.width;
        const y1 = b.y + b.height / 2;
        const x2 = child.x;
        const y2 = child.y + child.height / 2;
        const dx = (x2 - x1) * 0.5;
        const cx1 = x1 + dx;
        const cy1 = y1;
        const cx2 = x2 - dx;
        const cy2 = y2;
        const mid = cubicBezierPoint(0.56, x1, y1, cx1, cy1, cx2, cy2, x2, y2);
        edges.push({
          id: `${b.node.id}->${child.node.id}`,
          fromId: b.node.id,
          toId: child.node.id,
          x1,
          y1,
          x2,
          y2,
          cx1,
          cy1,
          cx2,
          cy2,
          midX: mid.x,
          midY: mid.y,
          label: child.connectorLabel,
          labelWidth: child.connectorLabelWidth,
          branchColor: child.branchColor,
          depth: child.depth,
        });
        collect(child);
      }
    };
    collect(rootBlock);
  } else {
    // Bilateral balanced layout: split root's depth-1 branches between right and left sides
    const rootSelf = measureNodeBlock(
      { ...root, children: [] },
      0,
      'center',
      rootColor,
      null,
      config
    );
    rootSelf.hasChildren = root.children.length > 0;
    rootSelf.totalDescendants = countDescendants(root);
    rootSelf.isCollapsed = false;

    const rightBlocks: SubtreeBlock[] = [];
    const leftBlocks: SubtreeBlock[] = [];

    // Greedy height-balanced split preserving index order cleanly
    const measuredAll = root.children.map((child, idx) => {
      const cColor = child.color ?? AUTO_BRANCH_COLORS[idx % AUTO_BRANCH_COLORS.length];
      return {
        child,
        idx,
        cColor,
        probe: measureNodeBlock(child, 1, 'right', cColor, root.id, config),
      };
    });

    let rightHeight = 0;
    let leftHeight = 0;
    for (const item of measuredAll) {
      if (rightHeight <= leftHeight) {
        const b = measureNodeBlock(item.child, 1, 'right', item.cColor, root.id, config);
        rightBlocks.push(b);
        rightHeight += b.subtreeHeight + config.verticalGap;
      } else {
        const b = measureNodeBlock(item.child, 1, 'left', item.cColor, root.id, config);
        leftBlocks.push(b);
        leftHeight += b.subtreeHeight + config.verticalGap;
      }
    }

    const totalRightH = rightBlocks.reduce(
      (acc, b, i) => acc + b.subtreeHeight + (i > 0 ? config.verticalGap : 0),
      0
    );
    const totalLeftH = leftBlocks.reduce(
      (acc, b, i) => acc + b.subtreeHeight + (i > 0 ? config.verticalGap : 0),
      0
    );

    const rootX = -rootSelf.width / 2;
    const rootY = -rootSelf.height / 2;
    rootSelf.x = rootX;
    rootSelf.y = rootY;

    const rightGap = getEdgeGap(rightBlocks, config.horizontalGap);
    let rCursor = -totalRightH / 2;
    for (const b of rightBlocks) {
      assignCoordinates(b, rootX + rootSelf.width + rightGap, rCursor, config);
      rCursor += b.subtreeHeight + config.verticalGap;
    }

    const leftGap = getEdgeGap(leftBlocks, config.horizontalGap);
    let lCursor = -totalLeftH / 2;
    for (const b of leftBlocks) {
      assignCoordinates(b, rootX - leftGap, lCursor, config);
      lCursor += b.subtreeHeight + config.verticalGap;
    }

    const pushRoot: PositionedNode = {
      id: rootSelf.node.id,
      node: root,
      parentId: null,
      depth: 0,
      side: 'center',
      branchColor: rootColor,
      shape: rootSelf.shape,
      x: rootSelf.x,
      y: rootSelf.y,
      width: rootSelf.width,
      height: rootSelf.height,
      titleLines: rootSelf.titleLines,
      descLines: rootSelf.descLines,
      imageBox: rootSelf.imageOffset
        ? {
            x: rootSelf.x + rootSelf.imageOffset.dx,
            y: rootSelf.y + rootSelf.imageOffset.dy,
            width: rootSelf.imageOffset.width,
            height: rootSelf.imageOffset.height,
            radius: rootSelf.imageOffset.radius,
          }
        : undefined,
      totalDescendants: rootSelf.totalDescendants,
      hasChildren: rootSelf.hasChildren,
      isCollapsed: false,
      hasNotes: rootSelf.hasNotes,
    };
    nodes.push(pushRoot);
    nodeMap.set(pushRoot.id, pushRoot);

    const collectSide = (b: SubtreeBlock, parentBlock: PositionedNode) => {
      const pNode: PositionedNode = {
        id: b.node.id,
        node: b.node,
        parentId: b.parentId,
        depth: b.depth,
        side: b.side,
        branchColor: b.branchColor,
        shape: b.shape,
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
        titleLines: b.titleLines,
        descLines: b.descLines,
        imageBox: b.imageOffset
          ? {
              x: b.x + b.imageOffset.dx,
              y: b.y + b.imageOffset.dy,
              width: b.imageOffset.width,
              height: b.imageOffset.height,
              radius: b.imageOffset.radius,
            }
          : undefined,
        totalDescendants: b.totalDescendants,
        hasChildren: b.hasChildren,
        isCollapsed: b.isCollapsed,
        hasNotes: b.hasNotes,
      };
      nodes.push(pNode);
      nodeMap.set(pNode.id, pNode);

      const isLeft = b.side === 'left';
      const x1 = isLeft ? parentBlock.x : parentBlock.x + parentBlock.width;
      const y1 = parentBlock.y + parentBlock.height / 2;
      const x2 = isLeft ? b.x + b.width : b.x;
      const y2 = b.y + b.height / 2;
      const dx = (x2 - x1) * 0.5;
      const cx1 = x1 + dx;
      const cy1 = y1;
      const cx2 = x2 - dx;
      const cy2 = y2;
      const mid = cubicBezierPoint(0.56, x1, y1, cx1, cy1, cx2, cy2, x2, y2);

      edges.push({
        id: `${parentBlock.id}->${b.node.id}`,
        fromId: parentBlock.id,
        toId: b.node.id,
        x1,
        y1,
        x2,
        y2,
        cx1,
        cy1,
        cx2,
        cy2,
        midX: mid.x,
        midY: mid.y,
        label: b.connectorLabel,
        labelWidth: b.connectorLabelWidth,
        branchColor: b.branchColor,
        depth: b.depth,
      });

      for (const child of b.children) {
        collectSide(child, pNode);
      }
    };

    for (const b of rightBlocks) collectSide(b, pushRoot);
    for (const b of leftBlocks) collectSide(b, pushRoot);
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    // Include extra space for expand/collapse pill badge (26px) on nodes with children
    const leftPad = n.side === 'left' && n.hasChildren ? 28 : 0;
    const rightPad = n.side !== 'left' && n.hasChildren ? 28 : 0;
    minX = Math.min(minX, n.x - leftPad);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.width + rightPad);
    maxY = Math.max(maxY, n.y + n.height);
  }

  if (!Number.isFinite(minX)) {
    minX = -100;
    minY = -40;
    maxX = 100;
    maxY = 40;
  }

  return {
    nodes,
    nodeMap,
    edges,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
  };
}
