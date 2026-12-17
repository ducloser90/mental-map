import React, { useState, useRef, useEffect } from 'react';
import {
  Download,
  HelpCircle,
  Moon,
  PanelLeft,
  PanelRight,
  Redo2,
  Search,
  Sun,
  Undo2,
  Upload,
} from 'lucide-react';

interface TopBarProps {
  mapTitle: string;
  onRenameMap: (title: string) => void;
  saveState: 'saved' | 'saving';
  nodeCount: number;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  isInspectorOpen: boolean;
  onToggleInspector: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchMatchCount: number;
  onSelectNextSearchMatch: () => void;
  onUploadObject: (file: File) => void;
  onOpenExport: () => void;
  onOpenShortcuts: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  mapTitle,
  onRenameMap,
  saveState,
  nodeCount,
  isSidebarOpen,
  onToggleSidebar,
  isInspectorOpen,
  onToggleInspector,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  searchQuery,
  onSearchChange,
  searchMatchCount,
  onSelectNextSearchMatch,
  onUploadObject,
  onOpenExport,
  onOpenShortcuts,
  isDark,
  onToggleTheme,
}) => {
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(mapTitle);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftTitle(mapTitle);
  }, [mapTitle]);

  useEffect(() => {
    if (editingTitle) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingTitle]);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== mapTitle) {
      onRenameMap(trimmed);
    } else {
      setDraftTitle(mapTitle);
    }
  };

  return (
    <header className="h-14 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 flex items-center justify-between gap-4 z-30">
      {/* Zone 1: Navigation toggle + Brand + Active Map Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={isSidebarOpen ? 'Hide outline & maps' : 'Show outline & maps'}
          aria-label="Toggle sidebar"
          className={`p-2 rounded-lg transition-colors cursor-pointer ${
            isSidebarOpen
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          Canopy
        </span>

        <span
          className="text-slate-300 dark:text-slate-700 select-none"
          aria-hidden="true"
        >
          /
        </span>

        {editingTitle ? (
          <input
            ref={inputRef}
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') {
                setDraftTitle(mapTitle);
                setEditingTitle(false);
              }
            }}
            className="px-2 py-1 text-sm font-medium rounded-md border border-indigo-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none min-w-[160px] max-w-[280px]"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingTitle(true)}
            title="Click to rename map"
            className="text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white truncate max-w-[220px] sm:max-w-[300px] text-left cursor-pointer px-1.5 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
          >
            {mapTitle}
          </button>
        )}

        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 tabular-nums pl-1">
          <span>{nodeCount} nodes</span>
          <span aria-hidden="true">·</span>
          <span>{saveState === 'saving' ? 'Saving…' : 'Saved locally'}</span>
        </div>
      </div>

      {/* Zone 2: Search & History */}
      <div className="hidden md:flex items-center gap-2">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchMatchCount > 0) {
                onSelectNextSearchMatch();
              } else if (e.key === 'Escape') {
                onSearchChange('');
              }
            }}
            placeholder="Search nodes…"
            aria-label="Search nodes"
            className="pl-8 pr-14 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 w-52 transition-colors"
          />
          {searchQuery.trim() && (
            <button
              type="button"
              onClick={onSelectNextSearchMatch}
              title="Jump to next matching node"
              className="absolute right-2 text-[11px] font-mono tabular-nums text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              {searchMatchCount} found
            </button>
          )}
        </div>

        <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded-lg p-0.5 bg-slate-50 dark:bg-slate-900">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl/Cmd+Z)"
            aria-label="Undo"
            className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl/Cmd+Shift+Z)"
            aria-label="Redo"
            className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Zone 3: Theme, Shortcuts, Inspector, Export */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenShortcuts}
          title="Keyboard shortcuts (?)"
          aria-label="Keyboard shortcuts"
          className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label="Toggle theme"
          className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          title={isInspectorOpen ? 'Hide node notes panel' : 'Show node notes panel'}
          aria-label="Toggle node notes panel"
          className={`p-2 rounded-lg transition-colors cursor-pointer ${
            isInspectorOpen
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <PanelRight className="w-4 h-4" />
        </button>

        <input
          ref={uploadInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadObject(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => uploadInputRef.current?.click()}
          title="Upload diagram object (.json) into workspace & library"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Upload</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
