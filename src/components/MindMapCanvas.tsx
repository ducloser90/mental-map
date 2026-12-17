import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Copy,
  Diamond,
  Download,
  Edit3,
  FileText,
  FoldHorizontal,
  GitBranch,
  Image as ImageIcon,
  Maximize2,
  Minus,
  Plus,
  LocateFixed,
  Square,
  Trash2,
  UnfoldHorizontal,
  Upload,
} from 'lucide-react';
import {
  ComputedLayout,
  LayoutDirection,
  MindNode,
  NodeShape,
  PositionedNode,
} from '../types/mindmap';
import { getNodeVisualStyle } from '../utils/colors';
import { computeMindMapLayout } from '../utils/layout';
import { updateNode, isDescendant } from '../utils/treeOps';

export interface MindMapCanvasHandle {
  fitToScreen: () => void;
  centerRoot: () => void;
  focusNode: (nodeId: string) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  startInlineEdit: (nodeId: string) => void;
}

interface MindMapCanvasProps {
  root: MindNode;
  layoutDirection: LayoutDirection;
  selectedNodeId: string;
  searchQuery: string;
  isDark: boolean;
  onSelectNode: (nodeId: string) => void;
  onOpenInspector: () => void;
  onToggleCollapse: (nodeId: string) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onChangeLayout: (dir: LayoutDirection) => void;
  onAddChild: (parentId: string, shape?: NodeShape) => void;
  onAddSibling: (targetId: string) => void;
  onRenameNode: (nodeId: string, newTitle: string) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onMoveNode: (
    sourceId: string,
    targetId: string,
    position: 'inside' | 'before' | 'after'
  ) => void;
  onResizeNode: (
    nodeId: string,
    customWidth?: number,
    customHeight?: number
  ) => void;
  onUpdateConnectorLabel: (nodeId: string, label?: string) => void;
  onChangeNodeShape: (nodeId: string, shape: NodeShape) => void;
  onAttachImage: (nodeId: string, file: File) => void;
  onSaveNodeAsObject: (nodeId: string) => void;
  onExportNodeObject: (nodeId: string) => void;
  onUploadObjectIntoNode: (parentId: string, file: File) => void;
}

interface DragState {
  sourceId: string;
  sourceTitle: string;
  startClientX: number;
  startClientY: number;
  currentClientX: number;
  currentClientY: number;
  active: boolean;
  dropTargetId: string | null;
  dropPosition: 'inside' | 'before' | 'after' | null;
}

interface ContextMenuState {
  nodeId: string;
  x: number;
  y: number;
}

export const MindMapCanvas = forwardRef<MindMapCanvasHandle, MindMapCanvasProps>(
  (
    {
      root,
      layoutDirection,
      selectedNodeId,
      searchQuery,
      isDark,
      onSelectNode,
      onOpenInspector,
      onToggleCollapse,
      onExpandAll,
      onCollapseAll,
      onChangeLayout,
      onAddChild,
      onAddSibling,
      onRenameNode,
      onDuplicateNode,
      onDeleteNode,
      onMoveNode,
      onResizeNode,
      onUpdateConnectorLabel,
      onChangeNodeShape,
      onAttachImage,
      onSaveNodeAsObject,
      onExportNodeObject,
      onUploadObjectIntoNode,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [zoom, setZoom] = useState(1);
    const [pan, setPan] = useState({ x: 160, y: 340 });
    const [hasInitializedView, setHasInitializedView] = useState(false);

    const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
    const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
    const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
    const [editDraft, setEditDraft] = useState('');
    const inlineInputRef = useRef<HTMLInputElement>(null);

    const [editingEdgeNodeId, setEditingEdgeNodeId] = useState<string | null>(
      null
    );
    const [edgeDraft, setEdgeDraft] = useState('');
    const edgeInputRef = useRef<HTMLInputElement>(null);

    const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(
      null
    );
    const nodeImageInputRef = useRef<HTMLInputElement>(null);
    const pendingImageNodeIdRef = useRef<string | null>(null);
    const nodeObjectInputRef = useRef<HTMLInputElement>(null);
    const pendingObjectTargetIdRef = useRef<string | null>(null);

    // Anchor preservation across collapse/expand
    const anchorRef = useRef<{
      nodeId: string;
      oldX: number;
      oldY: number;
    } | null>(null);

    // Panning state
    const panDragRef = useRef<{
      active: boolean;
      startX: number;
      startY: number;
      origPanX: number;
      origPanY: number;
    } | null>(null);

    // Drag-and-drop node reparenting state
    const [dragState, setDragState] = useState<DragState | null>(null);
    const dragRef = useRef<DragState | null>(null);

    // Node resize state
    const [resizeState, setResizeState] = useState<{
      nodeId: string;
      mode: 'width' | 'height' | 'both';
      side: 'center' | 'left' | 'right';
      minWidth: number;
      maxHeight: number;
      startClientX: number;
      startClientY: number;
      origWidth: number;
      origHeight: number;
      currentWidth: number;
      currentHeight: number;
    } | null>(null);
    const resizeRef = useRef<typeof resizeState>(null);

    const effectiveRoot = useMemo(() => {
      if (!resizeState) return root;
      return updateNode(root, resizeState.nodeId, (n) => ({
        ...n,
        customWidth:
          resizeState.mode === 'width' || resizeState.mode === 'both'
            ? resizeState.currentWidth
            : n.customWidth,
        customHeight:
          resizeState.mode === 'height' || resizeState.mode === 'both'
            ? resizeState.currentHeight
            : n.customHeight,
      }));
    }, [root, resizeState]);

    const layout: ComputedLayout = useMemo(
      () =>
        computeMindMapLayout(effectiveRoot, layoutDirection, {
          includeDescriptions: true,
        }),
      [effectiveRoot, layoutDirection]
    );

    // Apply anchor compensation when layout changes after an expand/collapse click
    useEffect(() => {
      if (!anchorRef.current) return;
      const { nodeId, oldX, oldY } = anchorRef.current;
      anchorRef.current = null;
      const nextNode = layout.nodeMap.get(nodeId);
      if (nextNode) {
        const dx = nextNode.x - oldX;
        const dy = nextNode.y - oldY;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          setPan((prev) => ({
            x: prev.x - dx * zoom,
            y: prev.y - dy * zoom,
          }));
        }
      }
    }, [layout, zoom]);

    const fitToScreen = useCallback(() => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pad = 64;
      const availW = Math.max(200, rect.width - pad * 2);
      const availH = Math.max(200, rect.height - pad * 2);
      const targetZoom = Math.min(
        1.25,
        Math.max(
          0.2,
          Math.min(
            availW / Math.max(1, layout.bounds.width),
            availH / Math.max(1, layout.bounds.height)
          )
        )
      );
      const centerX = (layout.bounds.minX + layout.bounds.maxX) / 2;
      const centerY = (layout.bounds.minY + layout.bounds.maxY) / 2;
      setZoom(targetZoom);
      setPan({
        x: rect.width / 2 - centerX * targetZoom,
        y: rect.height / 2 - centerY * targetZoom,
      });
    }, [layout]);

    const centerRoot = useCallback(() => {
      const el = containerRef.current;
      const rootNode = layout.nodeMap.get(root.id);
      if (!el || !rootNode) return;
      const rect = el.getBoundingClientRect();
      const targetZoom = Math.max(0.85, Math.min(1.1, zoom));
      setZoom(targetZoom);
      if (layoutDirection === 'right') {
        setPan({
          x: Math.min(140, rect.width * 0.14) - rootNode.x * targetZoom,
          y: rect.height / 2 - (rootNode.y + rootNode.height / 2) * targetZoom,
        });
      } else {
        setPan({
          x:
            rect.width / 2 -
            (rootNode.x + rootNode.width / 2) * targetZoom,
          y:
            rect.height / 2 -
            (rootNode.y + rootNode.height / 2) * targetZoom,
        });
      }
    }, [layout, root.id, layoutDirection, zoom]);

    const focusNode = useCallback(
      (nodeId: string) => {
        const el = containerRef.current;
        const pNode = layout.nodeMap.get(nodeId);
        if (!el || !pNode) return;
        const rect = el.getBoundingClientRect();
        const screenX = pNode.x * zoom + pan.x;
        const screenY = pNode.y * zoom + pan.y;
        const nodeScreenW = pNode.width * zoom;
        const nodeScreenH = pNode.height * zoom;
        const margin = 80;
        if (
          screenX < margin ||
          screenY < margin ||
          screenX + nodeScreenW > rect.width - margin ||
          screenY + nodeScreenH > rect.height - margin
        ) {
          setPan({
            x: rect.width / 2 - (pNode.x + pNode.width / 2) * zoom,
            y: rect.height / 2 - (pNode.y + pNode.height / 2) * zoom,
          });
        }
      },
      [layout, zoom, pan]
    );

    const startInlineEdit = useCallback(
      (nodeId: string) => {
        const pNode = layout.nodeMap.get(nodeId);
        if (!pNode) return;
        setEditingEdgeNodeId(null);
        setEditingNodeId(nodeId);
        setEditDraft(pNode.node.title);
        setContextMenu(null);
      },
      [layout]
    );

    const startEdgeEdit = useCallback(
      (nodeId: string) => {
        const pNode = layout.nodeMap.get(nodeId);
        if (!pNode || pNode.depth === 0) return;
        setEditingNodeId(null);
        setEditingEdgeNodeId(nodeId);
        setEdgeDraft(pNode.node.connectorLabel ?? '');
        setContextMenu(null);
        setTimeout(() => {
          edgeInputRef.current?.focus();
          edgeInputRef.current?.select();
        }, 15);
      },
      [layout]
    );

    useImperativeHandle(
      ref,
      () => ({
        fitToScreen,
        centerRoot,
        focusNode,
        zoomIn: () => setZoom((z) => Math.min(2.5, Number((z * 1.18).toFixed(3)))),
        zoomOut: () => setZoom((z) => Math.max(0.18, Number((z / 1.18).toFixed(3)))),
        startInlineEdit,
      }),
      [fitToScreen, centerRoot, focusNode, startInlineEdit]
    );

    // Initial fit on first mount
    useEffect(() => {
      if (!hasInitializedView && containerRef.current) {
        fitToScreen();
        setHasInitializedView(true);
      }
    }, [hasInitializedView, fitToScreen]);

    useEffect(() => {
      if (editingNodeId) {
        setTimeout(() => {
          inlineInputRef.current?.focus();
          inlineInputRef.current?.select();
        }, 10);
      }
    }, [editingNodeId]);

    // Close context menu on outside click
    useEffect(() => {
      if (!contextMenu) return;
      const close = () => setContextMenu(null);
      window.addEventListener('pointerdown', close);
      return () => window.removeEventListener('pointerdown', close);
    }, [contextMenu]);

    // Screen to world coordinates
    const clientToWorld = useCallback(
      (clientX: number, clientY: number) => {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return { x: 0, y: 0 };
        return {
          x: (clientX - rect.left - pan.x) / zoom,
          y: (clientY - rect.top - pan.y) / zoom,
        };
      },
      [pan, zoom]
    );

    // Wheel zoom toward cursor
    const handleWheel = useCallback(
      (e: React.WheelEvent<HTMLDivElement>) => {
        e.preventDefault();
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;

        // Trackpad pinch or Ctrl+wheel -> zoom; regular two-finger pan if no ctrl?
        // Actually in mind maps, wheel zoom toward pointer is expected unless shift/trackpad pan.
        // Let's support both: ctrlKey or standard wheel zooms cleanly, trackpad horizontal deltaX pans!
        if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaX) > 2) {
          setPan((prev) => ({
            x: prev.x - e.deltaX,
            y: prev.y - e.deltaY,
          }));
          return;
        }

        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const worldX = (mouseX - pan.x) / zoom;
        const worldY = (mouseY - pan.y) / zoom;

        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        const nextZoom = Math.min(2.5, Math.max(0.18, zoom * factor));

        setZoom(nextZoom);
        setPan({
          x: mouseX - worldX * nextZoom,
          y: mouseY - worldY * nextZoom,
        });
      },
      [pan, zoom]
    );

    // Canvas background pan start
    const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.button !== 1) return;
      if (editingNodeId) return;
      setContextMenu(null);
      panDragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
    };

    // Node pointer down -> potential drag-and-drop
    const handleNodePointerDown = (
      e: React.PointerEvent<SVGGElement>,
      pNode: PositionedNode
    ) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      setContextMenu(null);
      onSelectNode(pNode.id);

      // Root cannot be dragged to reparent
      if (pNode.depth === 0 || editingNodeId === pNode.id) return;

      const initial: DragState = {
        sourceId: pNode.id,
        sourceTitle: pNode.node.title,
        startClientX: e.clientX,
        startClientY: e.clientY,
        currentClientX: e.clientX,
        currentClientY: e.clientY,
        active: false,
        dropTargetId: null,
        dropPosition: null,
      };
      dragRef.current = initial;
    };

    // Resize handle pointer down
    const handleResizePointerDown = (
      e: React.PointerEvent<SVGGElement>,
      pNode: PositionedNode,
      mode: 'width' | 'height' | 'both'
    ) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      setContextMenu(null);
      onSelectNode(pNode.id);

      const initial = {
        nodeId: pNode.id,
        mode,
        side: pNode.side,
        minWidth:
          pNode.shape === 'media'
            ? 140
            : pNode.shape === 'diamond'
              ? 120
              : 104,
        maxHeight: pNode.shape === 'media' ? 680 : 480,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origWidth: pNode.width,
        origHeight: pNode.height,
        currentWidth: pNode.width,
        currentHeight: pNode.height,
      };
      resizeRef.current = initial;
      setResizeState(initial);
    };

    // Global pointer move / up for panning, resizing, and node drag-drop
    useEffect(() => {
      const handlePointerMove = (e: PointerEvent) => {
        if (resizeRef.current) {
          const r = resizeRef.current;
          const dxWorld = (e.clientX - r.startClientX) / zoom;
          const dyWorld = (e.clientY - r.startClientY) / zoom;
          const signedDx = r.side === 'left' ? -dxWorld : dxWorld;

          const nextWidth =
            r.mode === 'width' || r.mode === 'both'
              ? Math.max(
                  r.minWidth,
                  Math.min(640, Math.round(r.origWidth + signedDx))
                )
              : r.origWidth;
          const nextHeight =
            r.mode === 'height' || r.mode === 'both'
              ? Math.max(
                  38,
                  Math.min(r.maxHeight, Math.round(r.origHeight + dyWorld))
                )
              : r.origHeight;

          const updated = {
            ...r,
            currentWidth: nextWidth,
            currentHeight: nextHeight,
          };
          resizeRef.current = updated;
          setResizeState(updated);
          return;
        }

        if (panDragRef.current?.active) {
          const dx = e.clientX - panDragRef.current.startX;
          const dy = e.clientY - panDragRef.current.startY;
          setPan({
            x: panDragRef.current.origPanX + dx,
            y: panDragRef.current.origPanY + dy,
          });
          return;
        }

        if (dragRef.current) {
          const d = dragRef.current;
          const dist = Math.hypot(
            e.clientX - d.startClientX,
            e.clientY - d.startClientY
          );
          const isActive = d.active || dist > 6;
          if (!isActive) return;

          const world = clientToWorld(e.clientX, e.clientY);
          let dropTargetId: string | null = null;
          let dropPosition: 'inside' | 'before' | 'after' | null = null;

          // Hit test candidate nodes with generous bounding margin
          for (const candidate of layout.nodes) {
            if (candidate.id === d.sourceId) continue;
            if (isDescendant(root, d.sourceId, candidate.id)) continue;

            const pad = 10;
            if (
              world.x >= candidate.x - pad &&
              world.x <= candidate.x + candidate.width + pad &&
              world.y >= candidate.y - pad &&
              world.y <= candidate.y + candidate.height + pad
            ) {
              dropTargetId = candidate.id;
              if (candidate.depth === 0) {
                dropPosition = 'inside';
              } else {
                const relY = (world.y - candidate.y) / candidate.height;
                if (relY < 0.25) dropPosition = 'before';
                else if (relY > 0.75) dropPosition = 'after';
                else dropPosition = 'inside';
              }
              break;
            }
          }

          const nextState: DragState = {
            ...d,
            active: true,
            currentClientX: e.clientX,
            currentClientY: e.clientY,
            dropTargetId,
            dropPosition,
          };
          dragRef.current = nextState;
          setDragState(nextState);
        }
      };

      const handlePointerUp = () => {
        if (resizeRef.current) {
          const r = resizeRef.current;
          resizeRef.current = null;
          const finalLayoutNode = layout.nodeMap.get(r.nodeId);
          const committedW =
            r.mode === 'width' || r.mode === 'both'
              ? finalLayoutNode?.width ?? r.currentWidth
              : finalLayoutNode?.node.customWidth;
          const committedH =
            r.mode === 'height' || r.mode === 'both'
              ? finalLayoutNode?.height ?? r.currentHeight
              : finalLayoutNode?.node.customHeight;
          setResizeState(null);
          if (
            r.currentWidth !== r.origWidth ||
            r.currentHeight !== r.origHeight
          ) {
            onResizeNode(r.nodeId, committedW, committedH);
          }
        }
        if (panDragRef.current?.active) {
          panDragRef.current = null;
        }
        if (dragRef.current) {
          const d = dragRef.current;
          dragRef.current = null;
          setDragState(null);
          if (d.active && d.dropTargetId && d.dropPosition) {
            onMoveNode(d.sourceId, d.dropTargetId, d.dropPosition);
          }
        }
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      return () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
      };
    }, [clientToWorld, layout.nodeMap, layout.nodes, onMoveNode, onResizeNode, root, zoom]);

    const handleToggleCollapseAnchored = (
      e: React.MouseEvent,
      pNode: PositionedNode
    ) => {
      e.stopPropagation();
      anchorRef.current = {
        nodeId: pNode.id,
        oldX: pNode.x,
        oldY: pNode.y,
      };
      onToggleCollapse(pNode.id);
    };

    const commitInlineEdit = () => {
      if (!editingNodeId) return;
      const trimmed = editDraft.trim();
      if (trimmed) {
        onRenameNode(editingNodeId, trimmed);
      }
      setEditingNodeId(null);
    };

    const commitEdgeEdit = () => {
      if (!editingEdgeNodeId) return;
      const trimmed = edgeDraft.trim();
      onUpdateConnectorLabel(editingEdgeNodeId, trimmed || undefined);
      setEditingEdgeNodeId(null);
    };

    const q = searchQuery.trim().toLowerCase();
    const editingNode = editingNodeId
      ? layout.nodeMap.get(editingNodeId) ?? null
      : null;
    const editingEdge = editingEdgeNodeId
      ? layout.edges.find((e) => e.toId === editingEdgeNodeId) ?? null
      : null;

    const contextNode = contextMenu
      ? layout.nodeMap.get(contextMenu.nodeId) ?? null
      : null;

    const handleCanvasDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault();
      }
    };

    const handleCanvasDrop = (e: React.DragEvent<HTMLDivElement>) => {
      const files = Array.from(e.dataTransfer?.files ?? []);
      const imageFile = files.find((f) => f.type.startsWith('image/'));
      const jsonFile = files.find(
        (f) =>
          f.name.toLowerCase().endsWith('.json') ||
          f.type === 'application/json'
      );
      if (!imageFile && !jsonFile) return;
      e.preventDefault();
      const world = clientToWorld(e.clientX, e.clientY);
      const hitNode = layout.nodes.find(
        (n) =>
          world.x >= n.x &&
          world.x <= n.x + n.width &&
          world.y >= n.y &&
          world.y <= n.y + n.height
      );
      const targetId = hitNode?.id ?? selectedNodeId;
      onSelectNode(targetId);
      if (imageFile) {
        onAttachImage(targetId, imageFile);
      } else if (jsonFile) {
        onUploadObjectIntoNode(targetId, jsonFile);
      }
    };

    return (
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={handleCanvasPointerDown}
        onDragOver={handleCanvasDragOver}
        onDrop={handleCanvasDrop}
        className={`relative flex-1 h-full overflow-hidden select-none ${
          isDark ? 'canvas-dots-dark' : 'canvas-dots-light'
        } ${dragState?.active ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        <input
          ref={nodeImageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            const targetId = pendingImageNodeIdRef.current;
            if (file && targetId) {
              onAttachImage(targetId, file);
            }
            pendingImageNodeIdRef.current = null;
            e.target.value = '';
          }}
        />
        <input
          ref={nodeObjectInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            const targetId = pendingObjectTargetIdRef.current;
            if (file && targetId) {
              onUploadObjectIntoNode(targetId, file);
            }
            pendingObjectTargetIdRef.current = null;
            e.target.value = '';
          }}
        />
        {/* Full interactive SVG layer */}
        <svg className="w-full h-full block">
          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
            {/* Branch Connections */}
            <g>
              {layout.edges.map((edge) => {
                const style = getNodeVisualStyle(
                  edge.branchColor,
                  edge.depth,
                  isDark
                );
                const isEdgeHovered = hoveredEdgeId === edge.id;
                const isHighlighted =
                  isEdgeHovered ||
                  edge.toId === selectedNodeId ||
                  edge.fromId === selectedNodeId ||
                  edge.toId === hoveredNodeId;

                const d = `M ${edge.x1} ${edge.y1} C ${edge.cx1} ${edge.cy1}, ${edge.cx2} ${edge.cy2}, ${edge.x2} ${edge.y2}`;
                const labelBg = isDark ? '#0f172a' : '#ffffff';

                return (
                  <g
                    key={edge.id}
                    onPointerEnter={() => setHoveredEdgeId(edge.id)}
                    onPointerLeave={() =>
                      setHoveredEdgeId((prev) =>
                        prev === edge.id ? null : prev
                      )
                    }
                  >
                    {/* Wide invisible hit target for easy clicking on connector */}
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={18}
                      onPointerDown={(e) => {
                        if (e.button === 0) e.stopPropagation();
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectNode(edge.toId);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        startEdgeEdit(edge.toId);
                      }}
                      className="cursor-pointer"
                    />

                    {/* Visible connector curve */}
                    <path
                      d={d}
                      fill="none"
                      stroke={style.edge}
                      strokeWidth={
                        isHighlighted
                          ? edge.depth === 1
                            ? 3
                            : 2.5
                          : edge.depth === 1
                            ? 2.2
                            : 1.75
                      }
                      strokeOpacity={isHighlighted ? 1 : 0.78}
                      strokeLinecap="round"
                      pointerEvents="none"
                    />

                    {/* Connector Text Label Pill */}
                    {edge.label && editingEdgeNodeId !== edge.toId && (
                      <g
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectNode(edge.toId);
                          startEdgeEdit(edge.toId);
                        }}
                        className="cursor-pointer"
                      >
                        <title>Click to edit connector text</title>
                        <rect
                          x={edge.midX - edge.labelWidth / 2}
                          y={edge.midY - 10}
                          width={edge.labelWidth}
                          height={20}
                          rx={10}
                          fill={labelBg}
                          stroke={isEdgeHovered ? '#4f46e5' : style.edge}
                          strokeWidth={isEdgeHovered ? 1.5 : 1.15}
                        />
                        <text
                          x={edge.midX}
                          y={edge.midY + 3.6}
                          textAnchor="middle"
                          fill={style.text}
                          style={{
                            fontFamily: "'DM Sans', sans-serif",
                            fontWeight: 500,
                            fontSize: '11px',
                          }}
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}

                    {/* Hover "+ label" hint when connector has no label yet */}
                    {!edge.label &&
                      isEdgeHovered &&
                      !dragState?.active &&
                      !resizeState &&
                      editingEdgeNodeId !== edge.toId && (
                        <g
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectNode(edge.toId);
                            startEdgeEdit(edge.toId);
                          }}
                          className="cursor-pointer"
                        >
                          <title>Add text to connector</title>
                          <rect
                            x={edge.midX - 24}
                            y={edge.midY - 9.5}
                            width={48}
                            height={19}
                            rx={9.5}
                            fill={labelBg}
                            stroke={style.edge}
                            strokeWidth={1.15}
                            strokeDasharray="3 2"
                          />
                          <text
                            x={edge.midX}
                            y={edge.midY + 3.5}
                            textAnchor="middle"
                            fill={style.descText}
                            style={{
                              fontFamily: "'DM Sans', sans-serif",
                              fontWeight: 500,
                              fontSize: '10.5px',
                            }}
                          >
                            + text
                          </text>
                        </g>
                      )}
                  </g>
                );
              })}
            </g>

            {/* Nodes */}
            <g>
              {layout.nodes.map((pNode) => {
                const style = getNodeVisualStyle(
                  pNode.branchColor,
                  pNode.depth,
                  isDark
                );
                const isRoot = pNode.depth === 0;
                const isSelected = pNode.id === selectedNodeId;
                const isHovered = pNode.id === hoveredNodeId;
                const isDraggedSource =
                  dragState?.active && dragState.sourceId === pNode.id;
                const isDropInside =
                  dragState?.active &&
                  dragState.dropTargetId === pNode.id &&
                  dragState.dropPosition === 'inside';
                const isDropBefore =
                  dragState?.active &&
                  dragState.dropTargetId === pNode.id &&
                  dragState.dropPosition === 'before';
                const isDropAfter =
                  dragState?.active &&
                  dragState.dropTargetId === pNode.id &&
                  dragState.dropPosition === 'after';

                const isSearchMatch =
                  q.length > 0 &&
                  `${pNode.node.title} ${pNode.node.description ?? ''} ${pNode.node.notes ?? ''} ${pNode.node.imageAlt ?? ''}`
                    .toLowerCase()
                    .includes(q);

                const isDiamond = pNode.shape === 'diamond';
                const isMedia = pNode.shape === 'media';
                const padX = isMedia ? (isRoot ? 16 : 14) : isRoot ? 20 : 16;
                const padY = isMedia ? (isRoot ? 12 : 10) : isRoot ? 14 : 10;
                const rx = isRoot ? 14 : pNode.depth === 1 ? 11 : 9;
                const titleLineH = isRoot ? 21 : 18;
                const descLineH = 15;
                const cx = pNode.x + pNode.width / 2;
                const cy = pNode.y + pNode.height / 2;
                const diamondPoints = `${cx},${pNode.y} ${pNode.x + pNode.width},${cy} ${cx},${pNode.y + pNode.height} ${pNode.x},${cy}`;
                const totalTextH =
                  pNode.titleLines.length * titleLineH +
                  (pNode.descLines.length > 0
                    ? 5 + pNode.descLines.length * descLineH
                    : 0);
                const mediaTextTop =
                  isMedia && pNode.imageBox
                    ? pNode.imageBox.y - pNode.y + pNode.imageBox.height + 10
                    : padY;
                const baseTextOffsetY = isDiamond
                  ? (pNode.height - totalTextH) / 2
                  : mediaTextTop;
                const textX = isDiamond ? cx : pNode.x + padX;

                // Expand/Collapse toggle placement
                const toggleCX =
                  pNode.side === 'left'
                    ? pNode.x - 13
                    : pNode.x + pNode.width + 13;
                const toggleCY = pNode.y + pNode.height / 2;

                // Quick add-child hover button placement
                const quickAddCX =
                  pNode.side === 'left'
                    ? pNode.hasChildren
                      ? pNode.x - 36
                      : pNode.x - 14
                    : pNode.hasChildren
                      ? pNode.x + pNode.width + 36
                      : pNode.x + pNode.width + 14;

                return (
                  <g
                    key={pNode.id}
                    opacity={isDraggedSource ? 0.35 : 1}
                    onPointerDown={(e) => handleNodePointerDown(e, pNode)}
                    onPointerEnter={() => setHoveredNodeId(pNode.id)}
                    onPointerLeave={() =>
                      setHoveredNodeId((prev) =>
                        prev === pNode.id ? null : prev
                      )
                    }
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      startInlineEdit(pNode.id);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onSelectNode(pNode.id);
                      const rect =
                        containerRef.current?.getBoundingClientRect();
                      if (!rect) return;
                      setContextMenu({
                        nodeId: pNode.id,
                        x: Math.max(12, Math.min(rect.width - 220, e.clientX - rect.left)),
                        y: Math.max(12, Math.min(rect.height - 400, e.clientY - rect.top)),
                      });
                    }}
                    className="cursor-pointer"
                  >
                    {/* Drop Before / After sibling insertion line */}
                    {isDropBefore && (
                      <line
                        x1={pNode.x}
                        y1={pNode.y - 6}
                        x2={pNode.x + pNode.width}
                        y2={pNode.y - 6}
                        stroke="#4f46e5"
                        strokeWidth={3}
                        strokeLinecap="round"
                      />
                    )}
                    {isDropAfter && (
                      <line
                        x1={pNode.x}
                        y1={pNode.y + pNode.height + 6}
                        x2={pNode.x + pNode.width}
                        y2={pNode.y + pNode.height + 6}
                        stroke="#4f46e5"
                        strokeWidth={3}
                        strokeLinecap="round"
                      />
                    )}

                    {/* Selection or Drop-Inside Focus Halo */}
                    {(isSelected || isDropInside || isSearchMatch) &&
                      (isDiamond ? (
                        <polygon
                          points={`${cx},${pNode.y - 5} ${pNode.x + pNode.width + 6},${cy} ${cx},${pNode.y + pNode.height + 5} ${pNode.x - 6},${cy}`}
                          fill="none"
                          stroke={
                            isDropInside
                              ? '#10b981'
                              : isSearchMatch && !isSelected
                                ? '#f59e0b'
                                : '#6366f1'
                          }
                          strokeWidth={2}
                          strokeLinejoin="round"
                          strokeDasharray={isDropInside ? '5 3' : undefined}
                        />
                      ) : (
                        <rect
                          x={pNode.x - 4}
                          y={pNode.y - 4}
                          width={pNode.width + 8}
                          height={pNode.height + 8}
                          rx={rx + 3}
                          ry={rx + 3}
                          fill="none"
                          stroke={
                            isDropInside
                              ? '#10b981'
                              : isSearchMatch && !isSelected
                                ? '#f59e0b'
                                : '#6366f1'
                          }
                          strokeWidth={2}
                          strokeDasharray={isDropInside ? '5 3' : undefined}
                        />
                      ))}

                    {/* Node Card / Condition Diamond */}
                    {isDiamond ? (
                      <polygon
                        points={diamondPoints}
                        fill={style.bg}
                        stroke={style.border}
                        strokeWidth={isRoot ? 2 : isHovered ? 1.75 : 1.35}
                        strokeLinejoin="round"
                      />
                    ) : (
                      <rect
                        x={pNode.x}
                        y={pNode.y}
                        width={pNode.width}
                        height={pNode.height}
                        rx={rx}
                        ry={rx}
                        fill={style.bg}
                        stroke={style.border}
                        strokeWidth={isRoot ? 2 : isHovered ? 1.75 : 1.25}
                      />
                    )}

                    {/* Media Image Frame inside Card */}
                    {isMedia && pNode.imageBox && (() => {
                      const box = pNode.imageBox;
                      const clipId = `canvas-media-clip-${pNode.id}`;
                      const frameFill = isDark ? '#1e293b' : '#f1f5f9';
                      if (pNode.node.imageUrl) {
                        return (
                          <g>
                            <defs>
                              <clipPath id={clipId}>
                                <rect
                                  x={box.x}
                                  y={box.y}
                                  width={box.width}
                                  height={box.height}
                                  rx={box.radius}
                                  ry={box.radius}
                                />
                              </clipPath>
                            </defs>
                            <rect
                              x={box.x}
                              y={box.y}
                              width={box.width}
                              height={box.height}
                              rx={box.radius}
                              ry={box.radius}
                              fill={frameFill}
                            />
                            <image
                              href={pNode.node.imageUrl}
                              x={box.x}
                              y={box.y}
                              width={box.width}
                              height={box.height}
                              preserveAspectRatio="xMidYMid slice"
                              clipPath={`url(#${clipId})`}
                            />
                            <rect
                              x={box.x}
                              y={box.y}
                              width={box.width}
                              height={box.height}
                              rx={box.radius}
                              ry={box.radius}
                              fill="none"
                              stroke={style.border}
                              strokeOpacity={0.55}
                              strokeWidth={0.9}
                            />
                          </g>
                        );
                      }
                      const icx = box.x + box.width / 2;
                      const icy = box.y + box.height / 2;
                      return (
                        <g
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectNode(pNode.id);
                            pendingImageNodeIdRef.current = pNode.id;
                            nodeImageInputRef.current?.click();
                          }}
                          className="cursor-pointer"
                        >
                          <title>Click to add an image (or drop/paste image)</title>
                          <rect
                            x={box.x}
                            y={box.y}
                            width={box.width}
                            height={box.height}
                            rx={box.radius}
                            ry={box.radius}
                            fill={frameFill}
                            stroke={style.border}
                            strokeWidth={1.1}
                            strokeDasharray="4 3"
                          />
                          {/* Simple vector picture icon */}
                          <rect
                            x={icx - 10}
                            y={icy - 14}
                            width={20}
                            height={15}
                            rx={2.5}
                            fill="none"
                            stroke={style.descText}
                            strokeWidth={1.25}
                          />
                          <circle
                            cx={icx - 4.5}
                            cy={icy - 9}
                            r={1.6}
                            fill={style.descText}
                          />
                          <path
                            d={`M ${icx - 8} ${icy - 1} L ${icx - 2} ${icy - 7} L ${icx + 2} ${icy - 3.5} L ${icx + 5.5} ${icy - 6} L ${icx + 8.5} ${icy - 1}`}
                            fill="none"
                            stroke={style.descText}
                            strokeWidth={1.2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <text
                            x={icx}
                            y={icy + 13}
                            textAnchor="middle"
                            fill={style.descText}
                            style={{
                              fontFamily: "'DM Sans', sans-serif",
                              fontWeight: 500,
                              fontSize: '10.5px',
                            }}
                          >
                            Click or drop image
                          </text>
                        </g>
                      );
                    })()}

                    {/* Subtle note icon if node contains detailed notes */}
                    {pNode.hasNotes && (
                      <g
                        transform={`translate(${isDiamond ? cx - 4.5 : pNode.x + pNode.width - 18}, ${isDiamond ? pNode.y + 11 : isMedia ? pNode.y + mediaTextTop + 1 : pNode.y + 10})`}
                        opacity={0.65}
                      >
                        <title>Node has detailed notes</title>
                        <rect
                          x={0}
                          y={0}
                          width={9}
                          height={11}
                          rx={1.5}
                          fill="none"
                          stroke={style.text}
                          strokeWidth={1.1}
                        />
                        <line
                          x1={2.2}
                          y1={3.5}
                          x2={6.8}
                          y2={3.5}
                          stroke={style.text}
                          strokeWidth={1.1}
                          strokeLinecap="round"
                        />
                        <line
                          x1={2.2}
                          y1={6}
                          x2={6.8}
                          y2={6}
                          stroke={style.text}
                          strokeWidth={1.1}
                          strokeLinecap="round"
                        />
                        <line
                          x1={2.2}
                          y1={8.5}
                          x2={5}
                          y2={8.5}
                          stroke={style.text}
                          strokeWidth={1.1}
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {/* Title Lines */}
                    {pNode.titleLines.length > 0 && (
                      <text
                        x={textX}
                        y={pNode.y + baseTextOffsetY + (isRoot ? 15 : 13)}
                        textAnchor={isDiamond ? 'middle' : undefined}
                        fill={style.text}
                        style={{
                          fontFamily: isRoot || pNode.depth === 1
                            ? "'Plus Jakarta Sans', sans-serif"
                            : "'DM Sans', sans-serif",
                          fontWeight: isRoot || pNode.depth === 1 ? 600 : 500,
                          fontSize: isRoot
                            ? '15px'
                            : pNode.depth === 1
                              ? '13.5px'
                              : '13px',
                        }}
                      >
                        {pNode.titleLines.map((line, i) => (
                          <tspan
                            key={i}
                            x={textX}
                            dy={i === 0 ? 0 : titleLineH}
                          >
                            {line}
                          </tspan>
                        ))}
                      </text>
                    )}

                    {/* Description Preview Lines */}
                    {pNode.descLines.length > 0 && (
                      <text
                        x={textX}
                        y={
                          pNode.y +
                          baseTextOffsetY +
                          (isRoot ? 15 : 13) +
                          (pNode.titleLines.length - 1) * titleLineH +
                          19
                        }
                        textAnchor={isDiamond ? 'middle' : undefined}
                        fill={style.descText}
                        style={{
                          fontFamily: "'DM Sans', sans-serif",
                          fontWeight: 400,
                          fontSize: '11.5px',
                        }}
                      >
                        {pNode.descLines.map((line, i) => (
                          <tspan
                            key={i}
                            x={textX}
                            dy={i === 0 ? 0 : descLineH}
                          >
                            {line}
                          </tspan>
                        ))}
                      </text>
                    )}

                    {/* Expand / Collapse Interactive Control */}
                    {pNode.hasChildren && (
                      <g
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => handleToggleCollapseAnchored(e, pNode)}
                        className="cursor-pointer"
                      >
                        <title>
                          {pNode.isCollapsed
                            ? `Expand ${pNode.totalDescendants} hidden nodes (Space)`
                            : 'Collapse branch (Space)'}
                        </title>
                        {/* Invisible larger hit target for effortless clicking */}
                        <circle
                          cx={toggleCX}
                          cy={toggleCY}
                          r={14}
                          fill="transparent"
                        />
                        {pNode.isCollapsed ? (
                          <>
                            <rect
                              x={
                                toggleCX -
                                Math.max(
                                  12,
                                  (`+${pNode.totalDescendants}`.length * 6.5 +
                                    10) /
                                    2
                                )
                              }
                              y={toggleCY - 10}
                              width={Math.max(
                                24,
                                `+${pNode.totalDescendants}`.length * 6.5 + 10
                              )}
                              height={20}
                              rx={10}
                              fill={style.toggleBg}
                              stroke={style.toggleBorder}
                              strokeWidth={1.5}
                            />
                            <text
                              x={toggleCX}
                              y={toggleCY + 3.5}
                              textAnchor="middle"
                              fill={style.toggleText}
                              style={{
                                fontFamily: "'JetBrains Mono', monospace",
                                fontWeight: 600,
                                fontSize: '10.5px',
                              }}
                            >
                              +{pNode.totalDescendants}
                            </text>
                          </>
                        ) : (
                          <>
                            <circle
                              cx={toggleCX}
                              cy={toggleCY}
                              r={10}
                              fill={isDark ? '#0f172a' : '#ffffff'}
                              stroke={style.toggleBorder}
                              strokeWidth={1.4}
                            />
                            {pNode.side === 'left' ? (
                              <path
                                d={`M ${toggleCX - 2} ${toggleCY - 3.5} L ${toggleCX + 2} ${toggleCY} L ${toggleCX - 2} ${toggleCY + 3.5}`}
                                fill="none"
                                stroke={style.toggleText}
                                strokeWidth={1.6}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            ) : (
                              <path
                                d={`M ${toggleCX + 2} ${toggleCY - 3.5} L ${toggleCX - 2} ${toggleCY} L ${toggleCX + 2} ${toggleCY + 3.5}`}
                                fill="none"
                                stroke={style.toggleText}
                                strokeWidth={1.6}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            )}
                          </>
                        )}
                      </g>
                    )}

                    {/* Quick Add Child Button on Hover or Selection */}
                    {(isHovered || isSelected) &&
                      !dragState?.active &&
                      !resizeState && (
                        <g
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddChild(pNode.id);
                          }}
                          className="cursor-pointer"
                        >
                          <title>Add child node (Tab)</title>
                          <circle
                            cx={quickAddCX}
                            cy={toggleCY}
                            r={10}
                            fill={isDark ? '#1e293b' : '#ffffff'}
                            stroke={isDark ? '#475569' : '#cbd5e1'}
                            strokeWidth={1.25}
                          />
                          <line
                            x1={quickAddCX - 3.5}
                            y1={toggleCY}
                            x2={quickAddCX + 3.5}
                            y2={toggleCY}
                            stroke={isDark ? '#e2e8f0' : '#334155'}
                            strokeWidth={1.5}
                            strokeLinecap="round"
                          />
                          <line
                            x1={quickAddCX}
                            y1={toggleCY - 3.5}
                            x2={quickAddCX}
                            y2={toggleCY + 3.5}
                            stroke={isDark ? '#e2e8f0' : '#334155'}
                            strokeWidth={1.5}
                            strokeLinecap="round"
                          />
                        </g>
                      )}

                    {/* Resize Handles on Selected Node */}
                    {isSelected &&
                      editingNodeId !== pNode.id &&
                      !dragState?.active && (() => {
                        const outerX =
                          pNode.side === 'left'
                            ? pNode.x
                            : pNode.x + pNode.width;
                        const bottomY = pNode.y + pNode.height;
                        const centerX = pNode.x + pNode.width / 2;
                        const centerY = pNode.y + pNode.height / 2;

                        return (
                          <g>
                            {isDiamond && (
                              <rect
                                x={pNode.x}
                                y={pNode.y}
                                width={pNode.width}
                                height={pNode.height}
                                fill="none"
                                stroke="#6366f1"
                                strokeOpacity={0.35}
                                strokeWidth={1}
                                strokeDasharray="3 3"
                                pointerEvents="none"
                              />
                            )}
                            {/* Outer-edge Width Resize Handle */}
                            <g
                              onPointerDown={(e) =>
                                handleResizePointerDown(e, pNode, 'width')
                              }
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                onResizeNode(
                                  pNode.id,
                                  undefined,
                                  pNode.node.customHeight
                                );
                              }}
                              style={{ cursor: 'ew-resize' }}
                            >
                              <title>
                                Drag to resize width (double-click to reset)
                              </title>
                              <rect
                                x={
                                  pNode.side === 'left'
                                    ? outerX - 3
                                    : outerX - 7
                                }
                                y={pNode.y + 6}
                                width={10}
                                height={Math.max(16, pNode.height - 14)}
                                fill="transparent"
                              />
                              <rect
                                x={outerX - 2.5}
                                y={centerY - 8}
                                width={5}
                                height={16}
                                rx={2.5}
                                fill="#ffffff"
                                stroke="#4f46e5"
                                strokeWidth={1.5}
                              />
                            </g>

                            {/* Bottom-edge Height Resize Handle */}
                            <g
                              onPointerDown={(e) =>
                                handleResizePointerDown(e, pNode, 'height')
                              }
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                onResizeNode(
                                  pNode.id,
                                  pNode.node.customWidth,
                                  undefined
                                );
                              }}
                              style={{ cursor: 'ns-resize' }}
                            >
                              <title>
                                Drag to resize height (double-click to reset)
                              </title>
                              <rect
                                x={pNode.x + 8}
                                y={bottomY - 5}
                                width={Math.max(20, pNode.width - 18)}
                                height={10}
                                fill="transparent"
                              />
                              <rect
                                x={centerX - 8}
                                y={bottomY - 2.5}
                                width={16}
                                height={5}
                                rx={2.5}
                                fill="#ffffff"
                                stroke="#4f46e5"
                                strokeWidth={1.5}
                              />
                            </g>

                            {/* Corner Both-Axes Resize Handle */}
                            <g
                              onPointerDown={(e) =>
                                handleResizePointerDown(e, pNode, 'both')
                              }
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                onResizeNode(pNode.id, undefined, undefined);
                              }}
                              style={{
                                cursor:
                                  pNode.side === 'left'
                                    ? 'nesw-resize'
                                    : 'nwse-resize',
                              }}
                            >
                              <title>
                                Drag to resize width & height (double-click to
                                reset)
                              </title>
                              <circle
                                cx={outerX}
                                cy={bottomY}
                                r={9}
                                fill="transparent"
                              />
                              <rect
                                x={outerX - 4.5}
                                y={bottomY - 4.5}
                                width={9}
                                height={9}
                                rx={2.5}
                                fill="#4f46e5"
                                stroke="#ffffff"
                                strokeWidth={1.5}
                              />
                            </g>

                            {/* Live Dimension Indicator while resizing */}
                            {resizeState?.nodeId === pNode.id && (
                              <g pointerEvents="none">
                                <rect
                                  x={centerX - 42}
                                  y={pNode.y - 26}
                                  width={84}
                                  height={20}
                                  rx={6}
                                  fill="#0f172a"
                                />
                                <text
                                  x={centerX}
                                  y={pNode.y - 12.5}
                                  textAnchor="middle"
                                  fill="#f8fafc"
                                  style={{
                                    fontFamily: "'JetBrains Mono', monospace",
                                    fontSize: '10.5px',
                                    fontWeight: 600,
                                  }}
                                >
                                  {Math.round(pNode.width)} ×{' '}
                                  {Math.round(pNode.height)}
                                </text>
                              </g>
                            )}
                          </g>
                        );
                      })()}
                  </g>
                );
              })}
            </g>
          </g>
        </svg>

        {/* Inline Title Editor Overlay */}
        {editingNode && (() => {
          const mediaTopOffset =
            editingNode.shape === 'media' && editingNode.imageBox
              ? editingNode.imageBox.y -
                editingNode.y +
                editingNode.imageBox.height +
                4
              : 0;
          return (
            <div
              style={{
                left: editingNode.x * zoom + pan.x,
                top: (editingNode.y + mediaTopOffset) * zoom + pan.y,
                width: Math.max(180, editingNode.width * zoom),
                minHeight: Math.max(
                  36,
                  (editingNode.height - mediaTopOffset) * zoom
                ),
              }}
              className="absolute z-30 flex items-center"
            >
              <input
                ref={inlineInputRef}
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value)}
                onBlur={commitInlineEdit}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') commitInlineEdit();
                  if (e.key === 'Escape') setEditingNodeId(null);
                }}
                className="w-full h-full px-3 py-2 text-sm font-medium rounded-xl border-2 border-indigo-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-lg outline-none"
              />
            </div>
          );
        })()}

        {/* Inline Connector Label Editor Overlay */}
        {editingEdge && (
          <div
            style={{
              left: editingEdge.midX * zoom + pan.x - 75,
              top: editingEdge.midY * zoom + pan.y - 15,
              width: 150,
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute z-30"
          >
            <input
              ref={edgeInputRef}
              value={edgeDraft}
              onChange={(e) => setEdgeDraft(e.target.value)}
              onBlur={commitEdgeEdit}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') commitEdgeEdit();
                if (e.key === 'Escape') setEditingEdgeNodeId(null);
              }}
              placeholder="Connector text…"
              className="w-full px-2.5 py-1 text-xs font-medium text-center rounded-full border-2 border-indigo-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-lg outline-none"
            />
          </div>
        )}

        {/* Drag Ghost Preview */}
        {dragState?.active && (
          <div
            style={{
              left:
                dragState.currentClientX -
                (containerRef.current?.getBoundingClientRect().left ?? 0) +
                12,
              top:
                dragState.currentClientY -
                (containerRef.current?.getBoundingClientRect().top ?? 0) +
                12,
            }}
            className="pointer-events-none absolute z-40 px-3 py-1.5 rounded-lg bg-slate-900/90 dark:bg-slate-100/95 text-white dark:text-slate-900 text-xs font-medium shadow-md max-w-[200px] truncate"
          >
            Move: {dragState.sourceTitle}
          </div>
        )}

        {/* Right-Click Context Menu */}
        {contextMenu && contextNode && (
          <div
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute z-40 w-52 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg py-1.5 text-xs text-slate-700 dark:text-slate-200"
          >
            <button
              type="button"
              onClick={() => {
                onAddChild(contextNode.id);
                setContextMenu(null);
              }}
              className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Plus className="w-3.5 h-3.5 text-slate-400" />
                Add Child Node
              </span>
              <span className="font-mono text-[10px] text-slate-400">Tab</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onAddChild(contextNode.id, 'diamond');
                setContextMenu(null);
              }}
              className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Diamond className="w-3.5 h-3.5 text-amber-500" />
                Add Condition (Diamond)
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onAddChild(contextNode.id, 'media');
                setContextMenu(null);
              }}
              className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <ImageIcon className="w-3.5 h-3.5 text-sky-500" />
                Add Text & Image Node
              </span>
            </button>

            {contextNode.depth > 0 && (
              <button
                type="button"
                onClick={() => {
                  onAddSibling(contextNode.id);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <GitBranch className="w-3.5 h-3.5 text-slate-400" />
                  Add Sibling Node
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  Enter
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => startInlineEdit(contextNode.id)}
              className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                Rename Node
              </span>
              <span className="font-mono text-[10px] text-slate-400">F2</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectNode(contextNode.id);
                onOpenInspector();
                setContextMenu(null);
              }}
              className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-slate-400" />
                Edit Notes & Size
              </span>
            </button>

            <div className="px-2.5 py-1.5">
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-1 px-0.5">
                Node Type
              </div>
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onChangeNodeShape(contextNode.id, 'rounded');
                    setContextMenu(null);
                  }}
                  className={`flex items-center justify-center gap-1 py-1 rounded-md text-[11px] cursor-pointer ${
                    contextNode.shape === 'rounded'
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Square className="w-3 h-3" />
                  <span>Std</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeNodeShape(contextNode.id, 'diamond');
                    setContextMenu(null);
                  }}
                  className={`flex items-center justify-center gap-1 py-1 rounded-md text-[11px] cursor-pointer ${
                    contextNode.shape === 'diamond'
                      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-semibold'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Diamond className="w-3 h-3" />
                  <span>Cond</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeNodeShape(contextNode.id, 'media');
                    setContextMenu(null);
                  }}
                  className={`flex items-center justify-center gap-1 py-1 rounded-md text-[11px] cursor-pointer ${
                    contextNode.shape === 'media'
                      ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-semibold'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <ImageIcon className="w-3 h-3" />
                  <span>Media</span>
                </button>
              </div>
            </div>

            {contextNode.depth > 0 && (
              <button
                type="button"
                onClick={() => startEdgeEdit(contextNode.id)}
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <GitBranch className="w-3.5 h-3.5 text-slate-400" />
                  {contextNode.node.connectorLabel
                    ? 'Edit Connector Text'
                    : 'Add Connector Text'}
                </span>
              </button>
            )}

            {(contextNode.node.customWidth !== undefined ||
              contextNode.node.customHeight !== undefined) && (
              <button
                type="button"
                onClick={() => {
                  onResizeNode(contextNode.id, undefined, undefined);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Maximize2 className="w-3.5 h-3.5 text-slate-400" />
                  Reset Node Size (Auto)
                </span>
              </button>
            )}

            {contextNode.hasChildren && (
              <button
                type="button"
                onClick={() => {
                  anchorRef.current = {
                    nodeId: contextNode.id,
                    oldX: contextNode.x,
                    oldY: contextNode.y,
                  };
                  onToggleCollapse(contextNode.id);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {contextNode.isCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronLeft className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  {contextNode.isCollapsed
                    ? 'Expand Branch'
                    : 'Collapse Branch'}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  Space
                </span>
              </button>
            )}

            <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
            <button
              type="button"
              onClick={() => {
                onSaveNodeAsObject(contextNode.id);
                setContextMenu(null);
              }}
              className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-indigo-500" />
              Save to Objects Library
            </button>
            <button
              type="button"
              onClick={() => {
                onExportNodeObject(contextNode.id);
                setContextMenu(null);
              }}
              className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              Export Object (.json)
            </button>
            <button
              type="button"
              onClick={() => {
                pendingObjectTargetIdRef.current = contextNode.id;
                nodeObjectInputRef.current?.click();
                setContextMenu(null);
              }}
              className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-slate-400" />
              Upload Object Here (.json)
            </button>

            {contextNode.depth > 0 && (
              <>
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    onDuplicateNode(contextNode.id);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  Duplicate Branch
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteNode(contextNode.id);
                    setContextMenu(null);
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Branch
                  </span>
                  <span className="font-mono text-[10px] opacity-70">Del</span>
                </button>
              </>
            )}
          </div>
        )}

        {/* Bottom Floating Canvas Controls */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm shadow-sm"
        >
          {/* Zoom Controls */}
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.max(0.18, Number((z / 1.18).toFixed(3))))
            }
            title="Zoom out (-)"
            aria-label="Zoom out"
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Reset zoom to 100%"
            className="px-2 py-1 rounded-md text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[52px] text-center cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() =>
              setZoom((z) => Math.min(2.5, Number((z * 1.18).toFixed(3))))
            }
            title="Zoom in (+)"
            aria-label="Zoom in"
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-4 bg-slate-200 dark:bg-slate-800 mx-0.5" />

          {/* Navigation Controls */}
          <button
            type="button"
            onClick={fitToScreen}
            title="Fit entire mind map to screen (F)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Fit</span>
          </button>

          <button
            type="button"
            onClick={centerRoot}
            title="Center root node (0)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Root</span>
          </button>

          <div className="w-px h-4 bg-slate-200 dark:bg-slate-800 mx-0.5" />

          {/* Global Expand / Collapse Controls */}
          <button
            type="button"
            onClick={onExpandAll}
            title="Expand all branches"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <UnfoldHorizontal className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Expand All</span>
          </button>

          <button
            type="button"
            onClick={onCollapseAll}
            title="Collapse all sub-branches"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FoldHorizontal className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Collapse All</span>
          </button>

          <div className="w-px h-4 bg-slate-200 dark:bg-slate-800 mx-0.5" />

          {/* Layout Direction Switcher */}
          <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => onChangeLayout('right')}
              title="Left-to-right tree layout"
              className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                layoutDirection === 'right'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Right Tree
            </button>
            <button
              type="button"
              onClick={() => onChangeLayout('bilateral')}
              title="Balanced two-sided mind map layout"
              className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                layoutDirection === 'bilateral'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Two-Sided
            </button>
          </div>
        </div>
      </div>
    );
  }
);

MindMapCanvas.displayName = 'MindMapCanvas';
