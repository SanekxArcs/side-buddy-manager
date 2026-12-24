import { describe, it, expect } from 'vitest';
import { serialize } from 'node:v8';
import { Engine } from '../core/engine';
import { getNode, INBOX, initialState, makeNode, type PanelState, type State } from '../core/model';
import { harness } from './helpers';

const seed = () => {
  const s = initialState();
  for (let i = 0; i < 300; i++)
    s.nodes.push({
      ...makeNode('tab', `Saved ${i}`, INBOX, i),
      url: `https://example.test/${i}`,
      home: { url: `https://example.test/${i}`, title: `Saved ${i}`, pinned: false, at: 1 },
      notes: 'x'.repeat(200),
    });
  return s;
};

describe('undo history storage', () => {
  it('stores 30 mostly unchanged copies at a fraction of their full size', async () => {
    const h = harness(seed());
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const folder = (title: string) =>
      e.execute({ type: 'create', kind: 'folder', title, parentId: INBOX });
    for (let i = 0; i < 30; i++) s = (await folder(`F${i}`)) as State;
    expect(s.history).toHaveLength(30);
    const shared = serialize(s).length;
    const separate = serialize(structuredClone(JSON.parse(JSON.stringify(s)))).length;
    expect(shared).toBeLessThan(separate / 5);
  });

  it('undoes and redoes through shared copies', async () => {
    const h = harness(seed());
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const id = s.nodes.find((n) => n.title === 'Saved 3')!.id;
    await e.execute({ type: 'edit', id, title: 'Renamed once' });
    await e.execute({ type: 'edit', id, title: 'Renamed twice' });
    await e.execute({ type: 'create', kind: 'folder', title: 'Later', parentId: INBOX });
    s = (await e.execute({ type: 'undo' })) as State;
    s = (await e.execute({ type: 'undo' })) as State;
    expect(getNode(s, id).title).toBe('Renamed once');
    s = (await e.execute({ type: 'undo' })) as State;
    expect(getNode(s, id).title).toBe('Saved 3');
    s = (await e.execute({ type: 'redo' })) as State;
    expect(getNode(s, id).title).toBe('Renamed once');
  });

  it('renames a status inside every shared copy', async () => {
    const h = harness(seed());
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const folderState = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'Project',
      parentId: INBOX,
    })) as State;
    const project = folderState.nodes.find((n) => n.title === 'Project')!.id;
    await e.execute({ type: 'edit', id: project, status: 'Waiting' });
    await e.execute({ type: 'create', kind: 'folder', title: 'A', parentId: INBOX });
    await e.execute({ type: 'create', kind: 'folder', title: 'B', parentId: INBOX });
    const waiting = s.statuses!.find((v) => v.name === 'Waiting')!;
    s = (await e.execute({
      type: 'statusUpsert',
      id: waiting.id,
      name: 'Blocked',
      color: waiting.color,
    })) as State;
    const copies = s.history!.flatMap((x) => x.nodes).filter((n) => n.id === project);
    expect(copies.some((n) => n.status)).toBe(true);
    expect(copies.every((n) => !n.status || n.status === 'Blocked')).toBe(true);
  });

  it('answers panels with counts and summaries instead of full copies', async () => {
    const h = harness(seed());
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'create', kind: 'folder', title: 'F', parentId: INBOX });
    await e.execute({ type: 'create', kind: 'folder', title: 'G', parentId: INBOX });
    await e.execute({ type: 'snapshot', id: INBOX, title: 'Before cleanup' });
    const view = (await e.executeForPanel({ type: 'read' })) as PanelState;
    expect(view).not.toHaveProperty('history');
    expect(view).not.toHaveProperty('snapshots');
    // A snapshot copies the tree without changing it, so there is nothing to undo.
    expect(view.historyCount).toBe(2);
    expect(view.redoCount).toBe(0);
    expect(view.savedCopies).toEqual([
      expect.objectContaining({ title: 'Before cleanup', tabs: 300, workspaceId: INBOX }),
    ]);
    const full = (await e.execute({ type: 'read' })) as State;
    expect(JSON.stringify(view).length).toBeLessThan(JSON.stringify(full).length / 3);
  });
});
