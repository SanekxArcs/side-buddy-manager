import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { moveNodes, saveNode } from '../lib/bookmarks/mutations';

interface FakeNode { id: string; parentId?: string; title: string; url?: string; children?: FakeNode[] }

/** In-memory chrome.bookmarks with Chromium's move semantics. */
function fakeBookmarks() {
  const nodes = new Map<string, FakeNode>();
  const add = (node: FakeNode) => {
    nodes.set(node.id, node);
    if (node.parentId) nodes.get(node.parentId)!.children!.push(node);
    return node;
  };
  add({ id: '0', title: '', children: [] });
  add({ id: '1', parentId: '0', title: 'Bar', children: [] });
  add({ id: '2', parentId: '0', title: 'Other', children: [] });
  for (const id of ['A', 'B', 'C', 'D', 'E']) add({ id, parentId: '1', title: id, url: `https://${id.toLowerCase()}.test/` });
  add({ id: 'X', parentId: '2', title: 'X', url: 'https://x.test/' });
  add({ id: 'J', parentId: '2', title: 'J', url: 'javascript:alert(1)' });
  const view = (node: FakeNode): chrome.bookmarks.BookmarkTreeNode => {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    return {
      id: node.id, title: node.title, syncing: false,
      ...(node.parentId ? { parentId: node.parentId, index: parent!.children!.indexOf(node) } : {}),
      ...(node.url ? { url: node.url } : {}),
      ...(node.children ? { children: node.children.map(view) } : {}),
    } as chrome.bookmarks.BookmarkTreeNode;
  };
  const api = {
    getTree: async () => [view(nodes.get('0')!)],
    get: async (id: string) => [view(nodes.get(id)!)],
    getChildren: async (id: string) => nodes.get(id)!.children!.map(view),
    move: async (id: string, dest: { parentId?: string; index?: number }) => {
      const node = nodes.get(id)!;
      const oldParent = nodes.get(node.parentId!)!;
      const parent = nodes.get(dest.parentId ?? node.parentId!)!;
      const old = oldParent.children!.indexOf(node);
      let index = dest.index ?? parent.children!.length;
      if (parent === oldParent && index > old) index--;
      oldParent.children!.splice(old, 1);
      parent.children!.splice(index, 0, node);
      node.parentId = parent.id;
      return view(node);
    },
    update: async (id: string, changes: { title?: string; url?: string }) => {
      Object.assign(nodes.get(id)!, changes);
      return view(nodes.get(id)!);
    },
    create: async (input: { parentId: string; title: string; url?: string; index?: number }) => {
      const node: FakeNode = { id: `n${nodes.size}`, parentId: input.parentId, title: input.title, ...(input.url ? { url: input.url } : { children: [] }) };
      nodes.set(node.id, node);
      const siblings = nodes.get(input.parentId)!.children!;
      siblings.splice(input.index ?? siblings.length, 0, node);
      return view(node);
    },
    remove: async (id: string) => {
      const node = nodes.get(id)!;
      const siblings = nodes.get(node.parentId!)!.children!;
      siblings.splice(siblings.indexOf(node), 1);
      nodes.delete(id);
    },
  };
  return { api, order: (id: string) => nodes.get(id)!.children!.map((n) => n.id).join(''), node: (id: string) => nodes.get(id)! };
}

let fake: ReturnType<typeof fakeBookmarks>;
beforeEach(() => {
  fake = fakeBookmarks();
  const storage = { session: { get: async () => ({}), set: async () => {} } };
  vi.stubGlobal('chrome', { bookmarks: fake.api, storage });
  vi.stubGlobal('browser', { bookmarks: fake.api, storage });
});
afterEach(() => vi.unstubAllGlobals());

describe('moveNodes', () => {
  it.each([
    [['A'], 5, 'BCDEA'],
    [['A', 'B'], 5, 'CDEAB'],
    [['A', 'E'], 3, 'BCAED'],
    [['D', 'E'], 1, 'ADEBC'],
  ])('moves %j to slot %i and undoes it', async (ids, slot, expected) => {
    const undo = await moveNodes(ids, '1', slot);
    expect(fake.order('1')).toBe(expected);
    await undo();
    expect(fake.order('1')).toBe('ABCDE');
  });
  it('puts the last child back last when a cross-folder move is undone', async () => {
    const undo = await moveNodes(['E'], '2', 0);
    expect(fake.order('1')).toBe('ABCD');
    expect(fake.order('2')).toBe('EXJ');
    await undo();
    expect(fake.order('1')).toBe('ABCDE');
    expect(fake.order('2')).toBe('XJ');
  });
});

describe('saveNode', () => {
  it('renames a bookmarklet without re-validating its unchanged URL', async () => {
    await saveNode({ id: 'J', parentId: '2', title: 'New', url: 'javascript:alert(1)' });
    expect(fake.node('J').title).toBe('New');
    expect(fake.node('J').url).toBe('javascript:alert(1)');
  });
  it('still rejects a changed URL with an unsupported scheme', async () => {
    await expect(saveNode({ id: 'A', parentId: '1', title: 'A', url: 'javascript:x' })).rejects.toThrow();
    expect(fake.node('A').url).toBe('https://a.test/');
  });
});
