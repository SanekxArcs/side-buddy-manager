import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { pinnedNodes, INBOX, type State } from '../core/model';
import { exportBackup, parseBackup } from '../core/backup';
import { harness } from './helpers';
describe('durable pinned order', () => {
  it('reorders 12 pins across windows and preserves order through archive, reopen, native moves and worker restart', async () => {
    const h = harness();
    for (let i = 0; i < 12; i++) h.addTab(i + 1, `https://pin.test/${i}`, i < 6 ? 1 : 2, -1, true);
    let e = new Engine(h.api, h.repo),
      s = (await e.execute({ type: 'read' })) as State;
    const original = pinnedNodes(s).map((n) => n.id),
      last = original[11]!,
      first = original[0]!;
    s = (await e.execute({
      type: 'reorderPin',
      id: last,
      targetId: first,
      placement: 'before',
    })) as State;
    const order = [last, ...original.slice(0, 11)];
    expect(pinnedNodes(s).map((n) => n.id)).toEqual(order);
    const parents = s.nodes.map((n) => [n.id, n.parentId]);
    s = (await e.execute({ type: 'saveClose', id: original[4]! })) as State;
    expect(pinnedNodes(s).map((n) => n.id)).toEqual(order);
    e = new Engine(h.api, h.repo);
    s = (await e.execute({ type: 'open', id: original[4]! })) as State;
    expect(pinnedNodes(s).map((n) => n.id)).toEqual(order);
    for (const t of h.tabs) t.index = 11 - t.index;
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(pinnedNodes(s).map((n) => n.id)).toEqual(order);
    expect(s.nodes.map((n) => [n.id, n.parentId])).toEqual(parents);
    s = (await e.execute({
      type: 'reorderPin',
      id: last,
      targetId: original[10]!,
      placement: 'after',
    })) as State;
    expect(pinnedNodes(s).at(-1)?.id).toBe(last);
    const parsed = parseBackup(exportBackup(s));
    for (const n of pinnedNodes(s))
      expect(parsed.find((p) => p.id === n.id)?.pinOrder).toBe(n.pinOrder);
  });
  it('seeds legacy pins once and appends newly pinned tabs without reordering closed pins', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test', 2, -1, true);
    h.addTab(2, 'https://b.test', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const order = pinnedNodes(s).map((n) => n.id);
    expect(s.bindings.find((b) => b.nodeId === order[0])?.windowId).toBe(1);
    await e.execute({ type: 'saveClose', id: order[0]! });
    h.addTab(3, 'https://c.test', 1, -1, true);
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(
      pinnedNodes(s)
        .slice(0, 2)
        .map((n) => n.id),
    ).toEqual(order);
  });
  it('validates non-pin and cross-workspace targets before changing ranks', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test', 1, -1, true);
    h.addTab(2, 'https://b.test', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'workspace', title: 'Other' })) as State;
    const [a, b] = pinnedNodes(s),
      ws = s.nodes.find((n) => n.title === 'Other')!;
    await e.execute({ type: 'move', id: b!.id, parentId: ws.id });
    await expect(
      e.execute({ type: 'reorderPin', id: a!.id, targetId: b!.id, placement: 'after' }),
    ).rejects.toThrow('same workspace');
    await expect(
      e.execute({ type: 'reorderPin', id: a!.id, targetId: INBOX, placement: 'after' }),
    ).rejects.toThrow('two pinned');
  });
});
