import React, { useRef } from 'react';
import {
  BookmarkPlus,
  Box,
  ChevronDown,
  ChevronRight,
  Copy,
  Diamond,
  Download,
  FileJson,
  FilePlus2,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { DiagramObjectItem, MindMapDocument, MindNode } from '../types/mindmap';
import { countTotalNodes } from '../utils/treeOps';

export type SidebarTab = 'outline' | 'objects' | 'maps';

interface SidebarProps {
  isOpen: boolean;
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  maps: MindMapDocument[];
  activeMap: MindMapDocument;
  diagramObjects: DiagramObjectItem[];
  selectedNodeId: string;
  searchQuery: string;
  onSelectNode: (nodeId: string, centerOnCanvas?: boolean) => void;
  onToggleCollapse: (nodeId: string) => void;
  onAddChild: (parentId: string) => void;
  onSwitchMap: (mapId: string) => void;
  onCreateMap: () => void;
  onDuplicateMap: (mapId: string) => void;
  onDeleteMap: (mapId: string) => void;
  onExportJsonAll: () => void;
  onExportJsonCurrent: () => void;
  onImportJson: (file: File) => void;
  onSaveSelectedAsObject: () => void;
  onUploadObjectToLibrary: (file: File) => void;
  onInsertObject: (objectId: string) => void;
  onCreateMapFromObject: (objectId: string) => void;
  onExportObjectItem: (objectId: string) => void;
  onExportAllObjects: () => void;
  onDeleteObjectItem: (objectId: string) => void;
}

interface OutlineItemProps {
  node: MindNode;
  depth: number;
  selectedNodeId: string;
  searchQuery: string;
  onSelectNode: (nodeId: string, centerOnCanvas?: boolean) => void;
  onToggleCollapse: (nodeId: string) => void;
  onAddChild: (parentId: string) => void;
}

const OutlineItem: React.FC<OutlineItemProps> = ({
  node,
  depth,
  selectedNodeId,
  searchQuery,
  onSelectNode,
  onToggleCollapse,
  onAddChild,
}) => {
  const isSelected = node.id === selectedNodeId;
  const hasChildren = node.children.length > 0;
  const isCollapsed = Boolean(node.collapsed);
  const hasNotes = Boolean(node.notes?.trim() || node.description?.trim());
  const q = searchQuery.trim().toLowerCase();
  const isMatch =
    q.length > 0 &&
    `${node.title} ${node.description ?? ''} ${node.notes ?? ''}`
      .toLowerCase()
      .includes(q);

  return (
    <div>
      <div
        className={`group flex items-center gap-1 pr-2 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
          isSelected
            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 font-medium'
            : isMatch
              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
        }`}
        style={{ paddingLeft: `${depth * 14 + 6}px` }}
        onClick={() => onSelectNode(node.id, true)}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(node.id);
            }}
            aria-label={isCollapsed ? 'Expand branch' : 'Collapse branch'}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 shrink-0 text-slate-500 dark:text-slate-400 cursor-pointer"
          >
            {isCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        ) : (
          <span className="w-5 h-5 shrink-0 flex items-center justify-center text-slate-300 dark:text-slate-600">
            ·
          </span>
        )}

        {node.shape === 'diamond' && (
          <Diamond
            className="w-3 h-3 shrink-0 text-amber-500"
            aria-label="Condition node"
          />
        )}

        {node.shape === 'media' && (
          <ImageIcon
            className="w-3 h-3 shrink-0 text-sky-500"
            aria-label="Text and image node"
          />
        )}

        <span className="truncate flex-1">{node.title || 'Untitled'}</span>

        {hasNotes && (
          <FileText
            className="w-3 h-3 shrink-0 text-slate-400 dark:text-slate-500"
            aria-label="Has notes"
          />
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAddChild(node.id);
          }}
          title="Add child node"
          aria-label="Add child node"
          className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-opacity cursor-pointer"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>

      {hasChildren && !isCollapsed && (
        <div>
          {node.children.map((child) => (
            <OutlineItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedNodeId={selectedNodeId}
              searchQuery={searchQuery}
              onSelectNode={onSelectNode}
              onToggleCollapse={onToggleCollapse}
              onAddChild={onAddChild}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  activeTab,
  onChangeTab,
  maps,
  activeMap,
  diagramObjects,
  selectedNodeId,
  searchQuery,
  onSelectNode,
  onToggleCollapse,
  onAddChild,
  onSwitchMap,
  onCreateMap,
  onDuplicateMap,
  onDeleteMap,
  onExportJsonAll,
  onExportJsonCurrent,
  onImportJson,
  onSaveSelectedAsObject,
  onUploadObjectToLibrary,
  onInsertObject,
  onCreateMapFromObject,
  onExportObjectItem,
  onExportAllObjects,
  onDeleteObjectItem,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectFileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  return (
    <aside className="w-72 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col h-full z-20">
      {/* Segmented Switch */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => onChangeTab('outline')}
            className={`py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'outline'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Outline
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('objects')}
            className={`py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              activeTab === 'objects'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Objects ({diagramObjects.length})
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('maps')}
            className={`py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              activeTab === 'maps'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Maps ({maps.length})
          </button>
        </div>
      </div>

      {activeTab === 'outline' ? (
        <div className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
          <OutlineItem
            node={activeMap.root}
            depth={0}
            selectedNodeId={selectedNodeId}
            searchQuery={searchQuery}
            onSelectNode={onSelectNode}
            onToggleCollapse={onToggleCollapse}
            onAddChild={onAddChild}
          />
        </div>
      ) : activeTab === 'objects' ? (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-3 pb-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSaveSelectedAsObject}
              title="Save currently selected node & its branch for later reuse"
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookmarkPlus className="w-3.5 h-3.5 shrink-0" />
              <span>Save Node</span>
            </button>
            <button
              type="button"
              onClick={() => objectFileInputRef.current?.click()}
              title="Upload a .json diagram object into your library"
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>Upload</span>
            </button>
            <input
              ref={objectFileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadObjectToLibrary(f);
                e.target.value = '';
              }}
            />
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-1 space-y-2">
            {diagramObjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center mt-2">
                <Box className="w-5 h-5 mx-auto text-slate-400 mb-2" />
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  No saved diagram objects yet
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Save any node or branch from your map, or upload a{' '}
                  <span className="font-mono">.json</span> object file to reuse
                  it later.
                </p>
              </div>
            ) : (
              diagramObjects.map((item) => {
                const dateStr = new Date(item.updatedAt).toLocaleDateString(
                  undefined,
                  { month: 'short', day: 'numeric' }
                );
                const shape = item.node.shape;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl p-2.5 border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <div className="mt-0.5 shrink-0">
                          {shape === 'diamond' ? (
                            <Diamond className="w-3.5 h-3.5 text-amber-500" />
                          ) : shape === 'media' ? (
                            <ImageIcon className="w-3.5 h-3.5 text-sky-500" />
                          ) : (
                            <Box className="w-3.5 h-3.5 text-indigo-500" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {item.nodeCount}{' '}
                            {item.nodeCount === 1 ? 'node' : 'nodes'} ·{' '}
                            {dateStr}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteObjectItem(item.id)}
                        title="Delete saved object"
                        aria-label="Delete saved object"
                        className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-950 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onInsertObject(item.id)}
                        title="Insert as child of selected node"
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Insert</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onCreateMapFromObject(item.id)}
                        title="Open as a standalone new mind map"
                        className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <FilePlus2 className="w-3 h-3" />
                        <span>New Map</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportObjectItem(item.id)}
                        title="Export diagram object as .json"
                        aria-label="Export diagram object"
                        className="p-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {diagramObjects.length > 0 && (
            <div className="p-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={onExportAllObjects}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>Export All Objects (.json)</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-3 pb-2 flex items-center gap-2">
            <button
              type="button"
              onClick={onCreateMap}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>New Map</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import JSON backup"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportJson(f);
                e.target.value = '';
              }}
            />
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-1 space-y-1.5">
            {maps.map((m) => {
              const isActive = m.id === activeMap.id;
              const total = countTotalNodes(m.root);
              const dateStr = new Date(m.updatedAt).toLocaleDateString(
                undefined,
                { month: 'short', day: 'numeric' }
              );
              return (
                <div
                  key={m.id}
                  onClick={() => onSwitchMap(m.id)}
                  className={`group rounded-lg p-2.5 border transition-colors cursor-pointer ${
                    isActive
                      ? 'border-indigo-500/60 bg-indigo-50/70 dark:bg-indigo-950/35'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {m.title}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>{total} nodes</span>
                        <span aria-hidden="true">·</span>
                        <span>{dateStr}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicateMap(m.id);
                        }}
                        title="Duplicate map"
                        aria-label="Duplicate map"
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {maps.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteMap(m.id);
                          }}
                          title="Delete map"
                          aria-label="Delete map"
                          className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-950 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            <button
              type="button"
              onClick={onExportJsonCurrent}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Backup Active Map (.json)</span>
            </button>
            <button
              type="button"
              onClick={onExportJsonAll}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Backup All Maps (.json)</span>
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
