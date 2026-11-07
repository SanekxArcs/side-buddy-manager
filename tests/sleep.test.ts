import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { INBOX, type State } from '../core/model';
import { treeIndex } from '../core/tree-index';
import { harness } from './helpers';

async function setup() {
  const h = harness();
  h.addTab(1, 'https://a.test/');
  h.addTab(2, 'https://b.test/');
  h.addTab(3, 'https://viewing.test/').active = true;
  h.addTab(4, 'https://music.test/').audible = true;
  const e = new Engine(h.api, h.repo);
  let s = (await e.execute({ type: 'read' })) as State;
  s = (await e.execute({
    type: 'create',
    kind: 'folder',
    title: 'Work',
    parentId: INBOX,
  })) as State;
  const folder = s.nodes.find((n) => n.title === 'Work')!;
  const node = (tabId: number) => s.bindings.find((b) => b.tabId === tabId)!.nodeId;
  for (const tabId of [1, 2, 3, 4])
    s = (await e.execute({ type: 'move', id: node(tabId), parentId: folder.id })) as State;
  return { h, e, s, folder, node };
}

describe('sleep', () => {
  it('puts every open tab in a folder to sleep except the viewed and playing ones', async () => {
    const { h, e, s: before, folder } = await setup();
    expect(treeIndex(before).awake.get(folder.id)).toBe(2);
    const s = (await e.execute({ type: 'sleep', id: folder.id })) as State;
    expect(h.mocks.tabs.discard.mock.calls.map(([id]) => id).sort()).toEqual([1, 2]);
    expect(h.tabs.filter((t) => t.discarded).map((t) => t.id)).toEqual([1, 2]);
    // Sleeping keeps every tab open and in place, and adds no undo step.
    expect(s.bindings).toHaveLength(4);
    expect(s.history).toHaveLength(before.history!.length);
    expect(treeIndex(s).awake.get(folder.id)).toBe(0);
  });

  it('explains why a single tab cannot sleep', async () => {
    const { e, node } = await setup();
    await expect(e.execute({ type: 'sleep', id: node(3) })).rejects.toThrow(
      'Chrome cannot put the tab you are viewing to sleep. Switch to another tab first.',
    );
    await expect(e.execute({ type: 'sleep', id: node(4) })).rejects.toThrow(
      'This tab is playing sound, so it stays awake.',
    );
  });

  it('follows a new tab ID and reports tabs Chrome refused', async () => {
    const { h, e, node } = await setup();
    const a = node(1);
    h.mocks.tabs.discard.mockImplementationOnce(async (id: number) => {
      const tab = h.tabs.find((t) => t.id === id)!;
      Object.assign(tab, { id: 41, discarded: true });
      return structuredClone(tab);
    });
    let s = (await e.execute({ type: 'sleep', id: a })) as State;
    expect(s.bindings.find((b) => b.nodeId === a)).toMatchObject({ tabId: 41, discarded: true });
    h.mocks.tabs.discard.mockResolvedValueOnce(undefined as never);
    await expect(e.execute({ type: 'sleep', id: node(2) })).rejects.toThrow(
      'Tabs Chrome could not put to sleep: 1. They stay loaded.',
    );
    s = (await e.execute({ type: 'read' })) as State;
    expect(s.bindings.find((b) => b.tabId === 2)?.discarded).toBe(false);
  });
});

describe('sound', () => {
  it('counts tabs playing sound on the tab and every folder above it', async () => {
    const { s, folder, node } = await setup();
    const index = treeIndex(s);
    expect(index.audible.get(node(4))).toBe(1);
    expect(index.audible.get(node(1))).toBe(0);
    expect(index.audible.get(folder.id)).toBe(1);
    expect(index.audible.get(INBOX)).toBe(1);
  });
});
