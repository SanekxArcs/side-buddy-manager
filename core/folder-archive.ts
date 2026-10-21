import { ancestors, children, subtree, type State, type TreeNode } from './model';
export const isArchived = (s: State, id: string) =>
  ancestors(s, id).some((n) => n.type === 'folder' && n.archived);
export type FolderRow = { n: TreeNode; depth: number; view?: string; context?: boolean };
export function folderSections(
  s: State,
  workspaceId: string,
  expanded: Record<string, boolean> = {},
) {
  const roots = subtree(s, workspaceId).filter(
    (n) =>
      n.type === 'folder' &&
      n.archived &&
      !ancestors(s, n.id)
        .slice(1)
        .some((a) => a.type === 'folder' && a.archived),
  );
  const paths = new Set(roots.flatMap((n) => ancestors(s, n.id).map((a) => a.id)));
  const guides: { id: string; depth: number }[] = [];
  const normal: FolderRow[] = [],
    archived: FolderRow[] = [];
  const walkNormal = (parentId: string, depth: number, all = false, view = 'main') => {
    for (const n of children(s, parentId).filter(
      (n) => all || !n.archived || n.type !== 'folder',
    )) {
      const pinned = s.bindings.find((b) => b.nodeId === n.id)?.pinned ?? n.home?.pinned;
      if (all || !pinned) {
        normal.push({ n, depth, view });
        guides.push({ id: `${view}:${n.id}`, depth });
      }
      if (n.type === 'folder' && n.expanded) {
        walkNormal(n.id, depth + 1, all, view);
        const archivedChildren = children(s, n.id).filter((c) => c.type === 'folder' && c.archived);
        if (!all && archivedChildren.length)
          guides.push({ id: `archive:${n.id}`, depth: depth + 1 });
        if (!all && expanded[n.id])
          for (const child of archivedChildren) {
            normal.push({ n: child, depth: depth + 1, view: `local:${n.id}` });
            guides.push({ id: `local:${n.id}:${child.id}`, depth: depth + 1 });
            if (child.expanded) walkNormal(child.id, depth + 2, true, `local:${n.id}`);
          }
      }
    }
  };
  const walkArchive = (parentId: string, depth: number, all = false) => {
    for (const n of children(s, parentId)) {
      if (!all && !paths.has(n.id)) continue;
      const inherited = all || (n.type === 'folder' && !!n.archived);
      archived.push({ n, depth, view: 'global', context: !inherited });
      if (n.type === 'folder' && (inherited ? n.expanded : (expanded[`path:${n.id}`] ?? true)))
        walkArchive(n.id, depth + 1, inherited);
    }
  };
  walkNormal(workspaceId, 0);
  walkArchive(workspaceId, 0);
  return { normal, archived, roots, guides };
}
