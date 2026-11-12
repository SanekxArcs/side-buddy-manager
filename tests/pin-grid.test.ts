import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { arrangeTiles, pinLayout, overlaps } from '../core/pin-grid';
import { pinEntries, pinnedNodes, INBOX, type State } from '../core/model';
import { exportBackup, parseBackup } from '../core/backup';
import { harness } from './helpers';
import { folderSections } from '../core/folder-archive';
import { treeIndex } from '../core/tree-index';
function collisionFree(s: State, id = INBOX) {
  const layout = pinLayout(s, id),
    tiles = [...layout.tiles.values()];
  for (let i = 0; i < tiles.length; i++) {
    expect(tiles[i]!.x + tiles[i]!.w).toBeLessThanOrEqual(layout.columns);
    for (let j = i + 1; j < tiles.length; j++) expect(overlaps(tiles[i]!, tiles[j]!)).toBe(false);
  }
}
describe('custom pinned grid', () => {
  it('migrates legacy rank into cells, reserves empty space, displaces overlaps and persists across archive/reopen/restart/export', async () => {
    const h = harness();
    for (let i = 0; i < 12; i++) h.addTab(i + 1, `https://pin.test/${i}`, i < 6 ? 1 : 2, -1, true);
    let e = new Engine(h.api, h.repo),
      s = (await e.execute({ type: 'read' })) as State;
    const ids = pinnedNodes(s).map((n) => n.id),
      id = ids[11]!;
    expect(pinLayout(s, INBOX).tiles.get(ids[0]!)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
    s = (await e.execute({ type: 'pinGrid', id: INBOX, columns: 6, rows: 4 })) as State;
    const target = { x: 2, y: 2, w: 2, h: 2 };
    s = (await e.execute({ type: 'pinTile', id, tile: target })) as State;
    expect(pinLayout(s, INBOX).tiles.get(id)).toEqual(target);
    collisionFree(s);
    const other = ids[0]!;
    s = (await e.execute({
      type: 'pinTile',
      id: other,
      tile: { x: 2, y: 2, w: 1, h: 1 },
    })) as State;
    expect(pinLayout(s, INBOX).tiles.get(other)).toEqual({ x: 2, y: 2, w: 1, h: 1 });
    collisionFree(s);
    const positions = s.nodes.filter((n) => ids.includes(n.id)).map((n) => [n.id, n.pinTile]);
    await e.execute({ type: 'saveClose', id });
    e = new Engine(h.api, h.repo);
    s = (await e.execute({ type: 'open', id })) as State;
    expect(s.nodes.filter((n) => ids.includes(n.id)).map((n) => [n.id, n.pinTile])).toEqual(
      positions,
    );
    const backup = parseBackup(exportBackup(s));
    expect(backup.find((n) => n.id === INBOX)?.pinGrid).toEqual({ columns: 6, rows: 4 });
    expect(backup.find((n) => n.id === other)?.pinTile).toEqual({ x: 2, y: 2, w: 1, h: 1 });
    s = (await e.execute({ type: 'pinGrid', id: INBOX, columns: 2, rows: 1 })) as State;
    collisionFree(s);
    expect(pinLayout(s, INBOX).totalRows).toBeGreaterThan(1);
  });
  it('persists aspect preference across resizing, restart and backups, defaulting old grids to square', async () => {
    const h = harness();
    let e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    expect(pinLayout(s, INBOX).keepAspect).toBe(true);
    await e.execute({ type: 'pinGrid', id: INBOX, columns: 4, rows: 2, keepAspect: false });
    await e.execute({ type: 'pinGrid', id: INBOX, columns: 3, rows: 2 });
    e = new Engine(h.api, h.repo);
    s = (await e.execute({ type: 'read' })) as State;
    expect(pinLayout(s, INBOX).keepAspect).toBe(false);
    expect(parseBackup(exportBackup(s)).find((n) => n.id === INBOX)?.pinGrid).toEqual({
      columns: 3,
      rows: 2,
      keepAspect: false,
    });
    s = (await e.execute({
      type: 'pinGrid',
      id: INBOX,
      columns: 3,
      rows: 2,
      keepAspect: true,
    })) as State;
    expect(pinLayout(s, INBOX).keepAspect).toBe(true);
  });
  it('validates bounds, separates workspaces and preserves custom images with saved pins', async () => {
    const h = harness();
    h.addTab(1, 'https://pin.test/a', 1, -1, true);
    h.addTab(2, 'https://pin.test/b', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'workspace', title: 'Other' })) as State;
    const [a, b] = pinnedNodes(s),
      ws = s.nodes.find((n) => n.title === 'Other')!;
    await e.execute({ type: 'move', id: b!.id, parentId: ws.id });
    await e.execute({ type: 'pinGrid', id: ws.id, columns: 3, rows: 5 });
    await e.execute({ type: 'pinTile', id: b!.id, tile: { x: 1, y: 1, w: 2, h: 2 } });
    s = (await e.execute({ type: 'edit', id: b!.id, icon: '⭐' })) as State;
    expect(pinLayout(s, INBOX).tiles.size).toBe(1);
    expect(pinLayout(s, ws.id).tiles.size).toBe(1);
    await expect(e.execute({ type: 'pinGrid', id: INBOX, columns: 0, rows: 1 })).rejects.toThrow(
      '2–12',
    );
    await expect(
      e.execute({ type: 'pinTile', id: a!.id, tile: { x: 6, y: 0, w: 2, h: 1 } }),
    ).rejects.toThrow('inside');
    await expect(
      e.execute({ type: 'pinTile', id: ws.id, tile: { x: 0, y: 0, w: 1, h: 1 } }),
    ).rejects.toThrow('pinned');
    s = (await e.execute({ type: 'saveClose', id: b!.id })) as State;
    expect(s.nodes.find((n) => n.id === b!.id)?.icon).toBe('⭐');
    expect(parseBackup(exportBackup(s)).find((n) => n.id === b!.id)?.icon).toBe('⭐');
  });
  it('pins folders as grid tiles after the pinned tabs, keeps them out of tab pins and backs them up', async () => {
    const h = harness();
    h.addTab(1, 'https://pin.test/a', 1, -1, true);
    h.addTab(2, 'https://pin.test/b', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({
      type: 'create',
      kind: 'folder',
      parentId: INBOX,
      title: 'Reading',
    })) as State;
    const folder = s.nodes.find((n) => n.title === 'Reading')!;
    s = (await e.execute({ type: 'pin', id: folder.id, pinned: true })) as State;
    expect(pinnedNodes(s).some((n) => n.id === folder.id)).toBe(false);
    const rows = (st: State) =>
      folderSections(st, INBOX, {}, treeIndex(st)).normal.map((r) => r.n.id);
    expect(rows(s)).not.toContain(folder.id);
    expect(pinEntries(s).at(-1)?.id).toBe(folder.id);
    expect(pinLayout(s, INBOX).tiles.get(folder.id)).toEqual({ x: 2, y: 0, w: 1, h: 1 });
    s = (await e.execute({
      type: 'pinTile',
      id: folder.id,
      tile: { x: 0, y: 1, w: 2, h: 2 },
    })) as State;
    collisionFree(s);
    s = (await e.execute({
      type: 'reorderPin',
      id: folder.id,
      targetId: pinnedNodes(s)[0]!.id,
      placement: 'before',
    })) as State;
    expect(pinEntries(s)[0]?.id).toBe(folder.id);
    const restored = parseBackup(exportBackup(s)).find((n) => n.id === folder.id);
    expect(restored?.pinnedFolder).toBe(true);
    expect(restored?.pinTile).toEqual({ x: 0, y: 1, w: 2, h: 2 });
    s = (await e.execute({ type: 'pin', id: folder.id, pinned: false })) as State;
    const unpinned = s.nodes.find((n) => n.id === folder.id)!;
    expect(unpinned.pinnedFolder).toBeUndefined();
    expect(unpinned.pinTile).toBeUndefined();
    expect(pinLayout(s, INBOX).tiles.has(folder.id)).toBe(false);
    expect(rows(s)).toContain(folder.id);
    await expect(e.execute({ type: 'pin', id: INBOX, pinned: true })).rejects.toThrow(
      'Choose a tab',
    );
  });
});
describe('swapping pinned tiles', () => {
  const grid = (entries: Record<string, [number, number, number?, number?]>) =>
    new Map(Object.entries(entries).map(([id, [x, y, w = 1, h = 1]]) => [id, { x, y, w, h }]));
  it('trades places with the tile it lands on and leaves the rest alone', () => {
    const tiles = grid({ a: [0, 0], b: [1, 0], c: [2, 0], d: [3, 0] });
    const next = arrangeTiles(tiles, 7, 'a', { x: 2, y: 0, w: 1, h: 1 });
    expect(next.get('a')).toEqual({ x: 2, y: 0, w: 1, h: 1 });
    expect(next.get('c')).toEqual({ x: 0, y: 0, w: 1, h: 1 });
    expect(next.get('b')).toEqual(tiles.get('b'));
    expect(next.get('d')).toEqual(tiles.get('d'));
  });
  it('swaps a big tile with a same-sized one and keeps several small ones together', () => {
    const tiles = grid({ big: [0, 0, 2, 2], other: [4, 0, 2, 2], x: [2, 0], y: [2, 1] });
    let next = arrangeTiles(tiles, 7, 'big', { x: 4, y: 0, w: 2, h: 2 });
    expect(next.get('other')).toEqual({ x: 0, y: 0, w: 2, h: 2 });
    expect(next.get('x')).toEqual(tiles.get('x'));
    // A 2×2 dropped onto a column of two 1×1 tiles moves both into the space it left.
    next = arrangeTiles(tiles, 7, 'big', { x: 2, y: 0, w: 2, h: 2 });
    expect(next.get('x')).toEqual({ x: 0, y: 0, w: 1, h: 1 });
    expect(next.get('y')).toEqual({ x: 0, y: 1, w: 1, h: 1 });
    expect(next.get('other')).toEqual(tiles.get('other'));
  });
  it('sends a tile that does not fit the vacated spot to the nearest free cell', () => {
    const tiles = grid({ small: [0, 0], big: [1, 0, 2, 2], c: [0, 1] });
    const next = arrangeTiles(tiles, 4, 'small', { x: 1, y: 0, w: 1, h: 1 });
    const values = [...next.values()];
    for (let i = 0; i < values.length; i++)
      for (let j = i + 1; j < values.length; j++)
        expect(overlaps(values[i]!, values[j]!)).toBe(false);
    expect(next.get('c')).toEqual(tiles.get('c'));
    expect(next.get('big')!.x + next.get('big')!.w).toBeLessThanOrEqual(4);
  });
  it('growing a tile moves only the neighbours it covers', () => {
    const tiles = grid({ a: [0, 0], b: [1, 0], c: [2, 0], d: [0, 1] });
    const next = arrangeTiles(tiles, 4, 'a', { x: 0, y: 0, w: 2, h: 1 });
    expect(next.get('c')).toEqual(tiles.get('c'));
    expect(next.get('d')).toEqual(tiles.get('d'));
    expect(overlaps(next.get('b')!, next.get('a')!)).toBe(false);
  });
  it('swaps through the pinTile command and persists both positions', async () => {
    const h = harness();
    for (let i = 0; i < 4; i++) h.addTab(i + 1, `https://swap.test/${i}`, 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const [a, b, c, d] = pinnedNodes(s).map((n) => n.id);
    const before = pinLayout(s, INBOX).tiles;
    s = (await e.execute({ type: 'pinTile', id: a!, tile: before.get(c!)! })) as State;
    const after = pinLayout(s, INBOX).tiles;
    expect(after.get(a!)).toEqual(before.get(c!));
    expect(after.get(c!)).toEqual(before.get(a!));
    expect(after.get(b!)).toEqual(before.get(b!));
    expect(after.get(d!)).toEqual(before.get(d!));
    collisionFree(s);
  });
});
describe('saving the previewed pinned layout', () => {
  it('saves the layout the panel showed, and falls back to its own swap when it is invalid', async () => {
    const h = harness();
    for (let i = 0; i < 4; i++) h.addTab(i + 1, `https://exact.test/${i}`, 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const [a, b, c, d] = pinnedNodes(s).map((n) => n.id) as [string, string, string, string];
    const shown = {
      [a]: { x: 3, y: 1, w: 1, h: 1 },
      [b]: { x: 0, y: 2, w: 2, h: 1 },
      [c]: { x: 5, y: 0, w: 1, h: 1 },
      [d]: { x: 6, y: 1, w: 1, h: 1 },
    };
    s = (await e.execute({ type: 'pinTile', id: a, tile: shown[a], layout: shown })) as State;
    let tiles = pinLayout(s, INBOX).tiles;
    for (const [id, t] of Object.entries(shown)) expect(tiles.get(id)).toEqual(t);
    // Overlapping layout: ignored, the swap is worked out from the saved grid instead.
    const before = tiles;
    s = (await e.execute({
      type: 'pinTile',
      id: c,
      tile: before.get(d)!,
      layout: { [c]: before.get(d)!, [d]: before.get(d)! },
    })) as State;
    tiles = pinLayout(s, INBOX).tiles;
    expect(tiles.get(c)).toEqual(before.get(d));
    expect(tiles.get(d)).toEqual(before.get(c));
    collisionFree(s);
  });
  it('puts a tile that cannot fit the vacated spot next to it', () => {
    // A 1×2 dropped on a 2×2: the 2×2 lands as close to where the 1×2 was as it can.
    const tiles = new Map([
      ['big', { x: 0, y: 0, w: 2, h: 2 }],
      ['tall', { x: 3, y: 0, w: 1, h: 2 }],
      ['x', { x: 4, y: 0, w: 1, h: 1 }],
    ]);
    const next = arrangeTiles(tiles, 8, 'tall', { x: 1, y: 0, w: 1, h: 2 });
    expect(next.get('big')).toEqual({ x: 2, y: 0, w: 2, h: 2 });
    expect(next.get('x')).toEqual(tiles.get('x'));
  });
});
describe('dragging between the tree and the pinned grid', () => {
  it('pins a row into the cell it was dropped on and unpins a tile dropped into the tree', async () => {
    const h = harness();
    h.addTab(1, 'https://pin.test/a', 1, -1, true);
    h.addTab(2, 'https://pin.test/b', 1, -1, true);
    h.addTab(3, 'https://row.test/', 1);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const row = s.nodes.find((n) => n.url === 'https://row.test/')!.id;
    const first = pinnedNodes(s)[0]!.id;
    expect(pinLayout(s, INBOX).tiles.get(first)).toEqual({ x: 0, y: 0, w: 1, h: 1 });

    // Dropped on an occupied cell: the row takes it, the tile that was there makes room.
    s = (await e.execute({ type: 'pin', id: row, pinned: true, cell: { x: 0, y: 0 } })) as State;
    expect(s.bindings.find((b) => b.nodeId === row)!.pinned).toBe(true);
    expect(pinLayout(s, INBOX).tiles.get(row)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
    expect(pinLayout(s, INBOX).tiles.size).toBe(3);
    collisionFree(s);

    // A cell beyond the last column is brought back inside the grid.
    s = (await e.execute({ type: 'pin', id: row, pinned: false })) as State;
    s = (await e.execute({ type: 'pin', id: row, pinned: true, cell: { x: 11, y: 1 } })) as State;
    expect(pinLayout(s, INBOX).tiles.get(row)).toEqual({ x: 6, y: 1, w: 1, h: 1 });

    s = (await e.execute({ type: 'create', kind: 'folder', title: 'Target' })) as State;
    const folder = s.nodes.find((n) => n.title === 'Target')!.id;
    s = (await e.execute({ type: 'move', id: first, parentId: folder, unpin: true })) as State;
    expect(s.bindings.find((b) => b.nodeId === first)!.pinned).toBe(false);
    expect(s.nodes.find((n) => n.id === first)!.parentId).toBe(folder);
    expect(pinEntries(s).some((n) => n.id === first)).toBe(false);
  });
});
