import type { BookmarkIndex } from './bookmarks';
import type { BookmarkOrder } from './settings';

export type TreeRow = {
  id: string;
  kind: 'folder' | 'bookmark' | 'empty';
  title: string;
  url?: string;
  parentId: string | null;
  depth: number;
  /** Position in Chrome's own order, used for before/after drops. */
  index: number;
  /** Everything inside, at any depth (folders only). */
  total: number;
};

type Item = Omit<TreeRow, 'depth' | 'total'>;
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Folders first and/or A–Z, without changing anything in Chrome. */
export function orderItems<T extends { kind: string; title: string; url?: string; index: number }>(
  items: T[],
  options: { foldersFirst: boolean; order: BookmarkOrder },
) {
  return [...items].sort((a, b) => {
    if (options.foldersFirst && (a.kind === 'folder') !== (b.kind === 'folder'))
      return a.kind === 'folder' ? -1 : 1;
    if (options.order === 'alpha') {
      const byTitle = collator.compare(a.title || a.url || '', b.title || b.url || '');
      if (byTitle) return byTitle;
    }
    return a.index - b.index;
  });
}

/** The visible rows of the bookmarks tree, in display order. */
export function treeRows(
  index: BookmarkIndex,
  options: { expanded: Set<string>; query?: string; foldersFirst: boolean; order: BookmarkOrder },
): TreeRow[] {
  const children = new Map<string | null, Item[]>();
  const push = (parent: string | null, item: Item) => {
    const list = children.get(parent);
    if (list) list.push(item);
    else children.set(parent, [item]);
  };
  for (const f of index.folders)
    push(f.parentId, { id: f.id, kind: 'folder', title: f.title, parentId: f.parentId, index: f.index });
  for (const b of index.bookmarks)
    push(b.parentId, { id: b.id, kind: 'bookmark', title: b.title, url: b.url, parentId: b.parentId, index: b.index });

  const totals = new Map<string, number>();
  const total = (id: string): number => {
    const known = totals.get(id);
    if (known !== undefined) return known;
    let sum = 0;
    for (const c of children.get(id) ?? []) sum += c.kind === 'folder' ? total(c.id) : 1;
    totals.set(id, sum);
    return sum;
  };

  // While filtering, show matches with the folders that lead to them, all opened.
  const query = options.query?.trim().toLowerCase();
  let keep: Set<string> | undefined;
  if (query) {
    keep = new Set();
    const parentOf = (id: string | null) =>
      id ? (index.folderById.get(id)?.parentId ?? index.bookmarkById.get(id)?.parentId ?? null) : null;
    for (const list of children.values())
      for (const item of list)
        if (`${item.title} ${item.url ?? ''}`.toLowerCase().includes(query)) {
          let id: string | null = item.id;
          while (id && !keep.has(id)) {
            keep.add(id);
            id = parentOf(id);
          }
        }
  }

  const rows: TreeRow[] = [];
  const walk = (parent: string | null, depth: number) => {
    const list = (children.get(parent) ?? []).filter((item) => !keep || keep.has(item.id));
    for (const item of orderItems(list, options)) {
      rows.push({ ...item, depth, total: item.kind === 'folder' ? total(item.id) : 0 });
      if (item.kind !== 'folder' || !(keep || options.expanded.has(item.id))) continue;
      if (!keep && !(children.get(item.id)?.length))
        rows.push({ id: `empty:${item.id}`, kind: 'empty', title: '', parentId: item.id, depth: depth + 1, index: 0, total: 0 });
      else walk(item.id, depth + 1);
    }
  };
  walk(null, 0);
  return rows;
}

/** The row that takes focus once these are gone, so the keyboard keeps its place in the tree. */
export function survivorRow(
  rows: TreeRow[],
  index: Pick<BookmarkIndex, 'folderById'>,
  ids: string[],
): string | undefined {
  const gone = new Set(ids);
  const isGone = (row: TreeRow) => {
    if (gone.has(row.id)) return true;
    for (let p = row.parentId ?? null; p; p = index.folderById.get(p)?.parentId ?? null)
      if (gone.has(p)) return true;
    return false;
  };
  const real = rows.filter((r) => r.kind !== 'empty');
  const first = real.findIndex((r) => gone.has(r.id));
  if (first < 0) return undefined;
  const after = real.slice(first + 1).find((r) => !isGone(r));
  const before = real
    .slice(0, first)
    .reverse()
    .find((r) => !isGone(r));
  return (after ?? before)?.id;
}

export type DropMode = 'inside' | 'before' | 'after';

/** A folder's edges still mean before/after, so things can be dropped next to it, not only in it. */
export function dropMode(ordered: boolean, isFolder: boolean, y: number): DropMode {
  if (!ordered) return 'inside';
  if (isFolder && y > 0.25 && y < 0.75) return 'inside';
  return y < 0.5 ? 'before' : 'after';
}

/** Where a drop lands in Chrome; without a position it goes to the end of the folder. */
export function dropTarget(
  row: Pick<TreeRow, 'id' | 'kind' | 'parentId' | 'index'>,
  mode: DropMode,
  ordered: boolean,
): { parent: string; position?: number } | undefined {
  // In A–Z view a drop between rows has no meaning, and dropping onto a bookmark
  // would silently file it into the parent folder. Only folders accept drops there.
  if (!ordered && !(row.kind === 'folder' && mode === 'inside')) return undefined;
  const parent = row.kind === 'folder' && mode === 'inside' ? row.id : row.parentId;
  if (!parent) return undefined;
  const position =
    mode === 'inside' || !ordered ? undefined : row.index + (mode === 'after' ? 1 : 0);
  return { parent, position };
}
