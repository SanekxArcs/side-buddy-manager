import { describe, expect, it } from 'vitest';
import { dropMode, dropTarget, orderItems, survivorRow, treeRows } from '../lib/bookmarks/tree';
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

describe('focus after a delete', () => {
  const idx = build();
  // bar, zeta, z1, alpha, empty, empty:empty, b2, b1
  const rows = treeRows(idx, { expanded: new Set(['bar', 'zeta', 'empty']), foldersFirst: true, order: 'manual' });

  it('goes to the next row, or to the previous one when the last is deleted', () => {
    expect(survivorRow(rows, idx, ['b2'])).toBe('b1');
    expect(survivorRow(rows, idx, ['b1'])).toBe('b2');
  });
  it('skips the rows inside a deleted folder', () => {
    expect(survivorRow(rows, idx, ['zeta'])).toBe('alpha');
  });
  it('never lands on an empty-folder row', () => {
    expect(rows.some((r) => r.id === 'empty:empty')).toBe(true);
    expect(survivorRow(rows, idx, ['alpha', 'empty'])).toBe('b2');
    expect(survivorRow(rows, idx, ['b2', 'b1'])).toBe('empty');
  });
  it('is undefined when nothing deleted is listed', () => {
    expect(survivorRow(rows, idx, ['a1'])).toBeUndefined();
  });
});

describe('bookmark drops', () => {
  const folderRow = { id: 'zeta', kind: 'folder', parentId: 'bar', index: 1 } as const;
  const markRow = { id: 'b1', kind: 'bookmark', parentId: 'bar', index: 2 } as const;
  const rootRow = { id: 'bar', kind: 'folder', parentId: null, index: 0 } as const;

  it('reads the pointer height as before, inside or after', () => {
    expect([0, 0.5, 1].map((y) => dropMode(false, true, y))).toEqual(['inside', 'inside', 'inside']);
    expect([0.25, 0.5, 0.75].map((y) => dropMode(true, true, y))).toEqual(['before', 'inside', 'after']);
    expect([0.49, 0.5].map((y) => dropMode(true, false, y))).toEqual(['before', 'after']);
  });
  it('accepts only drops into folders in A–Z view', () => {
    expect(dropTarget(markRow, 'inside', false)).toBeUndefined();
    expect(dropTarget(folderRow, 'before', false)).toBeUndefined();
    expect(dropTarget(folderRow, 'inside', false)).toEqual({ parent: 'zeta', position: undefined });
  });
  it('places a drop before or after a row in Chrome order', () => {
    expect(dropTarget(markRow, 'before', true)).toEqual({ parent: 'bar', position: 2 });
    expect(dropTarget(markRow, 'after', true)).toEqual({ parent: 'bar', position: 3 });
  });
  it('rejects a drop next to a root folder', () => {
    expect(dropTarget(rootRow, 'before', true)).toBeUndefined();
  });
  it('files a drop onto a bookmark into its folder, without a position', () => {
    const target = dropTarget(markRow, 'inside', true);
    expect(target?.parent).toBe('bar');
    expect(target?.position).toBeUndefined();
  });
});
