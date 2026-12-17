import React from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ['Tab'], desc: 'Add child node to selected node' },
  { keys: ['Enter'], desc: 'Add sibling node' },
  { keys: ['Space'], desc: 'Expand or collapse selected branch' },
  { keys: ['F2'], desc: 'Rename selected node inline' },
  { keys: ['Delete'], desc: 'Delete selected node & descendants' },
  { keys: ['Arrows'], desc: 'Navigate between parent, children, and siblings' },
  { keys: ['Ctrl / Cmd', 'Z'], desc: 'Undo last tree edit' },
  { keys: ['Ctrl / Cmd', 'Shift', 'Z'], desc: 'Redo tree edit' },
  { keys: ['F'], desc: 'Fit entire mind map to screen' },
  { keys: ['0'], desc: 'Center root node' },
  { keys: ['Ctrl / Cmd', 'E'], desc: 'Open high-resolution export studio' },
  { keys: ['Drag Node'], desc: 'Move & reparent entire branch onto another node' },
  { keys: ['Drag Handles'], desc: 'Resize node width/height (double-click handle to reset)' },
  { keys: ['Click Connector'], desc: 'Add or edit text label on any connector' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Keyboard Shortcuts & Gestures
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 divide-y divide-slate-100 dark:divide-slate-900 max-h-[70vh] overflow-y-auto">
          {SHORTCUTS.map((item, idx) => (
            <div
              key={idx}
              className="py-2.5 flex items-center justify-between gap-4 text-xs"
            >
              <span className="text-slate-700 dark:text-slate-300">
                {item.desc}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k, i) => (
                  <kbd
                    key={i}
                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-[11px] text-slate-700 dark:text-slate-200"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
