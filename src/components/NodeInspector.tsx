import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  ChevronRight,
  Diamond,
  Download,
  GitBranch,
  Image as ImageIcon,
  Plus,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BranchColorKey, MindNode, NodeShape } from '../types/mindmap';
import { BRANCH_PALETTES } from '../utils/colors';
import { loadImageDimensions } from '../utils/imageUtils';
import { countDescendants } from '../utils/treeOps';

interface NodeInspectorProps {
  isOpen: boolean;
  node: MindNode | null;
  isRoot: boolean;
  onClose: () => void;
  onUpdateNode: (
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
  ) => void;
  onAttachImage: (nodeId: string, file: File) => void;
  onAddChild: (parentId: string, shape?: NodeShape) => void;
  onAddSibling: (targetId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onSelectNode: (nodeId: string) => void;
  onSaveNodeAsObject: (nodeId: string) => void;
  onExportNodeObject: (nodeId: string) => void;
  onUploadObjectIntoNode: (parentId: string, file: File) => void;
}

const COLOR_KEYS: BranchColorKey[] = [
  'indigo',
  'emerald',
  'sky',
  'amber',
  'rose',
  'violet',
  'teal',
  'slate',
];

export const NodeInspector: React.FC<NodeInspectorProps> = ({
  isOpen,
  node,
  isRoot,
  onClose,
  onUpdateNode,
  onAttachImage,
  onAddChild,
  onAddSibling,
  onToggleCollapse,
  onDeleteNode,
  onSelectNode,
  onSaveNodeAsObject,
  onExportNodeObject,
  onUploadObjectIntoNode,
}) => {
  const [draftW, setDraftW] = useState<string>(
    node?.customWidth !== undefined ? String(node.customWidth) : ''
  );
  const [draftH, setDraftH] = useState<string>(
    node?.customHeight !== undefined ? String(node.customHeight) : ''
  );
  const [draftImageUrl, setDraftImageUrl] = useState<string>(
    node?.imageUrl && !node.imageUrl.startsWith('data:') ? node.imageUrl : ''
  );
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const objectFileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftW(node?.customWidth !== undefined ? String(node.customWidth) : '');
    setDraftH(node?.customHeight !== undefined ? String(node.customHeight) : '');
    setDraftImageUrl(
      node?.imageUrl && !node.imageUrl.startsWith('data:') ? node.imageUrl : ''
    );
  }, [node?.id, node?.customWidth, node?.customHeight, node?.imageUrl]);

  if (!isOpen || !node) return null;

  const isMediaNode = node.shape === 'media';
  const maxHeightLimit = isMediaNode ? 680 : 480;
  const descendantCount = countDescendants(node);
  const notesText = node.notes ?? '';
  const wordCount = notesText.trim() ? notesText.trim().split(/\s+/).length : 0;

  const commitImageUrl = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (node.imageUrl && !node.imageUrl.startsWith('data:')) {
        onUpdateNode(node.id, {
          imageUrl: undefined,
          imageWidth: undefined,
          imageHeight: undefined,
        });
      }
      return;
    }
    try {
      const dims = await loadImageDimensions(trimmed);
      onUpdateNode(node.id, {
        shape: 'media',
        imageUrl: trimmed,
        imageWidth: dims.width,
        imageHeight: dims.height,
      });
    } catch {
      onUpdateNode(node.id, {
        shape: 'media',
        imageUrl: trimmed,
      });
    }
  };

  const commitWidth = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      onUpdateNode(node.id, { customWidth: undefined });
      return;
    }
    const num = Number(trimmed);
    if (Number.isFinite(num)) {
      const clamped = Math.max(104, Math.min(640, Math.round(num)));
      setDraftW(String(clamped));
      onUpdateNode(node.id, { customWidth: clamped });
    }
  };

  const commitHeight = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      onUpdateNode(node.id, { customHeight: undefined });
      return;
    }
    const num = Number(trimmed);
    if (Number.isFinite(num)) {
      const clamped = Math.max(38, Math.min(maxHeightLimit, Math.round(num)));
      setDraftH(String(clamped));
      onUpdateNode(node.id, { customHeight: clamped });
    }
  };

  return (
    <aside className="w-80 sm:w-96 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col h-full z-20">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            Node Details
          </h2>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {isRoot ? 'Central Topic' : 'Branch Node'} · {node.children.length}{' '}
            direct · {descendantCount} total
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Form Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Title */}
        <div>
          <label
            htmlFor="inspector-title"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Title
          </label>
          <input
            id="inspector-title"
            type="text"
            value={node.title}
            onChange={(e) => onUpdateNode(node.id, { title: e.target.value })}
            placeholder="Node title"
            className="w-full px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>

        {/* Subtitle / Card Body Text */}
        <div>
          <label
            htmlFor="inspector-desc"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            {isMediaNode ? 'Card Body Text' : 'Card Subtitle'}
          </label>
          {isMediaNode ? (
            <textarea
              id="inspector-desc"
              rows={3}
              value={node.description ?? ''}
              onChange={(e) =>
                onUpdateNode(node.id, { description: e.target.value })
              }
              placeholder="Write multi-line text or captions displayed inside this node card…"
              className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 resize-y transition-colors"
            />
          ) : (
            <input
              id="inspector-desc"
              type="text"
              value={node.description ?? ''}
              onChange={(e) =>
                onUpdateNode(node.id, { description: e.target.value })
              }
              placeholder="Short summary shown on the map node"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          )}
        </div>

        {/* Media Image Attachment */}
        {(isMediaNode || node.imageUrl) && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Node Image
              </span>
              {node.imageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftImageUrl('');
                    onUpdateNode(node.id, {
                      imageUrl: undefined,
                      imageAlt: undefined,
                      imageWidth: undefined,
                      imageHeight: undefined,
                    });
                  }}
                  className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  Remove image
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onAttachImage(node.id, file);
                e.target.value = '';
              }}
            />

            {node.imageUrl ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-2 space-y-2">
                <div className="relative overflow-hidden rounded-lg bg-slate-200/70 dark:bg-slate-800">
                  <img
                    src={node.imageUrl}
                    alt={node.imageAlt || node.title}
                    className="w-full max-h-40 object-cover block"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums truncate">
                    {node.imageWidth && node.imageHeight
                      ? `${node.imageWidth} × ${node.imageHeight} px`
                      : 'Embedded image'}
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 font-medium cursor-pointer shrink-0"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Replace</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    onAttachImage(node.id, file);
                  }
                }}
                className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 hover:border-indigo-400 dark:hover:border-indigo-500 p-4 text-center transition-colors cursor-pointer"
              >
                <ImageIcon className="w-5 h-5 mx-auto text-slate-400 mb-1.5" />
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Upload or drop an image
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  PNG, JPG, WebP, SVG · or paste with Ctrl+V
                </div>
              </div>
            )}

            <div className="mt-2">
              <input
                type="url"
                value={draftImageUrl}
                onChange={(e) => setDraftImageUrl(e.target.value)}
                onBlur={() => commitImageUrl(draftImageUrl)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitImageUrl(draftImageUrl);
                }}
                placeholder="Or paste an image URL (https://…)"
                className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 transition-colors"
              />
            </div>
          </div>
        )}

        {/* Incoming Connector Text */}
        {!isRoot && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="inspector-connector"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Connector Text
              </label>
              {node.connectorLabel && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNode(node.id, { connectorLabel: undefined })
                  }
                  className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <input
              id="inspector-connector"
              type="text"
              value={node.connectorLabel ?? ''}
              onChange={(e) =>
                onUpdateNode(node.id, {
                  connectorLabel: e.target.value || undefined,
                })
              }
              placeholder="e.g. causes, requires, leads to…"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>
        )}

        {/* Detailed Notes */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="inspector-notes"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Detailed Notes
            </label>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {wordCount} words
            </span>
          </div>
          <textarea
            id="inspector-notes"
            rows={7}
            value={notesText}
            onChange={(e) => onUpdateNode(node.id, { notes: e.target.value })}
            placeholder="Write detailed research notes, references, or explanations for this node…"
            className="w-full px-3 py-2.5 text-xs leading-relaxed rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 resize-y transition-colors"
          />
        </div>

        {/* Node Type / Shape */}
        <div>
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            Node Type
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateNode(node.id, { shape: 'rounded' })}
              className={`flex items-center justify-center gap-1 px-2 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                node.shape !== 'diamond' && node.shape !== 'media'
                  ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 font-medium'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
              }`}
            >
              <Square className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Standard</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateNode(node.id, { shape: 'diamond' })}
              className={`flex items-center justify-center gap-1 px-2 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                node.shape === 'diamond'
                  ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 font-medium'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
              }`}
            >
              <Diamond className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Condition</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateNode(node.id, { shape: 'media' })}
              className={`flex items-center justify-center gap-1 px-2 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                node.shape === 'media'
                  ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 font-medium'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Media</span>
            </button>
          </div>
        </div>

        {/* Branch Color Picker */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Branch Color
            </span>
            {node.color && (
              <button
                type="button"
                onClick={() => onUpdateNode(node.id, { color: undefined })}
                className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Inherit parent
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {COLOR_KEYS.map((key) => {
              const p = BRANCH_PALETTES[key];
              const isActive = node.color === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onUpdateNode(node.id, { color: key })}
                  className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                    isActive
                      ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 font-medium text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: p.swatch }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Node Dimensions */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Node Size (px)
            </span>
            {(node.customWidth !== undefined ||
              node.customHeight !== undefined) && (
              <button
                type="button"
                onClick={() =>
                  onUpdateNode(node.id, {
                    customWidth: undefined,
                    customHeight: undefined,
                  })
                }
                className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Reset to Auto
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="inspector-width"
                className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
              >
                Width
              </label>
              <input
                id="inspector-width"
                type="number"
                min={104}
                max={640}
                step={8}
                value={draftW}
                placeholder="Auto"
                onChange={(e) => {
                  const val = e.target.value;
                  setDraftW(val);
                  if (!val.trim()) {
                    onUpdateNode(node.id, { customWidth: undefined });
                    return;
                  }
                  const num = Number(val);
                  if (Number.isFinite(num) && num >= 104 && num <= 640) {
                    onUpdateNode(node.id, { customWidth: Math.round(num) });
                  }
                }}
                onBlur={() => commitWidth(draftW)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitWidth(draftW);
                }}
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="inspector-height"
                className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
              >
                Height
              </label>
              <input
                id="inspector-height"
                type="number"
                min={38}
                max={maxHeightLimit}
                step={4}
                value={draftH}
                placeholder="Auto"
                onChange={(e) => {
                  const val = e.target.value;
                  setDraftH(val);
                  if (!val.trim()) {
                    onUpdateNode(node.id, { customHeight: undefined });
                    return;
                  }
                  const num = Number(val);
                  if (Number.isFinite(num) && num >= 38 && num <= maxHeightLimit) {
                    onUpdateNode(node.id, { customHeight: Math.round(num) });
                  }
                }}
                onBlur={() => commitHeight(draftH)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitHeight(draftH);
                }}
                className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5">
            Drag edge/corner handles on the canvas or enter exact dimensions.
          </p>
        </div>

        {/* Branch Actions */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onAddChild(node.id)}
              className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Child</span>
            </button>
            <button
              type="button"
              onClick={() => onAddChild(node.id, 'diamond')}
              className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg text-xs font-medium border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-amber-950/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Diamond className="w-3.5 h-3.5 shrink-0" />
              <span>Cond</span>
            </button>
            <button
              type="button"
              onClick={() => onAddChild(node.id, 'media')}
              className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg text-xs font-medium border border-sky-300 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 text-sky-900 dark:text-sky-200 hover:bg-sky-100/70 dark:hover:bg-sky-950/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Media</span>
            </button>
          </div>
          {!isRoot && (
            <button
              type="button"
              onClick={() => onAddSibling(node.id)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Add Sibling</span>
            </button>
          )}

          {node.children.length > 0 && (
            <button
              type="button"
              onClick={() => onToggleCollapse(node.id)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer"
            >
              {node.collapsed ? (
                <>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span>Expand Branch ({descendantCount} hidden)</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Collapse Branch ({descendantCount} nodes)</span>
                </>
              )}
            </button>
          )}

          {/* Diagram Object Actions */}
          <div className="pt-1.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Diagram Object
            </div>
            <input
              ref={objectFileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadObjectIntoNode(node.id, file);
                e.target.value = '';
              }}
            />
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onSaveNodeAsObject(node.id)}
                title="Save this node & branch to Objects library"
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookmarkPlus className="w-3 h-3 text-indigo-500 shrink-0" />
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => onExportNodeObject(node.id)}
                title="Export this node & branch as .json"
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3 h-3 shrink-0" />
                <span>Export</span>
              </button>
              <button
                type="button"
                onClick={() => objectFileInputRef.current?.click()}
                title="Upload a .json diagram object as child"
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3 h-3 shrink-0" />
                <span>Upload</span>
              </button>
            </div>
          </div>

          {!isRoot && (
            <button
              type="button"
              onClick={() => onDeleteNode(node.id)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Node & Descendants</span>
            </button>
          )}
        </div>

        {/* Direct Children Quick Jump */}
        {node.children.length > 0 && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Child Branches ({node.children.length})
            </div>
            <div className="space-y-1">
              {node.children.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => onSelectNode(child.id)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-left text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
                >
                  <span className="truncate">{child.title}</span>
                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0 ml-2">
                    {child.children.length > 0
                      ? `${child.children.length} sub`
                      : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
