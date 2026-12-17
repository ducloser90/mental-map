import { BranchColorKey } from '../types/mindmap';

export interface BranchPalette {
  key: BranchColorKey;
  label: string;
  swatch: string;
  light: {
    rootBg: string;
    rootBorder: string;
    rootText: string;
    depth1Bg: string;
    depth1Border: string;
    depth1Text: string;
    leafBg: string;
    leafBorder: string;
    leafText: string;
    descText: string;
    edge: string;
    toggleBg: string;
    toggleBorder: string;
    toggleText: string;
  };
  dark: {
    rootBg: string;
    rootBorder: string;
    rootText: string;
    depth1Bg: string;
    depth1Border: string;
    depth1Text: string;
    leafBg: string;
    leafBorder: string;
    leafText: string;
    descText: string;
    edge: string;
    toggleBg: string;
    toggleBorder: string;
    toggleText: string;
  };
}

export const BRANCH_PALETTES: Record<BranchColorKey, BranchPalette> = {
  indigo: {
    key: 'indigo',
    label: 'Indigo',
    swatch: '#4f46e5',
    light: {
      rootBg: '#1e293b',
      rootBorder: '#0f172a',
      rootText: '#f8fafc',
      depth1Bg: '#eef2ff',
      depth1Border: '#a5b4fc',
      depth1Text: '#1e1b4b',
      leafBg: '#f8faff',
      leafBorder: '#c7d2fe',
      leafText: '#1e293b',
      descText: '#475569',
      edge: '#818cf8',
      toggleBg: '#e0e7ff',
      toggleBorder: '#818cf8',
      toggleText: '#312e81',
    },
    dark: {
      rootBg: '#312e81',
      rootBorder: '#6366f1',
      rootText: '#f8fafc',
      depth1Bg: '#1e2547',
      depth1Border: '#4f46e5',
      depth1Text: '#e0e7ff',
      leafBg: '#161c33',
      leafBorder: '#3730a3',
      leafText: '#e2e8f0',
      descText: '#94a3b8',
      edge: '#6366f1',
      toggleBg: '#312e81',
      toggleBorder: '#6366f1',
      toggleText: '#e0e7ff',
    },
  },
  emerald: {
    key: 'emerald',
    label: 'Sage',
    swatch: '#059669',
    light: {
      rootBg: '#064e3b',
      rootBorder: '#022c22',
      rootText: '#ecfdf5',
      depth1Bg: '#ecfdf5',
      depth1Border: '#6ee7b7',
      depth1Text: '#064e3b',
      leafBg: '#f5fcfa',
      leafBorder: '#a7f3d0',
      leafText: '#1e293b',
      descText: '#475569',
      edge: '#34d399',
      toggleBg: '#d1fae5',
      toggleBorder: '#10b981',
      toggleText: '#065f46',
    },
    dark: {
      rootBg: '#064e3b',
      rootBorder: '#10b981',
      rootText: '#ecfdf5',
      depth1Bg: '#112f29',
      depth1Border: '#059669',
      depth1Text: '#d1fae5',
      leafBg: '#102421',
      leafBorder: '#047857',
      leafText: '#e2e8f0',
      descText: '#94a3b8',
      edge: '#10b981',
      toggleBg: '#064e3b',
      toggleBorder: '#34d399',
      toggleText: '#d1fae5',
    },
  },
  amber: {
    key: 'amber',
    label: 'Ochre',
    swatch: '#d97706',
    light: {
      rootBg: '#78350f',
      rootBorder: '#451a03',
      rootText: '#fffbeb',
      depth1Bg: '#fffbeb',
      depth1Border: '#fcd34d',
      depth1Text: '#78350f',
      leafBg: '#fffdf5',
      leafBorder: '#fde68a',
      leafText: '#1e293b',
      descText: '#475569',
      edge: '#f59e0b',
      toggleBg: '#fef3c7',
      toggleBorder: '#d97706',
      toggleText: '#78350f',
    },
    dark: {
      rootBg: '#78350f',
      rootBorder: '#f59e0b',
      rootText: '#fffbeb',
      depth1Bg: '#2e2211',
      depth1Border: '#b45309',
      depth1Text: '#fef3c7',
      leafBg: '#231b11',
      leafBorder: '#92400e',
      leafText: '#f1f5f9',
      descText: '#94a3b8',
      edge: '#d97706',
      toggleBg: '#451a03',
      toggleBorder: '#f59e0b',
      toggleText: '#fde68a',
    },
  },
  sky: {
    key: 'sky',
    label: 'Cerulean',
    swatch: '#0284c7',
    light: {
      rootBg: '#0c4a6e',
      rootBorder: '#082f49',
      rootText: '#f0f9ff',
      depth1Bg: '#f0f9ff',
      depth1Border: '#7dd3fc',
      depth1Text: '#0c4a6e',
      leafBg: '#f7fcff',
      leafBorder: '#bae6fd',
      leafText: '#1e293b',
      descText: '#475569',
      edge: '#38bdf8',
      toggleBg: '#e0f2fe',
      toggleBorder: '#0284c7',
      toggleText: '#075985',
    },
    dark: {
      rootBg: '#0c4a6e',
      rootBorder: '#0ea5e9',
      rootText: '#f0f9ff',
      depth1Bg: '#122a3d',
      depth1Border: '#0284c7',
      depth1Text: '#e0f2fe',
      leafBg: '#11212f',
      leafBorder: '#0369a1',
      leafText: '#e2e8f0',
      descText: '#94a3b8',
      edge: '#0ea5e9',
      toggleBg: '#082f49',
      toggleBorder: '#38bdf8',
      toggleText: '#e0f2fe',
    },
  },
  rose: {
    key: 'rose',
    label: 'Rose',
    swatch: '#e11d48',
    light: {
      rootBg: '#881337',
      rootBorder: '#4c0519',
      rootText: '#fff1f2',
      depth1Bg: '#fff1f2',
      depth1Border: '#fda4af',
      depth1Text: '#881337',
      leafBg: '#fff8f9',
      leafBorder: '#fecdd3',
      leafText: '#1e293b',
      descText: '#475569',
      edge: '#fb7185',
      toggleBg: '#ffe4e6',
      toggleBorder: '#e11d48',
      toggleText: '#9f1239',
    },
    dark: {
      rootBg: '#881337',
      rootBorder: '#f43f5e',
      rootText: '#fff1f2',
      depth1Bg: '#331722',
      depth1Border: '#be123c',
      depth1Text: '#ffe4e6',
      leafBg: '#27141d',
      leafBorder: '#9f1239',
      leafText: '#e2e8f0',
      descText: '#94a3b8',
      edge: '#e11d48',
      toggleBg: '#4c0519',
      toggleBorder: '#fb7185',
      toggleText: '#ffe4e6',
    },
  },
  violet: {
    key: 'violet',
    label: 'Violet',
    swatch: '#7c3aed',
    light: {
      rootBg: '#4c1d95',
      rootBorder: '#2e1065',
      rootText: '#f5f3ff',
      depth1Bg: '#f5f3ff',
      depth1Border: '#c4b5fd',
      depth1Text: '#4c1d95',
      leafBg: '#faf8ff',
      leafBorder: '#ddd6fe',
      leafText: '#1e293b',
      descText: '#475569',
      edge: '#a78bfa',
      toggleBg: '#ede9fe',
      toggleBorder: '#7c3aed',
      toggleText: '#5b21b6',
    },
    dark: {
      rootBg: '#4c1d95',
      rootBorder: '#8b5cf6',
      rootText: '#f5f3ff',
      depth1Bg: '#241b40',
      depth1Border: '#6d28d9',
      depth1Text: '#ede9fe',
      leafBg: '#1c1630',
      leafBorder: '#5b21b6',
      leafText: '#e2e8f0',
      descText: '#94a3b8',
      edge: '#8b5cf6',
      toggleBg: '#2e1065',
      toggleBorder: '#a78bfa',
      toggleText: '#ede9fe',
    },
  },
  teal: {
    key: 'teal',
    label: 'Teal',
    swatch: '#0d9488',
    light: {
      rootBg: '#134e4a',
      rootBorder: '#042f2e',
      rootText: '#f0fdfa',
      depth1Bg: '#f0fdfa',
      depth1Border: '#5eead4',
      depth1Text: '#134e4a',
      leafBg: '#f7fefe',
      leafBorder: '#99f6e4',
      leafText: '#1e293b',
      descText: '#475569',
      edge: '#2dd4bf',
      toggleBg: '#ccfbf1',
      toggleBorder: '#0d9488',
      toggleText: '#115e59',
    },
    dark: {
      rootBg: '#134e4a',
      rootBorder: '#14b8a6',
      rootText: '#f0fdfa',
      depth1Bg: '#112e2e',
      depth1Border: '#0f766e',
      depth1Text: '#ccfbf1',
      leafBg: '#0f2324',
      leafBorder: '#115e59',
      leafText: '#e2e8f0',
      descText: '#94a3b8',
      edge: '#14b8a6',
      toggleBg: '#042f2e',
      toggleBorder: '#2dd4bf',
      toggleText: '#ccfbf1',
    },
  },
  slate: {
    key: 'slate',
    label: 'Slate',
    swatch: '#475569',
    light: {
      rootBg: '#1e293b',
      rootBorder: '#0f172a',
      rootText: '#f8fafc',
      depth1Bg: '#f1f5f9',
      depth1Border: '#cbd5e1',
      depth1Text: '#0f172a',
      leafBg: '#ffffff',
      leafBorder: '#e2e8f0',
      leafText: '#1e293b',
      descText: '#64748b',
      edge: '#94a3b8',
      toggleBg: '#e2e8f0',
      toggleBorder: '#64748b',
      toggleText: '#1e293b',
    },
    dark: {
      rootBg: '#1e293b',
      rootBorder: '#475569',
      rootText: '#f8fafc',
      depth1Bg: '#1e293b',
      depth1Border: '#475569',
      depth1Text: '#f1f5f9',
      leafBg: '#141d2e',
      leafBorder: '#334155',
      leafText: '#e2e8f0',
      descText: '#94a3b8',
      edge: '#64748b',
      toggleBg: '#334155',
      toggleBorder: '#64748b',
      toggleText: '#f1f5f9',
    },
  },
};

export const AUTO_BRANCH_COLORS: BranchColorKey[] = [
  'indigo',
  'emerald',
  'sky',
  'amber',
  'violet',
  'rose',
  'teal',
];

export function getNodeVisualStyle(
  branchColor: BranchColorKey,
  depth: number,
  isDark: boolean
) {
  const palette = BRANCH_PALETTES[branchColor] ?? BRANCH_PALETTES.indigo;
  const theme = isDark ? palette.dark : palette.light;

  if (depth === 0) {
    return {
      bg: theme.rootBg,
      border: theme.rootBorder,
      text: theme.rootText,
      descText: isDark ? '#cbd5e1' : '#cbd5e1',
      edge: theme.edge,
      toggleBg: theme.toggleBg,
      toggleBorder: theme.toggleBorder,
      toggleText: theme.toggleText,
    };
  }
  if (depth === 1) {
    return {
      bg: theme.depth1Bg,
      border: theme.depth1Border,
      text: theme.depth1Text,
      descText: theme.descText,
      edge: theme.edge,
      toggleBg: theme.toggleBg,
      toggleBorder: theme.toggleBorder,
      toggleText: theme.toggleText,
    };
  }
  return {
    bg: theme.leafBg,
    border: theme.leafBorder,
    text: theme.leafText,
    descText: theme.descText,
    edge: theme.edge,
    toggleBg: theme.toggleBg,
    toggleBorder: theme.toggleBorder,
    toggleText: theme.toggleText,
  };
}
