import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { pinLayout, overlaps } from '../core/pin-grid';
import { pinnedNodes, INBOX, type State } from '../core/model';
import { exportBackup, parseBackup } from '../core/backup';
import { harness } from './helpers';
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
});
