import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExportModal } from './components/ExportModal';
import { MindMapCanvas, MindMapCanvasHandle } from './components/MindMapCanvas';
import { NodeInspector } from './components/NodeInspector';
import { ShortcutsModal } from './components/ShortcutsModal';
import { Sidebar, SidebarTab } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import {
  DiagramObjectItem,
  LayoutDirection,
  MindMapDocument,
  MindNode,
  NodeShape,
} from './types/mindmap';
import { sanitizeFilename } from './utils/exporter';
import { processImageFile } from './utils/imageUtils';
import {
  buildDiagramObjectItem,
  getActiveMapId,
  getSavedTheme,
  loadAllDiagramObjects,
  loadAllMaps,
  parseDiagramObjectJson,
  parseImportedMapsJson,
  removeDiagramObject,
  removeMap,
  saveDiagramObject,
  saveMap,
  saveTheme,
  serializeDiagramObjectPayload,
  setActiveMapId,
} from './utils/storage';
import {
  addChildNode,
  addSiblingNode,
  cloneSubtreeWithNewIds,
  countTotalNodes,
  createNewNode,
  createNodeId,
  deleteNode,
  expandPathToNode,
  findNode,
  findParent,
  moveNode,
  searchNodes,
  setAllCollapsed,
  updateNode,
} from './utils/treeOps';

const MAX_HISTORY = 50;

export default function App() {
  const [maps, setMaps] = useState<MindMapDocument[]>([]);
  const [diagramObjects, setDiagramObjects] = useState<DiagramObjectItem[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('');
  const [isLoaded, setIsLoaded] = useState(false);

  const [isDark, setIsDark] = useState<'light' | 'dark'>(() => getSavedTheme());
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('outline');
  const [isInspectorOpen, setIsInspectorOpen] = useState(true);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchIdx, setSearchIdx] = useState(0);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [toast, setToast] = useState<string | null>(null);

  // Per-session undo/redo stacks for the active map root
  const [undoStack, setUndoStack] = useState<MindNode[]>([]);
  const [redoStack, setRedoStack] = useState<MindNode[]>([]);

  const canvasRef = useRef<MindMapCanvasHandle>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Apply theme class to documentElement
  useEffect(() => {
    const html = document.documentElement;
    if (isDark === 'dark') html.classList.add('dark');
    else html.classList.remove('dark');
    saveTheme(isDark);
  }, [isDark]);

  // Initial load from IndexedDB / localStorage
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loaded, loadedObjects, savedActive] = await Promise.all([
        loadAllMaps(),
        loadAllDiagramObjects(),
        getActiveMapId(),
      ]);
      if (!mounted) return;
      const initial =
        loaded.find((m) => m.id === savedActive) ?? loaded[0];
      setMaps(loaded);
      setDiagramObjects(loadedObjects);
      if (initial) {
        setActiveId(initial.id);
        setSelectedNodeId(initial.root.id);
      }
      setIsLoaded(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const activeMap = useMemo(
    () => maps.find((m) => m.id === activeId) ?? maps[0] ?? null,
    [maps, activeId]
  );

  // Auto-save debounced to IndexedDB
  const saveTimerRef = useRef<number | null>(null);
  const persistDocument = useCallback((doc: MindMapDocument) => {
    setSaveState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      await saveMap(doc);
      setSaveState('saved');
    }, 180);
  }, []);

  const commitRootChange = useCallback(
    (
      updater: (currentRoot: MindNode) => MindNode,
      recordHistory = true
    ) => {
      if (!activeMap) return;
      const nextRoot = updater(activeMap.root);
      if (nextRoot === activeMap.root) return;

      if (recordHistory) {
        setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY - 1)), activeMap.root]);
        setRedoStack([]);
      }

      const updatedDoc: MindMapDocument = {
        ...activeMap,
        root: nextRoot,
        updatedAt: Date.now(),
      };
      setMaps((prev) =>
        prev.map((m) => (m.id === updatedDoc.id ? updatedDoc : m))
      );
      persistDocument(updatedDoc);
    },
    [activeMap, persistDocument]
  );

  const handleUndo = useCallback(() => {
    if (!activeMap || undoStack.length === 0) return;
    const previousRoot = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, activeMap.root]);
    const updatedDoc: MindMapDocument = {
      ...activeMap,
      root: previousRoot,
      updatedAt: Date.now(),
    };
    setMaps((prev) =>
      prev.map((m) => (m.id === updatedDoc.id ? updatedDoc : m))
    );
    persistDocument(updatedDoc);
    if (!findNode(previousRoot, selectedNodeId)) {
      setSelectedNodeId(previousRoot.id);
    }
  }, [activeMap, undoStack, persistDocument, selectedNodeId]);

  const handleRedo = useCallback(() => {
    if (!activeMap || redoStack.length === 0) return;
    const nextRoot = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, activeMap.root]);
    const updatedDoc: MindMapDocument = {
      ...activeMap,
      root: nextRoot,
      updatedAt: Date.now(),
    };
    setMaps((prev) =>
      prev.map((m) => (m.id === updatedDoc.id ? updatedDoc : m))
    );
    persistDocument(updatedDoc);
    if (!findNode(nextRoot, selectedNodeId)) {
      setSelectedNodeId(nextRoot.id);
    }
  }, [activeMap, redoStack, persistDocument, selectedNodeId]);

  const selectedNode = useMemo(() => {
    if (!activeMap) return null;
    return findNode(activeMap.root, selectedNodeId) ?? activeMap.root;
  }, [activeMap, selectedNodeId]);

  const handleSelectNode = useCallback(
    (nodeId: string, centerOnCanvas = false) => {
      if (!activeMap) return;
      // Ensure ancestors are expanded if jumped from search or outline
      const target = findNode(activeMap.root, nodeId);
      if (target) {
        const nextRoot = expandPathToNode(activeMap.root, nodeId);
        if (nextRoot !== activeMap.root) {
          commitRootChange(() => nextRoot, false);
        }
      }
      setSelectedNodeId(nodeId);
      if (centerOnCanvas) {
        setTimeout(() => canvasRef.current?.focusNode(nodeId), 30);
      }
    },
    [activeMap, commitRootChange]
  );

  const handleToggleCollapse = useCallback(
    (nodeId: string) => {
      commitRootChange(
        (root) =>
          updateNode(root, nodeId, (node) =>
            node.children.length > 0
              ? { ...node, collapsed: !node.collapsed }
              : node
          ),
        true
      );
    },
    [commitRootChange]
  );

  const handleExpandAll = useCallback(() => {
    commitRootChange((root) => setAllCollapsed(root, false, 0), true);
  }, [commitRootChange]);

  const handleCollapseAll = useCallback(() => {
    commitRootChange((root) => setAllCollapsed(root, true, 1), true);
  }, [commitRootChange]);

  const handleAddChild = useCallback(
    (parentId: string, shape?: NodeShape) => {
      if (!activeMap) return;
      const customNode =
        shape === 'diamond'
          ? createNewNode('Condition?', 'amber', 'diamond')
          : shape === 'media'
            ? createNewNode('Media Card', undefined, 'media')
            : undefined;
      const result = addChildNode(activeMap.root, parentId, customNode);
      commitRootChange(() => result.root, true);
      setSelectedNodeId(result.added.id);
      if (shape === 'media') {
        setIsInspectorOpen(true);
      }
      setTimeout(() => {
        canvasRef.current?.focusNode(result.added.id);
        canvasRef.current?.startInlineEdit(result.added.id);
      }, 40);
    },
    [activeMap, commitRootChange]
  );

  const handleAddSibling = useCallback(
    (targetId: string) => {
      if (!activeMap) return;
      const result = addSiblingNode(activeMap.root, targetId);
      if (!result) return;
      commitRootChange(() => result.root, true);
      setSelectedNodeId(result.added.id);
      setTimeout(() => {
        canvasRef.current?.focusNode(result.added.id);
        canvasRef.current?.startInlineEdit(result.added.id);
      }, 40);
    },
    [activeMap, commitRootChange]
  );

  const handleRenameNode = useCallback(
    (nodeId: string, newTitle: string) => {
      commitRootChange(
        (root) =>
          updateNode(root, nodeId, (n) => ({
            ...n,
            title: newTitle,
          })),
        true
      );
    },
    [commitRootChange]
  );

  const handleUpdateNodeDetails = useCallback(
    (
      nodeId: string,
      patch: Partial<
        Pick<
          MindNode,
          | 'title'
          | 'description'
          | 'notes'
          | 'color'
          | 'shape'
          | 'imageUrl'
          | 'imageAlt'
          | 'imageWidth'
          | 'imageHeight'
          | 'customWidth'
          | 'customHeight'
          | 'connectorLabel'
        >
      >
    ) => {
      commitRootChange(
        (root) =>
          updateNode(root, nodeId, (n) => ({
            ...n,
            ...patch,
          })),
        true
      );
    },
    [commitRootChange]
  );

  const handleAttachNodeImage = useCallback(
    async (nodeId: string, file: File) => {
      try {
        const processed = await processImageFile(file);
        commitRootChange(
          (root) =>
            updateNode(root, nodeId, (n) => ({
              ...n,
              shape: 'media',
              imageUrl: processed.dataUrl,
              imageAlt: processed.alt,
              imageWidth: processed.width,
              imageHeight: processed.height,
            })),
          true
        );
        showToast('Attached image to node');
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to attach image'
        );
      }
    },
    [commitRootChange, showToast]
  );

  const handleChangeNodeShape = useCallback(
    (nodeId: string, shape: NodeShape) => {
      commitRootChange(
        (root) =>
          updateNode(root, nodeId, (n) => ({
            ...n,
            shape,
          })),
        true
      );
    },
    [commitRootChange]
  );

  const handleResizeNode = useCallback(
    (nodeId: string, customWidth?: number, customHeight?: number) => {
      commitRootChange(
        (root) =>
          updateNode(root, nodeId, (n) => ({
            ...n,
            customWidth,
            customHeight,
          })),
        true
      );
    },
    [commitRootChange]
  );

  const handleUpdateConnectorLabel = useCallback(
    (nodeId: string, connectorLabel?: string) => {
      commitRootChange(
        (root) =>
          updateNode(root, nodeId, (n) => ({
            ...n,
            connectorLabel,
          })),
        true
      );
    },
    [commitRootChange]
  );

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      if (!activeMap || nodeId === activeMap.root.id) return;
      const source = findNode(activeMap.root, nodeId);
      if (!source) return;
      const cloned = cloneSubtreeWithNewIds({
        ...source,
        title: `${source.title} (Copy)`,
      });
      const result = addSiblingNode(activeMap.root, nodeId, cloned);
      if (result) {
        commitRootChange(() => result.root, true);
        setSelectedNodeId(result.added.id);
      }
    },
    [activeMap, commitRootChange]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      if (!activeMap || nodeId === activeMap.root.id) return;
      const parentInfo = findParent(activeMap.root, nodeId);
      commitRootChange((root) => deleteNode(root, nodeId), true);
      setSelectedNodeId(parentInfo?.parent.id ?? activeMap.root.id);
    },
    [activeMap, commitRootChange]
  );

  const handleMoveNode = useCallback(
    (
      sourceId: string,
      targetId: string,
      position: 'inside' | 'before' | 'after'
    ) => {
      commitRootChange(
        (root) => moveNode(root, sourceId, targetId, position),
        true
      );
      setSelectedNodeId(sourceId);
    },
    [commitRootChange]
  );

  const handleRenameMap = useCallback(
    (newTitle: string) => {
      if (!activeMap) return;
      const updatedDoc: MindMapDocument = {
        ...activeMap,
        title: newTitle,
        updatedAt: Date.now(),
      };
      setMaps((prev) =>
        prev.map((m) => (m.id === updatedDoc.id ? updatedDoc : m))
      );
      persistDocument(updatedDoc);
    },
    [activeMap, persistDocument]
  );

  const handleChangeLayout = useCallback(
    (layout: LayoutDirection) => {
      if (!activeMap || activeMap.layout === layout) return;
      const updatedDoc: MindMapDocument = {
        ...activeMap,
        layout,
        updatedAt: Date.now(),
      };
      setMaps((prev) =>
        prev.map((m) => (m.id === updatedDoc.id ? updatedDoc : m))
      );
      persistDocument(updatedDoc);
      setTimeout(() => canvasRef.current?.fitToScreen(), 50);
    },
    [activeMap, persistDocument]
  );

  const handleSwitchMap = useCallback(
    (mapId: string) => {
      const found = maps.find((m) => m.id === mapId);
      if (!found) return;
      setActiveId(found.id);
      setActiveMapId(found.id);
      setSelectedNodeId(found.root.id);
      setUndoStack([]);
      setRedoStack([]);
      setTimeout(() => canvasRef.current?.fitToScreen(), 50);
    },
    [maps]
  );

  const handleCreateMap = useCallback(async () => {
    const now = Date.now();
    const rootNode = createNewNode('Central Topic', 'indigo');
    rootNode.children = [
      createNewNode('Core Concept', 'indigo'),
      createNewNode('Key Questions', 'emerald'),
      createNewNode('Action Items', 'amber'),
    ];
    const doc: MindMapDocument = {
      id: `map_${createNodeId()}_${now.toString(36)}`,
      title: 'Untitled Mind Map',
      createdAt: now,
      updatedAt: now,
      layout: 'right',
      root: rootNode,
    };
    await saveMap(doc);
    await setActiveMapId(doc.id);
    setMaps((prev) => [doc, ...prev]);
    setActiveId(doc.id);
    setSelectedNodeId(doc.root.id);
    setUndoStack([]);
    setRedoStack([]);
    setTimeout(() => canvasRef.current?.fitToScreen(), 50);
    showToast('Created new mind map');
  }, [showToast]);

  const handleDuplicateMap = useCallback(
    async (mapId: string) => {
      const source = maps.find((m) => m.id === mapId);
      if (!source) return;
      const now = Date.now();
      const doc: MindMapDocument = {
        ...source,
        id: `map_${createNodeId()}_${now.toString(36)}`,
        title: `${source.title} (Copy)`,
        createdAt: now,
        updatedAt: now,
        root: cloneSubtreeWithNewIds(source.root),
      };
      await saveMap(doc);
      await setActiveMapId(doc.id);
      setMaps((prev) => [doc, ...prev]);
      setActiveId(doc.id);
      setSelectedNodeId(doc.root.id);
      setUndoStack([]);
      setRedoStack([]);
      showToast('Duplicated mind map');
    },
    [maps, showToast]
  );

  const handleDeleteMap = useCallback(
    async (mapId: string) => {
      if (maps.length <= 1) return;
      await removeMap(mapId);
      const remaining = maps.filter((m) => m.id !== mapId);
      setMaps(remaining);
      if (activeId === mapId && remaining[0]) {
        setActiveId(remaining[0].id);
        await setActiveMapId(remaining[0].id);
        setSelectedNodeId(remaining[0].root.id);
        setUndoStack([]);
        setRedoStack([]);
      }
      showToast('Deleted mind map');
    },
    [maps, activeId, showToast]
  );

  const handleExportJsonCurrent = useCallback(() => {
    if (!activeMap) return;
    const blob = new Blob([JSON.stringify(activeMap, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(activeMap.title)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Exported JSON backup');
  }, [activeMap, showToast]);

  const handleExportJsonAll = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      maps,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `canopy-all-mindmaps.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Exported ${maps.length} mind maps as JSON`);
  }, [maps, showToast]);

  const handleImportJson = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const imported = parseImportedMapsJson(text);
        await Promise.all(imported.map((d) => saveMap(d)));
        setMaps((prev) => [...imported, ...prev]);
        const first = imported[0];
        if (first) {
          setActiveId(first.id);
          await setActiveMapId(first.id);
          setSelectedNodeId(first.root.id);
          setUndoStack([]);
          setRedoStack([]);
          setTimeout(() => canvasRef.current?.fitToScreen(), 50);
        }
        showToast(
          `Imported ${imported.length} mind map${imported.length > 1 ? 's' : ''}`
        );
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to parse JSON file'
        );
      }
    },
    [showToast]
  );

  const downloadTextFile = useCallback(
    (content: string, filename: string, mime = 'application/json') => {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    []
  );

  const handleSaveNodeAsObject = useCallback(
    async (nodeId: string) => {
      if (!activeMap) return;
      const target = findNode(activeMap.root, nodeId);
      if (!target) return;
      const item = buildDiagramObjectItem(
        target,
        nodeId === activeMap.root.id ? activeMap.title : target.title
      );
      await saveDiagramObject(item);
      setDiagramObjects((prev) => [item, ...prev]);
      setIsSidebarOpen(true);
      setSidebarTab('objects');
      showToast(`Saved "${item.name}" to Objects library`);
    },
    [activeMap, showToast]
  );

  const handleExportNodeObject = useCallback(
    (nodeId: string) => {
      if (!activeMap) return;
      const target = findNode(activeMap.root, nodeId);
      if (!target) return;
      const label =
        nodeId === activeMap.root.id ? activeMap.title : target.title;
      const payload = serializeDiagramObjectPayload(target, label);
      downloadTextFile(payload, `${sanitizeFilename(label)}.object.json`);
      showToast(`Exported "${label}" diagram object`);
    },
    [activeMap, downloadTextFile, showToast]
  );

  const handleExportObjectItem = useCallback(
    (objectId: string) => {
      const item = diagramObjects.find((o) => o.id === objectId);
      if (!item) return;
      const payload = serializeDiagramObjectPayload(item);
      downloadTextFile(payload, `${sanitizeFilename(item.name)}.object.json`);
      showToast(`Exported "${item.name}" diagram object`);
    },
    [diagramObjects, downloadTextFile, showToast]
  );

  const handleExportAllObjects = useCallback(() => {
    if (diagramObjects.length === 0) return;
    const payload = JSON.stringify(
      {
        kind: 'canopy-diagram-object-bundle',
        version: 1,
        exportedAt: new Date().toISOString(),
        objects: diagramObjects,
      },
      null,
      2
    );
    downloadTextFile(payload, 'canopy-diagram-objects.json');
    showToast(`Exported ${diagramObjects.length} diagram objects`);
  }, [diagramObjects, downloadTextFile, showToast]);

  const handleInsertObjectUnderNode = useCallback(
    (objectId: string, parentId?: string) => {
      if (!activeMap) return;
      const item = diagramObjects.find((o) => o.id === objectId);
      if (!item) return;
      const targetParentId = parentId ?? selectedNode?.id ?? activeMap.root.id;
      const cloned = cloneSubtreeWithNewIds(item.node);
      const result = addChildNode(activeMap.root, targetParentId, cloned);
      commitRootChange(() => result.root, true);
      setSelectedNodeId(result.added.id);
      setTimeout(() => canvasRef.current?.focusNode(result.added.id), 40);
      showToast(`Inserted "${item.name}"`);
    },
    [activeMap, diagramObjects, selectedNode, commitRootChange, showToast]
  );

  const handleCreateMapFromObject = useCallback(
    async (objectId: string) => {
      const item = diagramObjects.find((o) => o.id === objectId);
      if (!item) return;
      const now = Date.now();
      const doc: MindMapDocument = {
        id: `map_${createNodeId()}_${now.toString(36)}`,
        title: item.name,
        createdAt: now,
        updatedAt: now,
        layout: 'right',
        root: cloneSubtreeWithNewIds(item.node),
      };
      await saveMap(doc);
      await setActiveMapId(doc.id);
      setMaps((prev) => [doc, ...prev]);
      setActiveId(doc.id);
      setSelectedNodeId(doc.root.id);
      setUndoStack([]);
      setRedoStack([]);
      setTimeout(() => canvasRef.current?.fitToScreen(), 50);
      showToast(`Opened "${item.name}" as a new mind map`);
    },
    [diagramObjects, showToast]
  );

  const handleDeleteObjectItem = useCallback(
    async (objectId: string) => {
      await removeDiagramObject(objectId);
      setDiagramObjects((prev) => prev.filter((o) => o.id !== objectId));
      showToast('Removed diagram object');
    },
    [showToast]
  );

  const handleUploadObjectFile = useCallback(
    async (file: File, insertTargetNodeId?: string) => {
      try {
        const text = await file.text();
        const uploaded = parseDiagramObjectJson(text);
        await Promise.all(uploaded.map((item) => saveDiagramObject(item)));
        setDiagramObjects((prev) => [...uploaded, ...prev]);

        if (insertTargetNodeId && activeMap && uploaded[0]) {
          let nextRoot = activeMap.root;
          let lastAddedId = insertTargetNodeId;
          for (const item of uploaded) {
            const cloned = cloneSubtreeWithNewIds(item.node);
            const res = addChildNode(nextRoot, insertTargetNodeId, cloned);
            nextRoot = res.root;
            lastAddedId = res.added.id;
          }
          commitRootChange(() => nextRoot, true);
          setSelectedNodeId(lastAddedId);
          setTimeout(() => canvasRef.current?.focusNode(lastAddedId), 40);
          showToast(
            uploaded.length === 1
              ? `Uploaded & inserted "${uploaded[0].name}"`
              : `Uploaded & inserted ${uploaded.length} objects`
          );
        } else {
          setIsSidebarOpen(true);
          setSidebarTab('objects');
          showToast(
            uploaded.length === 1
              ? `Uploaded "${uploaded[0].name}" to Objects library`
              : `Uploaded ${uploaded.length} objects to library`
          );
        }
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Failed to read diagram object file'
        );
      }
    },
    [activeMap, commitRootChange, showToast]
  );

  const searchMatches = useMemo(() => {
    if (!activeMap || !searchQuery.trim()) return [];
    return searchNodes(activeMap.root, searchQuery);
  }, [activeMap, searchQuery]);

  const handleSelectNextSearchMatch = useCallback(() => {
    if (searchMatches.length === 0) return;
    const nextIndex = searchIdx % searchMatches.length;
    const target = searchMatches[nextIndex];
    setSearchIdx((prev) => prev + 1);
    handleSelectNode(target.id, true);
  }, [searchMatches, searchIdx, handleSelectNode]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (isTyping) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        if (isTyping) return;
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setIsExportOpen(true);
        return;
      }

      if (isTyping || isExportOpen || isShortcutsOpen || !activeMap) return;

      const currentId = selectedNode?.id ?? activeMap.root.id;

      if (e.key === 'Tab') {
        e.preventDefault();
        handleAddChild(currentId);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleAddSibling(currentId);
      } else if (e.key === 'F2') {
        e.preventDefault();
        canvasRef.current?.startInlineEdit(currentId);
      } else if (e.key === ' ') {
        e.preventDefault();
        handleToggleCollapse(currentId);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (currentId !== activeMap.root.id) {
          e.preventDefault();
          handleDeleteNode(currentId);
        }
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        canvasRef.current?.fitToScreen();
      } else if (e.key === '0') {
        e.preventDefault();
        canvasRef.current?.centerRoot();
      } else if (e.key === '?') {
        e.preventDefault();
        setIsShortcutsOpen(true);
      } else if (e.key === 'ArrowRight') {
        const cur = findNode(activeMap.root, currentId);
        if (cur && cur.children.length > 0) {
          e.preventDefault();
          if (cur.collapsed) handleToggleCollapse(cur.id);
          else handleSelectNode(cur.children[0].id, true);
        }
      } else if (e.key === 'ArrowLeft') {
        const pInfo = findParent(activeMap.root, currentId);
        if (pInfo) {
          e.preventDefault();
          handleSelectNode(pInfo.parent.id, true);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const pInfo = findParent(activeMap.root, currentId);
        if (pInfo && pInfo.parent.children.length > 1) {
          e.preventDefault();
          const delta = e.key === 'ArrowUp' ? -1 : 1;
          const nextIdx =
            (pInfo.index + delta + pInfo.parent.children.length) %
            pInfo.parent.children.length;
          handleSelectNode(pInfo.parent.children[nextIdx].id, true);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeMap,
    selectedNode,
    isExportOpen,
    isShortcutsOpen,
    handleUndo,
    handleRedo,
    handleAddChild,
    handleAddSibling,
    handleToggleCollapse,
    handleDeleteNode,
    handleSelectNode,
  ]);

  // Clipboard image paste into currently selected node
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping || isExportOpen || isShortcutsOpen || !activeMap) return;

      const items = Array.from(e.clipboardData?.items ?? []);
      const imgItem = items.find((item) => item.type.startsWith('image/'));
      if (!imgItem) return;
      const file = imgItem.getAsFile();
      if (!file) return;
      e.preventDefault();
      const targetId = selectedNode?.id ?? activeMap.root.id;
      void handleAttachNodeImage(targetId, file);
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [
    activeMap,
    selectedNode,
    isExportOpen,
    isShortcutsOpen,
    handleAttachNodeImage,
  ]);

  if (!isLoaded || !activeMap) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        Loading workspace…
      </div>
    );
  }

  const totalNodes = countTotalNodes(activeMap.root);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <TopBar
        mapTitle={activeMap.title}
        onRenameMap={handleRenameMap}
        saveState={saveState}
        nodeCount={totalNodes}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={() => setIsSidebarOpen((s) => !s)}
        isInspectorOpen={isInspectorOpen}
        onToggleInspector={() => setIsInspectorOpen((s) => !s)}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          setSearchIdx(0);
        }}
        searchMatchCount={searchMatches.length}
        onSelectNextSearchMatch={handleSelectNextSearchMatch}
        onUploadObject={(file) =>
          handleUploadObjectFile(file, selectedNode?.id ?? activeMap.root.id)
        }
        onOpenExport={() => setIsExportOpen(true)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        isDark={isDark === 'dark'}
        onToggleTheme={() =>
          setIsDark((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
      />

      <div className="flex-1 flex min-h-0 relative">
        <Sidebar
          isOpen={isSidebarOpen}
          activeTab={sidebarTab}
          onChangeTab={setSidebarTab}
          maps={maps}
          activeMap={activeMap}
          diagramObjects={diagramObjects}
          selectedNodeId={selectedNode?.id ?? activeMap.root.id}
          searchQuery={searchQuery}
          onSelectNode={handleSelectNode}
          onToggleCollapse={handleToggleCollapse}
          onAddChild={handleAddChild}
          onSwitchMap={handleSwitchMap}
          onCreateMap={handleCreateMap}
          onDuplicateMap={handleDuplicateMap}
          onDeleteMap={handleDeleteMap}
          onExportJsonAll={handleExportJsonAll}
          onExportJsonCurrent={handleExportJsonCurrent}
          onImportJson={handleImportJson}
          onSaveSelectedAsObject={() =>
            handleSaveNodeAsObject(selectedNode?.id ?? activeMap.root.id)
          }
          onUploadObjectToLibrary={(file) => handleUploadObjectFile(file)}
          onInsertObject={(objId) => handleInsertObjectUnderNode(objId)}
          onCreateMapFromObject={handleCreateMapFromObject}
          onExportObjectItem={handleExportObjectItem}
          onExportAllObjects={handleExportAllObjects}
          onDeleteObjectItem={handleDeleteObjectItem}
        />

        <MindMapCanvas
          ref={canvasRef}
          root={activeMap.root}
          layoutDirection={activeMap.layout}
          selectedNodeId={selectedNode?.id ?? activeMap.root.id}
          searchQuery={searchQuery}
          isDark={isDark === 'dark'}
          onSelectNode={(id) => setSelectedNodeId(id)}
          onOpenInspector={() => setIsInspectorOpen(true)}
          onToggleCollapse={handleToggleCollapse}
          onExpandAll={handleExpandAll}
          onCollapseAll={handleCollapseAll}
          onChangeLayout={handleChangeLayout}
          onAddChild={handleAddChild}
          onAddSibling={handleAddSibling}
          onRenameNode={handleRenameNode}
          onDuplicateNode={handleDuplicateNode}
          onDeleteNode={handleDeleteNode}
          onMoveNode={handleMoveNode}
          onResizeNode={handleResizeNode}
          onUpdateConnectorLabel={handleUpdateConnectorLabel}
          onChangeNodeShape={handleChangeNodeShape}
          onAttachImage={handleAttachNodeImage}
          onSaveNodeAsObject={handleSaveNodeAsObject}
          onExportNodeObject={handleExportNodeObject}
          onUploadObjectIntoNode={(parentId, file) =>
            handleUploadObjectFile(file, parentId)
          }
        />

        <NodeInspector
          isOpen={isInspectorOpen}
          node={selectedNode}
          isRoot={selectedNode?.id === activeMap.root.id}
          onClose={() => setIsInspectorOpen(false)}
          onUpdateNode={handleUpdateNodeDetails}
          onAttachImage={handleAttachNodeImage}
          onAddChild={handleAddChild}
          onAddSibling={handleAddSibling}
          onToggleCollapse={handleToggleCollapse}
          onDeleteNode={handleDeleteNode}
          onSelectNode={(id) => handleSelectNode(id, true)}
          onSaveNodeAsObject={handleSaveNodeAsObject}
          onExportNodeObject={handleExportNodeObject}
          onUploadObjectIntoNode={(parentId, file) =>
            handleUploadObjectFile(file, parentId)
          }
        />
      </div>

      <ExportModal
        isOpen={isExportOpen}
        doc={activeMap}
        isDarkUI={isDark === 'dark'}
        onClose={() => setIsExportOpen(false)}
        onExportComplete={(msg) => showToast(msg)}
        onExportDiagramObject={() => handleExportNodeObject(activeMap.root.id)}
      />

      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-16 right-5 z-50 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
