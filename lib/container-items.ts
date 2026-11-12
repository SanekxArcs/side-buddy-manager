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

/**
 * Workspaces and folders as choices, easy to scan: workspaces first in their own order, then
 * folders of the first level, of the second, and so on, each level sorted by name.
 */
export function containerItems(state: State, nodes: TreeNode[]): SearchItem[] {
  const byId = new Map(state.nodes.map((n) => [n.id, n]));
  const path = (node: TreeNode) => {
    const names: string[] = [];
    const seen = new Set<string>();
    for (
      let parent = node.parentId ? byId.get(node.parentId) : undefined;
      parent && !seen.has(parent.id);
      parent = parent.parentId ? byId.get(parent.parentId) : undefined
    ) {
      seen.add(parent.id);
      names.unshift(parent.title);
    }
    return names;
  };
  const order = new Map(state.nodes.map((n, i) => [n.id, i]));
  const collator = new Intl.Collator(currentLanguage(), { numeric: true, sensitivity: 'base' });
  return nodes
    .map((node) => ({ node, parents: path(node) }))
    .sort(
      (a, b) =>
        a.parents.length - b.parents.length ||
        (a.parents.length === 0
          ? order.get(a.node.id)! - order.get(b.node.id)!
          : collator.compare(a.node.title, b.node.title) ||
            collator.compare(a.parents.join('/'), b.parents.join('/'))),
    )
    .map(({ node, parents }) => ({
      id: node.id,
      // The same words the tree uses for a place: "Workspace · Workspace root", "Parent / Child".
      label:
        node.type === 'workspace'
          ? `${node.title} · ${t('Workspace root')}`
          : [...parents, node.title].join(' / '),
      name: node.title,
      hint: node.type === 'workspace' ? t('Workspace root') : parents.join(' / '),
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
