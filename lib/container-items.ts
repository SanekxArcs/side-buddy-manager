import { currentLanguage, t } from './i18n';
import type { State, TreeNode } from '../core/model';

export interface SearchItem {
  id: string;
  /** The full name: what the closed control shows, what a search looks in. */
  label: string;
  /** The short name shown in the list, when the full one is a path. */
  name?: string;
  /** Said next to the short name, such as the parent path. */
  hint?: string;
}

interface Path {
  /** Ancestors above the node: 0 for a workspace. */
  depth: number;
  parents: string;
  full: string;
}

/**
 * Workspaces and folders as choices, easy to scan: workspaces first in their own order, then
 * folders of the first level, of the second, and so on, each level sorted by name.
 */
export function containerItems(state: State, nodes: TreeNode[]): SearchItem[] {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  // Each path extends its parent's, so a deep tree costs one step per folder, not one per ancestor.
  const paths = new Map<string, Path>();
  const pathOf = (node: TreeNode): Path => {
    const chain: TreeNode[] = [];
    const seen = new Set<string>();
    let at: TreeNode | undefined = node;
    while (at && !paths.has(at.id) && !seen.has(at.id)) {
      seen.add(at.id);
      chain.push(at);
      at = at.parentId ? byId.get(at.parentId) : undefined;
    }
    let path = (at && paths.get(at.id)) || { depth: -1, parents: '', full: '' };
    for (const n of chain.reverse()) {
      path = {
        depth: path.depth + 1,
        parents: path.full,
        full: path.depth < 0 ? n.title : `${path.full} / ${n.title}`,
      };
      paths.set(n.id, path);
    }
    return path;
  };
  const order = new Map(state.nodes.map((n, i) => [n.id, i]));
  const collator = new Intl.Collator(currentLanguage(), { numeric: true, sensitivity: 'base' });
  return nodes
    .map((node) => ({ node, path: pathOf(node) }))
    .sort(
      (a, b) =>
        a.path.depth - b.path.depth ||
        (a.path.depth === 0
          ? order.get(a.node.id)! - order.get(b.node.id)!
          : collator.compare(a.node.title, b.node.title) ||
            collator.compare(a.path.parents, b.path.parents)),
    )
    .map(({ node, path }) => ({
      id: node.id,
      // The same words the tree uses for a place: "Workspace · Workspace root", "Parent / Child".
      label: node.type === 'workspace' ? `${node.title} · ${t('Workspace root')}` : path.full,
      name: node.title,
      hint: node.type === 'workspace' ? t('Workspace root') : path.parents,
    }));
}

/** Items whose name holds every typed word; names that start with the text come first. */
export function searchItems(items: SearchItem[], query: string) {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  const text = words.join(' ');
  const rank = (item: SearchItem) => {
    const name = (item.name ?? item.label).toLocaleLowerCase();
    return name.startsWith(text) ? 0 : words.every((word) => name.includes(word)) ? 1 : 2;
  };
  return items
    .filter((item) => {
      const whole = `${item.label} ${item.name ?? ''}`.toLocaleLowerCase();
      return words.every((word) => whole.includes(word));
    })
    .map((item, index) => ({ item, index, rank: rank(item) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.item);
}
