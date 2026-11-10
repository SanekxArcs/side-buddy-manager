import { ancestors, type State, type TreeNode } from './model';
import { treeIndex } from './tree-index';
import { isAgentGroup } from './agent-groups';

const DAY = 86_400_000;
export const ARCHIVE_AFTER_DAYS = 30;
export type ArchiveSuggestion = { n: TreeNode; idleDays: number };
/**
 * Folders nobody used for `archiveAfterDays`: no tab inside was opened, saved, closed or
 * rearranged, and no suggestion for it or a parent was kept. Only the topmost such folder
 * is listed. Folders with open tabs, empty, favorite and archived folders are skipped,
 * and so are agent groups, which have their own section.
 */
export function archiveSuggestions(
  s: State,
  workspaceId: string,
  now = Date.now(),
  index = treeIndex(s),
): ArchiveSuggestion[] {
  const days = s.archiveAfterDays ?? ARCHIVE_AFTER_DAYS;
  if (!days) return [];
  // descendants() lists every parent before its children.
  const nodes = index.descendants(workspaceId);
  const reviewed = new Map<string, number>(),
    used = new Map<string, number>();
  for (const n of nodes)
    reviewed.set(n.id, Math.max(reviewed.get(n.parentId!) ?? 0, n.reviewedAt ?? 0));
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i]!;
    const own =
      n.type === 'tab'
        ? Math.max(n.lastAccessed ?? 0, n.home?.at ?? 0, n.updatedAt)
        : (n.reviewedAt ?? 0);
    const last = Math.max(used.get(n.id) ?? 0, own);
    used.set(n.id, last);
    if (n.parentId) used.set(n.parentId, Math.max(used.get(n.parentId) ?? 0, last));
  }
  const idle = (n: TreeNode) => now - Math.max(used.get(n.id) ?? 0, reviewed.get(n.id) ?? 0);
  const stale = (n?: TreeNode) =>
    !!n &&
    n.type === 'folder' &&
    !index.archived.has(n.id) &&
    !isAgentGroup(s, n, index.byId) &&
    !n.favorite &&
    !n.essential &&
    (index.tabs.get(n.id) ?? 0) > 0 &&
    !index.live.get(n.id) &&
    idle(n) >= days * DAY;
  return nodes
    .filter((n) => stale(n) && !stale(index.byId.get(n.parentId!)))
    .map((n) => ({ n, idleDays: Math.floor(idle(n) / DAY) }))
    .sort((a, b) => b.idleDays - a.idleDays || a.n.title.localeCompare(b.n.title));
}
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
  // Tab groups opened by agents leave the tree for their own section.
  const agentRoots = (byParent.get(workspaceId) ?? []).filter((n) => isAgentGroup(s, n, byId));
  const agentIds = new Set(agentRoots.map((n) => n.id));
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
      // Pinned folders live in the pinned grid, like pinned tabs; unpinning brings them back.
      if (all || n.type !== 'folder' || (!n.archived && !n.pinnedFolder && !agentIds.has(n.id)))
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
  const agents: FolderRow[] = [];
  const listed = agentRoots.map((n) => ({ n, depth: 0 })).reverse();
  while (listed.length) {
    const { n, depth } = listed.pop()!;
    if (n.type === 'tab' && (bindings.get(n.id)?.pinned ?? n.home?.pinned)) continue;
    agents.push({ n, depth, view: 'agents' });
    if (n.type === 'folder' && n.expanded) {
      const list = byParent.get(n.id) ?? [];
      for (let i = list.length - 1; i >= 0; i--) listed.push({ n: list[i]!, depth: depth + 1 });
    }
  }
  return { normal, archived, roots, guides, localRows, agents, agentRoots };
}
