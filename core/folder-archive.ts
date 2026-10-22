import { ancestors, type State, type TreeNode } from './model';
import { treeIndex } from './tree-index';
export const isArchived = (s: State, id: string) =>
  ancestors(s, id).some((n) => n.type === 'folder' && n.archived);
export type FolderRow = { n: TreeNode; depth: number; view?: string; context?: boolean };
export function folderSections(
  s: State,
  workspaceId: string,
  expanded: Record<string, boolean> = {},
  index = treeIndex(s),
) {
  const { byId, byParent, bindings } = index;
  const roots = index
    .descendants(workspaceId)
    .filter((n) => n.type === 'folder' && n.archived && !index.archived.has(n.parentId!));
  const paths = new Set<string>();
  for (const root of roots) {
    let n: TreeNode | undefined = root;
    while (n && !paths.has(n.id)) {
      paths.add(n.id);
      n = n.parentId ? byId.get(n.parentId) : undefined;
    }
  }
  const guides: { id: string; depth: number }[] = [];
  const normal: FolderRow[] = [],
    archived: FolderRow[] = [];
  const localRows = new Map<string, FolderRow[]>();
  type Task =
    | { kind: 'node'; n: TreeNode; depth: number; all: boolean; view: string }
    | { kind: 'archive'; n: TreeNode; depth: number };
  const todo: Task[] = [];
  const push = (parentId: string, depth: number, all: boolean, view: string) => {
    const list = byParent.get(parentId) ?? [];
    for (let i = list.length - 1; i >= 0; i--) {
      const n = list[i]!;
      if (all || n.type !== 'folder' || !n.archived)
        todo.push({ kind: 'node', n, depth, all, view });
    }
  };
  push(workspaceId, 0, false, 'main');
  while (todo.length) {
    const task = todo.pop()!,
      { n, depth } = task;
    if (task.kind === 'archive') {
      const list = (byParent.get(n.id) ?? []).filter((c) => c.type === 'folder' && c.archived);
      if (!list.length) continue;
      guides.push({ id: `archive:${n.id}`, depth });
      if (expanded[n.id])
        for (let i = list.length - 1; i >= 0; i--)
          todo.push({ kind: 'node', n: list[i]!, depth, all: true, view: `local:${n.id}` });
      continue;
    }
    const { all, view } = task;
    if (all || !(bindings.get(n.id)?.pinned ?? n.home?.pinned)) {
      const row = { n, depth, view };
      normal.push(row);
      guides.push({ id: `${view}:${n.id}`, depth });
      if (view.startsWith('local:')) {
        const list = localRows.get(view) ?? [];
        list.push(row);
        localRows.set(view, list);
      }
    }
    if (n.type === 'folder' && n.expanded) {
      if (!all) todo.push({ kind: 'archive', n, depth: depth + 1 });
      push(n.id, depth + 1, all, view);
    }
  }
  const walk = (byParent.get(workspaceId) ?? [])
    .map((n) => ({ n, depth: 0, all: false }))
    .reverse();
  while (walk.length) {
    const { n, depth, all } = walk.pop()!;
    if (!all && !paths.has(n.id)) continue;
    const inherited = all || (n.type === 'folder' && !!n.archived);
    archived.push({ n, depth, view: 'global', context: !inherited });
    if (n.type === 'folder' && (inherited ? n.expanded : (expanded[`path:${n.id}`] ?? true))) {
      const list = byParent.get(n.id) ?? [];
      for (let i = list.length - 1; i >= 0; i--)
        walk.push({ n: list[i]!, depth: depth + 1, all: inherited });
    }
  }
  return { normal, archived, roots, guides, localRows };
}
