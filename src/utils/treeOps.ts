import { AUTO_BRANCH_COLORS } from './colors';
import { BranchColorKey, MindNode } from '../types/mindmap';

export function createNodeId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().slice(0, 8);
  }
  return `n_${Math.random().toString(36).slice(2, 10)}`;
}

export function createNewNode(
  title = 'New Idea',
  color?: BranchColorKey,
  shape?: MindNode['shape']
): MindNode {
  return {
    id: createNodeId(),
    title,
    description: '',
    notes: '',
    color,
    shape,
    collapsed: false,
    children: [],
  };
}

export function findNode(root: MindNode, id: string): MindNode | null {
  if (root.id === id) return root;
  for (const child of root.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

export function findParent(
  root: MindNode,
  targetId: string
): { parent: MindNode; index: number } | null {
  for (let i = 0; i < root.children.length; i++) {
    if (root.children[i].id === targetId) {
      return { parent: root, index: i };
    }
    const deeper = findParent(root.children[i], targetId);
    if (deeper) return deeper;
  }
  return null;
}

export function countDescendants(node: MindNode): number {
  let count = 0;
  for (const child of node.children) {
    count += 1 + countDescendants(child);
  }
  return count;
}

export function countTotalNodes(node: MindNode): number {
  return 1 + countDescendants(node);
}

export function getMaxDepth(node: MindNode, current = 0): number {
  if (node.children.length === 0) return current;
  let max = current;
  for (const child of node.children) {
    max = Math.max(max, getMaxDepth(child, current + 1));
  }
  return max;
}

export function isDescendant(
  root: MindNode,
  ancestorId: string,
  candidateId: string
): boolean {
  const ancestor = findNode(root, ancestorId);
  if (!ancestor) return false;
  if (ancestor.id === candidateId) return true;
  return ancestor.children.some((c) => isDescendant(c, c.id, candidateId));
}

export function updateNode(
  root: MindNode,
  targetId: string,
  updater: (node: MindNode) => MindNode
): MindNode {
  if (root.id === targetId) {
    return updater(root);
  }
  let changed = false;
  const nextChildren = root.children.map((child) => {
    const updated = updateNode(child, targetId, updater);
    if (updated !== child) changed = true;
    return updated;
  });
  return changed ? { ...root, children: nextChildren } : root;
}

export function addChildNode(
  root: MindNode,
  parentId: string,
  newNode?: MindNode
): { root: MindNode; added: MindNode } {
  const parent = findNode(root, parentId);
  const nextColor =
    parentId === root.id
      ? AUTO_BRANCH_COLORS[root.children.length % AUTO_BRANCH_COLORS.length]
      : undefined;
  const nodeToAdd = newNode ?? createNewNode('New Branch', nextColor);

  const nextRoot = updateNode(root, parentId, (node) => ({
    ...node,
    collapsed: false,
    children: [...node.children, nodeToAdd],
  }));

  if (!parent) {
    return { root, added: nodeToAdd };
  }
  return { root: nextRoot, added: nodeToAdd };
}

export function addSiblingNode(
  root: MindNode,
  targetId: string,
  newNode?: MindNode
): { root: MindNode; added: MindNode } | null {
  if (root.id === targetId) {
    // Root has no siblings; add a child instead
    return addChildNode(root, root.id, newNode);
  }
  const parentInfo = findParent(root, targetId);
  if (!parentInfo) return null;

  const isDepth1 = parentInfo.parent.id === root.id;
  const nextColor = isDepth1
    ? AUTO_BRANCH_COLORS[
        parentInfo.parent.children.length % AUTO_BRANCH_COLORS.length
      ]
    : undefined;
  const nodeToAdd = newNode ?? createNewNode('New Sibling', nextColor);

  const nextRoot = updateNode(root, parentInfo.parent.id, (parent) => {
    const nextChildren = [...parent.children];
    nextChildren.splice(parentInfo.index + 1, 0, nodeToAdd);
    return {
      ...parent,
      collapsed: false,
      children: nextChildren,
    };
  });

  return { root: nextRoot, added: nodeToAdd };
}

export function deleteNode(root: MindNode, targetId: string): MindNode {
  if (root.id === targetId) return root; // Cannot delete root
  return {
    ...root,
    children: root.children
      .filter((child) => child.id !== targetId)
      .map((child) => deleteNode(child, targetId)),
  };
}

export function cloneSubtreeWithNewIds(node: MindNode): MindNode {
  return {
    ...node,
    id: createNodeId(),
    children: node.children.map(cloneSubtreeWithNewIds),
  };
}

export function moveNode(
  root: MindNode,
  sourceId: string,
  targetId: string,
  position: 'inside' | 'before' | 'after'
): MindNode {
  if (sourceId === root.id || sourceId === targetId) return root;
  if (isDescendant(root, sourceId, targetId)) return root;

  const sourceNode = findNode(root, sourceId);
  if (!sourceNode) return root;

  // Remove source from current location
  const withoutSource = deleteNode(root, sourceId);

  if (position === 'inside') {
    return updateNode(withoutSource, targetId, (target) => ({
      ...target,
      collapsed: false,
      children: [...target.children, sourceNode],
    }));
  }

  // Insert before or after targetId under its parent
  const targetParentInfo = findParent(withoutSource, targetId);
  if (!targetParentInfo) {
    // target was root
    return updateNode(withoutSource, withoutSource.id, (r) => ({
      ...r,
      collapsed: false,
      children: [...r.children, sourceNode],
    }));
  }

  return updateNode(withoutSource, targetParentInfo.parent.id, (parent) => {
    const idx = parent.children.findIndex((c) => c.id === targetId);
    if (idx === -1) return parent;
    const insertIdx = position === 'before' ? idx : idx + 1;
    const nextChildren = [...parent.children];
    nextChildren.splice(insertIdx, 0, sourceNode);
    return {
      ...parent,
      collapsed: false,
      children: nextChildren,
    };
  });
}

export function setAllCollapsed(
  node: MindNode,
  collapsed: boolean,
  minDepthToCollapse = 0,
  currentDepth = 0
): MindNode {
  const shouldCollapse =
    node.children.length > 0 && currentDepth >= minDepthToCollapse
      ? collapsed
      : false;
  return {
    ...node,
    collapsed: shouldCollapse,
    children: node.children.map((c) =>
      setAllCollapsed(c, collapsed, minDepthToCollapse, currentDepth + 1)
    ),
  };
}

export function expandPathToNode(root: MindNode, targetId: string): MindNode {
  if (root.id === targetId) return root;
  let containsTarget = false;
  const nextChildren = root.children.map((child) => {
    if (findNode(child, targetId)) {
      containsTarget = true;
      return expandPathToNode(child, targetId);
    }
    return child;
  });
  if (!containsTarget) return root;
  return {
    ...root,
    collapsed: false,
    children: nextChildren,
  };
}

export function searchNodes(root: MindNode, query: string): MindNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const results: MindNode[] = [];
  function walk(n: MindNode) {
    const haystack =
      `${n.title} ${n.description ?? ''} ${n.notes ?? ''} ${n.imageAlt ?? ''}`.toLowerCase();
    if (haystack.includes(q)) {
      results.push(n);
    }
    n.children.forEach(walk);
  }
  walk(root);
  return results;
}
