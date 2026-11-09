import { describe, expect, it } from 'vitest';
import { orderItems, treeRows } from '../lib/bookmarks/tree';
import type { BookmarkIndex } from '../lib/bookmarks/bookmarks';

const folder = (id: string, parentId: string | null, index: number, title = id) => ({
  id, parentId, index, title, path: title, isRoot: parentId === null, locked: false,
});
const mark = (id: string, parentId: string, index: number, title = id) => ({
  id, parentId, index, title, url: `https://${id}.test/`, path: parentId, dateAdded: 0,
});
function build() {
  const folders = [folder('bar', null, 0, 'Bookmarks bar'), folder('zeta', 'bar', 1, 'Zeta'), folder('alpha', 'bar', 3, 'Alpha'), folder('empty', 'bar', 4, 'Empty')];
  const bookmarks = [mark('b2', 'bar', 0, 'banana'), mark('b1', 'bar', 2, 'apple'), mark('z1', 'zeta', 0, 'deep link'), mark('a1', 'alpha', 0, 'x')];
  return {
    folders, bookmarks, roots: folders.filter((f) => f.isRoot),
    folderById: new Map(folders.map((f) => [f.id, f])),
    bookmarkById: new Map(bookmarks.map((b) => [b.id, b])),
  } as unknown as BookmarkIndex;
}
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

describe('bookmarks tree rows', () => {
  it('puts folders first in Chrome order, or keeps Chrome order entirely', () => {
    const idx = build();
    expect(ids(treeRows(idx, { expanded: new Set(['bar']), foldersFirst: true, order: 'manual' }))).toEqual(['bar', 'zeta', 'alpha', 'empty', 'b2', 'b1']);
    expect(ids(treeRows(idx, { expanded: new Set(['bar']), foldersFirst: false, order: 'manual' }))).toEqual(['bar', 'b2', 'zeta', 'b1', 'alpha', 'empty']);
  });
  it('sorts A–Z with folders first', () => {
    const rows = treeRows(build(), { expanded: new Set(['bar']), foldersFirst: true, order: 'alpha' });
    expect(ids(rows)).toEqual(['bar', 'alpha', 'empty', 'zeta', 'b1', 'b2']);
  });
  it('shows an empty-folder row and counts everything inside', () => {
    const rows = treeRows(build(), { expanded: new Set(['bar', 'empty']), foldersFirst: true, order: 'manual' });
    const at = rows.findIndex((r) => r.id === 'empty');
    expect(rows[at + 1]).toMatchObject({ id: 'empty:empty', kind: 'empty', parentId: 'empty', depth: 2 });
    expect(rows[0]!.total).toBe(4);
  });
  it('filters to matches and the folders that lead to them, opened', () => {
    const rows = treeRows(build(), { expanded: new Set(), query: 'deep', foldersFirst: true, order: 'manual' });
    expect(ids(rows)).toEqual(['bar', 'zeta', 'z1']);
  });
  it('orders numbers naturally', () => {
    const items = ['Item 10', 'Item 2', 'Item 1'].map((title, index) => ({ kind: 'bookmark', title, index }));
    expect(orderItems(items, { foldersFirst: true, order: 'alpha' }).map((i) => i.title)).toEqual(['Item 1', 'Item 2', 'Item 10']);
  });
});
