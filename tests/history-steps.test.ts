import { describe, expect, it } from 'vitest';
import { Engine, type Command } from '../core/engine';
import { INBOX, initialState, makeNode, type State, type TreeNode } from '../core/model';
import { harness } from './helpers';

const link = (title: string, parentId = INBOX, position = 0): TreeNode => {
  const url = `https://example.test/${title}`;
  return {
    ...makeNode('tab', title, parentId, position),
    id: title,
    url,
    home: { url, title, pinned: false, at: 1 },
  };
};

/** Recently removed with `count` links, the newest first: old-0, old-1, ... */
const trashOf = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `trash-${i}`,
    at: Date.now(),
    node: link(`old-${i}`),
  }));

const start = (seed: State) => {
  const h = harness(seed);
  const e = new Engine(h.api, h.repo);
  return async (c: Command) => (await e.execute(c)) as State;
};

const createFolder = (title: string): Command => ({
  type: 'create',
  kind: 'folder',
  title,
  parentId: INBOX,
});
const trashTitles = (s: State) => s.trash!.map((x) => x.node.title);
const oldTitles = (count: number) => trashOf(count).map((x) => x.node.title);

describe('undo and redo stacks', () => {
  it.each(['undo', 'redo'] as const)('%s with nothing to step to changes nothing', async (type) => {
    const seed = initialState();
    const folder = { ...makeNode('folder', 'Folder', INBOX), id: 'folder' };
    seed.nodes.push(folder, link('a', 'folder'), link('b', 'folder', 1));
    seed.rules = [
      {
        id: 'rule',
        folderId: 'folder',
        kind: 'domain',
        pattern: 'example.test',
        enabled: true,
        priority: 0,
      },
    ];
    seed.trash = trashOf(3);
    const run = start(seed);
    const parts = ({ nodes, rules, trash, history, redo }: State) =>
      structuredClone({ nodes, rules, trash, history, redo });
    const before = parts(await run({ type: 'read' }));
    expect(before.history).toEqual([]);
    expect(before.redo).toEqual([]);
    expect(parts(await run({ type }))).toEqual(before);
  });

  it('keeps the last 30 steps and drops the oldest', async () => {
    const run = start(initialState());
    let s = await run({ type: 'read' });
    for (let i = 0; i < 32; i++) s = await run(createFolder(`F${i}`));
    expect(s.history).toHaveLength(30);
    // Each entry is the tree before its step, so the first one left is the step that made F2.
    const folders = (index: number) =>
      s.history!.at(index)!.nodes.filter((n) => /^F\d+$/.test(n.title)).length;
    expect(folders(0)).toBe(2);
    expect(folders(-1)).toBe(31);
  });

  it('forgets undone steps once a new one is recorded', async () => {
    const run = start(initialState());
    await run(createFolder('First'));
    let s = await run({ type: 'undo' });
    expect(s.redo).toHaveLength(1);
    s = await run(createFolder('Second'));
    expect(s.redo).toEqual([]);
    expect(s.history).toHaveLength(1);
  });
});

describe('Recently removed limit', () => {
  it('keeps 100 links when one more is removed', async () => {
    const seed = initialState();
    seed.nodes.push(link('new'));
    seed.trash = trashOf(100);
    const s = await start(seed)({ type: 'closeRemove', id: 'new' });
    expect(trashTitles(s)).toEqual(['new', ...oldTitles(99)]);
  });

  it('keeps 100 links when a folder goes with its contents', async () => {
    const seed = initialState();
    seed.nodes.push(
      { ...makeNode('folder', 'Folder', INBOX), id: 'folder' },
      link('a', 'folder', 0),
      link('b', 'folder', 1),
      link('c', 'folder', 2),
    );
    seed.trash = trashOf(100);
    const s = await start(seed)({ type: 'deleteContainer', id: 'folder', withContents: true });
    // `subtree` walks siblings from the last one, and the list follows that order.
    expect(trashTitles(s)).toEqual(['c', 'b', 'a', ...oldTitles(97)]);
  });

  it('puts a restored link back first when the restore is undone', async () => {
    const seed = initialState();
    seed.trash = trashOf(4);
    const run = start(seed);
    let s = await run({ type: 'restoreTrash', id: 'trash-2' });
    expect(trashTitles(s)).toEqual(['old-0', 'old-1', 'old-3']);
    s = await run({ type: 'undo' });
    expect(trashTitles(s)).toEqual(['old-2', 'old-0', 'old-1', 'old-3']);
    expect(s.nodes.some((n) => n.id === 'old-2')).toBe(false);
    expect(s.redo!.map((x) => x.title)).toEqual(['restoreTrash']);
  });
});
