import { DiagramObjectItem, MindMapDocument, MindNode } from '../types/mindmap';
import { createDefaultSampleMaps } from '../data/sampleMaps';
import { cloneSubtreeWithNewIds, countTotalNodes, createNodeId } from './treeOps';

const DB_NAME = 'canopy_mindmap_studio_v1';
const DB_VERSION = 2;
const MAPS_STORE = 'mindmaps';
const OBJECTS_STORE = 'diagram_objects';
const PREFS_STORE = 'prefs';

const LS_MAPS_KEY = 'canopy_mindmaps_fallback_v1';
const LS_OBJECTS_KEY = 'canopy_diagram_objects_fallback_v1';
const LS_ACTIVE_KEY = 'canopy_active_map_id_v1';
const LS_THEME_KEY = 'canopy_theme_v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(MAPS_STORE)) {
        db.createObjectStore(MAPS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(OBJECTS_STORE)) {
        db.createObjectStore(OBJECTS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(PREFS_STORE)) {
        db.createObjectStore(PREFS_STORE, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IDB error'));
  });
}

export async function loadAllMaps(): Promise<MindMapDocument[]> {
  try {
    const db = await openDatabase();
    const maps = await new Promise<MindMapDocument[]>((resolve, reject) => {
      const tx = db.transaction(MAPS_STORE, 'readonly');
      const store = tx.objectStore(MAPS_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as MindMapDocument[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (maps.length > 0) {
      return maps.sort((a, b) => b.updatedAt - a.updatedAt);
    }

    // Check if localStorage has anything before seeding defaults
    const lsRaw = localStorage.getItem(LS_MAPS_KEY);
    if (lsRaw) {
      const parsed = JSON.parse(lsRaw) as MindMapDocument[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        await Promise.all(parsed.map((m) => saveMap(m)));
        return parsed.sort((a, b) => b.updatedAt - a.updatedAt);
      }
    }

    // Seed initial sample maps
    const samples = createDefaultSampleMaps();
    await Promise.all(samples.map((m) => saveMap(m)));
    return samples;
  } catch {
    try {
      const raw = localStorage.getItem(LS_MAPS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MindMapDocument[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.sort((a, b) => b.updatedAt - a.updatedAt);
        }
      }
    } catch {
      // ignore
    }
    const samples = createDefaultSampleMaps();
    try {
      localStorage.setItem(LS_MAPS_KEY, JSON.stringify(samples));
    } catch {
      // ignore
    }
    return samples;
  }
}

export async function saveMap(doc: MindMapDocument): Promise<void> {
  // Always mirror to localStorage as safety net
  try {
    const raw = localStorage.getItem(LS_MAPS_KEY);
    const list: MindMapDocument[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((m) => m.id === doc.id);
    if (idx >= 0) list[idx] = doc;
    else list.unshift(doc);
    localStorage.setItem(LS_MAPS_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MAPS_STORE, 'readwrite');
      tx.objectStore(MAPS_STORE).put(doc);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback already handled in localStorage
  }
}

export async function removeMap(id: string): Promise<void> {
  try {
    const raw = localStorage.getItem(LS_MAPS_KEY);
    if (raw) {
      const list: MindMapDocument[] = JSON.parse(raw);
      localStorage.setItem(
        LS_MAPS_KEY,
        JSON.stringify(list.filter((m) => m.id !== id))
      );
    }
  } catch {
    // ignore
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MAPS_STORE, 'readwrite');
      tx.objectStore(MAPS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function getActiveMapId(): Promise<string | null> {
  try {
    const db = await openDatabase();
    const val = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(PREFS_STORE, 'readonly');
      const req = tx.objectStore(PREFS_STORE).get('activeMapId');
      req.onsuccess = () => resolve(req.result?.value ?? null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (val) return val;
  } catch {
    // ignore
  }
  return localStorage.getItem(LS_ACTIVE_KEY);
}

export async function setActiveMapId(id: string): Promise<void> {
  try {
    localStorage.setItem(LS_ACTIVE_KEY, id);
  } catch {
    // ignore
  }
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(PREFS_STORE, 'readwrite');
      tx.objectStore(PREFS_STORE).put({ key: 'activeMapId', value: id });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore
  }
}

export function getSavedTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(LS_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(LS_THEME_KEY, theme);
  } catch {
    // ignore
  }
}

function sanitizeNode(raw: unknown, regenerateIds: boolean): MindNode {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const childrenRaw = Array.isArray(obj.children) ? obj.children : [];
  return {
    id:
      regenerateIds || typeof obj.id !== 'string' || !obj.id.trim()
        ? createNodeId()
        : obj.id,
    title:
      typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim()
        : 'Untitled Node',
    description: typeof obj.description === 'string' ? obj.description : '',
    notes: typeof obj.notes === 'string' ? obj.notes : '',
    color: typeof obj.color === 'string' ? (obj.color as MindNode['color']) : undefined,
    shape:
      obj.shape === 'diamond' || obj.shape === 'rounded' || obj.shape === 'media'
        ? obj.shape
        : undefined,
    imageUrl:
      typeof obj.imageUrl === 'string' && obj.imageUrl.trim()
        ? obj.imageUrl.trim()
        : undefined,
    imageAlt:
      typeof obj.imageAlt === 'string' && obj.imageAlt.trim()
        ? obj.imageAlt.trim()
        : undefined,
    imageWidth:
      typeof obj.imageWidth === 'number' && Number.isFinite(obj.imageWidth) && obj.imageWidth > 0
        ? obj.imageWidth
        : undefined,
    imageHeight:
      typeof obj.imageHeight === 'number' && Number.isFinite(obj.imageHeight) && obj.imageHeight > 0
        ? obj.imageHeight
        : undefined,
    collapsed: Boolean(obj.collapsed),
    customWidth:
      typeof obj.customWidth === 'number' && Number.isFinite(obj.customWidth)
        ? obj.customWidth
        : undefined,
    customHeight:
      typeof obj.customHeight === 'number' && Number.isFinite(obj.customHeight)
        ? obj.customHeight
        : undefined,
    connectorLabel:
      typeof obj.connectorLabel === 'string' && obj.connectorLabel.trim()
        ? obj.connectorLabel.trim()
        : undefined,
    children: childrenRaw.map((c) => sanitizeNode(c, regenerateIds)),
  };
}

export function parseImportedMapsJson(jsonText: string): MindMapDocument[] {
  const parsed = JSON.parse(jsonText);
  const now = Date.now();

  const normalizeDoc = (item: unknown): MindMapDocument => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<
      string,
      unknown
    >;
    if (!obj.root || typeof obj.root !== 'object') {
      throw new Error('Invalid mind map format: missing root node.');
    }
    const root = sanitizeNode(obj.root, true);
    return {
      id: `map_${createNodeId()}_${now.toString(36)}`,
      title:
        typeof obj.title === 'string' && obj.title.trim()
          ? obj.title.trim()
          : root.title,
      createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : now,
      updatedAt: now,
      layout: obj.layout === 'bilateral' ? 'bilateral' : 'right',
      root,
    };
  };

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) throw new Error('Backup file contains no maps.');
    return parsed.map(normalizeDoc);
  }
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.maps)) {
      return obj.maps.map(normalizeDoc);
    }
    if (obj.root) {
      return [normalizeDoc(obj)];
    }
    // Support raw MindNode tree JSON directly
    if (typeof obj.title === 'string' && Array.isArray(obj.children)) {
      const root = sanitizeNode(obj, true);
      return [
        {
          id: `map_${createNodeId()}_${now.toString(36)}`,
          title: root.title,
          createdAt: now,
          updatedAt: now,
          layout: 'right',
          root,
        },
      ];
    }
  }
  throw new Error('Unrecognized JSON mind map structure.');
}

export async function loadAllDiagramObjects(): Promise<DiagramObjectItem[]> {
  try {
    const db = await openDatabase();
    const items = await new Promise<DiagramObjectItem[]>((resolve, reject) => {
      const tx = db.transaction(OBJECTS_STORE, 'readonly');
      const req = tx.objectStore(OBJECTS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as DiagramObjectItem[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (items.length > 0) {
      return items.sort((a, b) => b.updatedAt - a.updatedAt);
    }

    const lsRaw = localStorage.getItem(LS_OBJECTS_KEY);
    if (lsRaw) {
      const parsed = JSON.parse(lsRaw) as DiagramObjectItem[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        await Promise.all(parsed.map((o) => saveDiagramObject(o)));
        return parsed.sort((a, b) => b.updatedAt - a.updatedAt);
      }
    }
    return [];
  } catch {
    try {
      const raw = localStorage.getItem(LS_OBJECTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DiagramObjectItem[];
        if (Array.isArray(parsed)) {
          return parsed.sort((a, b) => b.updatedAt - a.updatedAt);
        }
      }
    } catch {
      // ignore
    }
    return [];
  }
}

export async function saveDiagramObject(item: DiagramObjectItem): Promise<void> {
  try {
    const raw = localStorage.getItem(LS_OBJECTS_KEY);
    const list: DiagramObjectItem[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((o) => o.id === item.id);
    if (idx >= 0) list[idx] = item;
    else list.unshift(item);
    localStorage.setItem(LS_OBJECTS_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OBJECTS_STORE, 'readwrite');
      tx.objectStore(OBJECTS_STORE).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback already handled in localStorage
  }
}

export async function removeDiagramObject(id: string): Promise<void> {
  try {
    const raw = localStorage.getItem(LS_OBJECTS_KEY);
    if (raw) {
      const list: DiagramObjectItem[] = JSON.parse(raw);
      localStorage.setItem(
        LS_OBJECTS_KEY,
        JSON.stringify(list.filter((o) => o.id !== id))
      );
    }
  } catch {
    // ignore
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OBJECTS_STORE, 'readwrite');
      tx.objectStore(OBJECTS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export function buildDiagramObjectItem(
  node: MindNode,
  nameOverride?: string
): DiagramObjectItem {
  const cloned = cloneSubtreeWithNewIds(node);
  const now = Date.now();
  return {
    id: `obj_${createNodeId()}_${now.toString(36)}`,
    name: (nameOverride ?? cloned.title).trim() || 'Diagram Object',
    description: cloned.description?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
    nodeCount: countTotalNodes(cloned),
    node: cloned,
  };
}

export function serializeDiagramObjectPayload(itemOrNode: DiagramObjectItem | MindNode, name?: string): string {
  const isItem = 'node' in itemOrNode && 'nodeCount' in itemOrNode;
  const rawNode = isItem ? itemOrNode.node : itemOrNode;
  const objName = isItem ? itemOrNode.name : (name ?? rawNode.title);
  return JSON.stringify(
    {
      kind: 'canopy-diagram-object',
      version: 1,
      name: objName,
      exportedAt: new Date().toISOString(),
      node: rawNode,
    },
    null,
    2
  );
}

export function parseDiagramObjectJson(jsonText: string): DiagramObjectItem[] {
  const parsed = JSON.parse(jsonText);
  const now = Date.now();

  const wrapNode = (rawNode: unknown, explicitName?: string): DiagramObjectItem => {
    const sanitized = sanitizeNode(rawNode, true);
    return {
      id: `obj_${createNodeId()}_${now.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name:
        typeof explicitName === 'string' && explicitName.trim()
          ? explicitName.trim()
          : sanitized.title,
      description: sanitized.description?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
      nodeCount: countTotalNodes(sanitized),
      node: sanitized,
    };
  };

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) throw new Error('File contains no diagram objects.');
    return parsed.map((entry) => {
      if (entry && typeof entry === 'object') {
        const rec = entry as Record<string, unknown>;
        if (rec.node && typeof rec.node === 'object') {
          return wrapNode(rec.node, typeof rec.name === 'string' ? rec.name : undefined);
        }
        if (rec.root && typeof rec.root === 'object') {
          return wrapNode(rec.root, typeof rec.title === 'string' ? rec.title : undefined);
        }
        if (typeof rec.title === 'string') {
          return wrapNode(rec);
        }
      }
      throw new Error('Invalid diagram object entry in array.');
    });
  }

  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;

    // Bundle of diagram objects
    if (Array.isArray(obj.objects)) {
      if (obj.objects.length === 0) throw new Error('No diagram objects in file.');
      return obj.objects.map((entry) => {
        const rec = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
        return wrapNode(
          rec.node ?? rec.root ?? rec,
          typeof rec.name === 'string' ? rec.name : undefined
        );
      });
    }

    // Standard single Canopy Diagram Object
    if (obj.node && typeof obj.node === 'object') {
      return [
        wrapNode(obj.node, typeof obj.name === 'string' ? obj.name : undefined),
      ];
    }

    // Full MindMapDocument uploaded as a diagram object
    if (obj.root && typeof obj.root === 'object') {
      return [
        wrapNode(obj.root, typeof obj.title === 'string' ? obj.title : undefined),
      ];
    }

    // Raw MindNode JSON
    if (typeof obj.title === 'string' || Array.isArray(obj.children)) {
      return [wrapNode(obj)];
    }
  }

  throw new Error('Unrecognized diagram object JSON format.');
}
