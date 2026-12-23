import { isAgentGroup } from './agent-groups';
import { userKept, type State, type TreeNode } from './model';
import { treeIndex } from './tree-index';

/** Opening more tabs than this at once asks first. */
export const MANY_TABS = 10;

/**
 * Saved tabs that Open all on a folder or workspace would open. Folders in the archive stay
 * closed, unless the archived folder itself is the one being opened.
 */
export function tabsToOpen(s: State, id: string): TreeNode[] {
  const index = treeIndex(s);
  const whole = index.archived.has(id);
  return index
    .descendants(id)
    .filter(
      (n) => n.type === 'tab' && !index.bindings.has(n.id) && (whole || !index.archived.has(n.id)),
    );
}

export interface LooseTabs {
  /** Open tabs and saved links in no folder, which the cleanup removes. */
  remove: TreeNode[];
  open: number;
  /** Loose, but marked by the user: notes, a name, icon, status, favorite or Keep open. */
  kept: number;
}
/** Tabs directly in a workspace, in no folder at any level. Pinned tabs are never counted. */
export function looseTabs(s: State, workspaceId?: string, skipUrl?: string): LooseTabs {
  const index = treeIndex(s);
  const result: LooseTabs = { remove: [], open: 0, kept: 0 };
  /** Whether anything at or under a tab stays, so the tab above it stays too. */
  const visit = (n: TreeNode): boolean => {
    if (n.type !== 'tab') return true;
    let holds = false;
    for (const child of index.byParent.get(n.id) ?? []) if (visit(child)) holds = true;
    const b = index.bindings.get(n.id);
    if (b ? b.pinned : n.home?.pinned) return true;
    if (skipUrl && n.url?.startsWith(skipUrl)) return true;
    if (userKept(n)) {
      result.kept++;
      return true;
    }
    if (holds) return true;
    result.remove.push(n);
    if (b) result.open++;
    return false;
  };
  for (const ws of s.nodes)
    if (ws.type === 'workspace' && (!workspaceId || ws.id === workspaceId))
      for (const n of index.byParent.get(ws.id) ?? []) if (n.type === 'tab') visit(n);
  return result;
}

/** A folder Chrome made at the top of a workspace for a tab group. */
export const importedTop = (n: TreeNode | undefined, parent: TreeNode | undefined) =>
  n?.type === 'folder' && !!n.importedGroup && parent?.type === 'workspace';

export interface FolderCopy {
  copy: TreeNode;
  original: TreeNode;
  tabs: number;
}
/**
 * Chrome-made folders at the top of a workspace that repeat a folder of the same name kept
 * elsewhere: earlier versions left these after a browser restart. With several folders of
 * that name, the one sharing the most addresses is the original; without any, none is.
 */
export function copiedFolders(s: State): FolderCopy[] {
  const index = treeIndex(s);
  const byTitle = new Map<string, TreeNode[]>();
  const copies: TreeNode[] = [];
  for (const n of s.nodes) {
    if (n.type !== 'folder') continue;
    if (importedTop(n, index.byId.get(n.parentId!))) {
      if (!isAgentGroup(s, n, index.byId)) copies.push(n);
    } else byTitle.set(n.title.trim(), [...(byTitle.get(n.title.trim()) ?? []), n]);
  }
  const addresses = (id: string) =>
    new Set(
      index
        .descendants(id)
        .filter((n) => n.type === 'tab')
        .flatMap((n) => [n.url, n.home?.url])
        .filter(Boolean),
    );
  const result: FolderCopy[] = [];
  for (const copy of copies) {
    const inside = new Set(index.descendants(copy.id).map((n) => n.id));
    const own = addresses(copy.id);
    const options = (byTitle.get(copy.title.trim()) ?? [])
      .filter((n) => !inside.has(n.id))
      .map((n) => {
        const theirs = addresses(n.id);
        return { n, shared: [...own].filter((u) => theirs.has(u)).length };
      })
      .sort((a, b) => b.shared - a.shared);
    const [best, next] = options;
    if (!best || (next && next.shared === best.shared)) continue;
    result.push({ copy, original: best.n, tabs: index.tabs.get(copy.id) ?? 0 });
  }
  return result;
}

/** How many tabs a command would newly open in Chrome. */
export function tabsOpenedBy(
  s: State,
  c: { type: string; id?: string; ids?: string[]; action?: string },
): number {
  const known = (id: string) => s.nodes.some((n) => n.id === id);
  if ((c.type === 'openTree' || c.type === 'openWindow') && c.id && known(c.id))
    return tabsToOpen(s, c.id).length;
  if (c.type !== 'bulk' || c.action !== 'open') return 0;
  const index = treeIndex(s);
  return new Set(
    (c.ids ?? [])
      .filter(known)
      .flatMap((id) => index.descendants(id))
      .filter((n) => n.type === 'tab' && !index.bindings.has(n.id))
      .map((n) => n.id),
  ).size;
}
