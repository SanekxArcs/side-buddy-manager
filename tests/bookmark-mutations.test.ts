import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILD_VERSION, PROTOCOL_VERSION } from '../shared/protocol';
import { deleteNodes, moveNodes, saveNode } from '../lib/bookmarks/mutations';
import { restoreBookmarks, removeBookmarks } from '../lib/bookmarks/bookmarks';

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
  // The index is passed down when known, so viewing a huge folder stays linear.
  const view = (node: FakeNode, known?: number): chrome.bookmarks.BookmarkTreeNode => {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    return {
      id: node.id, title: node.title, syncing: false,
      ...(node.parentId ? { parentId: node.parentId, index: known ?? parent!.children!.indexOf(node) } : {}),
      ...(node.url ? { url: node.url } : {}),
      ...(node.children ? { children: node.children.map((child, i) => view(child, i)) } : {}),
    } as chrome.bookmarks.BookmarkTreeNode;
  };
  const api = {
    getTree: async () => [view(nodes.get('0')!)],
    get: async (id: string) => [view(nodes.get(id)!)],
    getChildren: async (id: string) => nodes.get(id)!.children!.map((child, i) => view(child, i)),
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
    getSubTree: async (id: string) => [view(nodes.get(id)!)],
    removeTree: async (id: string) => {
      const drop = (node: FakeNode) => { nodes.delete(node.id); node.children?.forEach(drop); };
      const node = nodes.get(id)!;
      const siblings = nodes.get(node.parentId!)!.children!;
      siblings.splice(siblings.indexOf(node), 1);
      drop(node);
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
/** Marks sent to the worker and bookmarks created, in the order they happened. */
let events: string[];
/** When set, the worker refuses every mark, as a stale or failing worker would. */
let rejectMarks: boolean;
beforeEach(() => {
  fake = fakeBookmarks();
  events = [];
  rejectMarks = false;
  const storage = { session: { get: async () => ({}), set: async () => {} } };
  const create = fake.api.create;
  const bookmarks = {
    ...fake.api,
    create: async (input: Parameters<typeof create>[0]) => {
      events.push(`create ${input.url ?? input.title}`);
      return create(input);
    },
  };
  const runtime = {
    sendMessage: async (message: { command: { type: string; urls?: string[] } }) => {
      if (message.command.type === 'handshake')
        return { ok: true, value: { version: BUILD_VERSION, protocol: PROTOCOL_VERSION } };
      if (rejectMarks) return { ok: false, error: 'Too big' };
      // The worker acknowledges only after the marks are stored.
      await new Promise((resolve) => setTimeout(resolve, 5));
      events.push(`mark ${message.command.urls!.join(' ')}`);
      return { ok: true, value: null };
    },
  };
  vi.stubGlobal('chrome', { bookmarks, storage, runtime });
  vi.stubGlobal('browser', { bookmarks, storage, runtime });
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

describe('restoring deleted bookmarks', () => {
  it('marks every restored URL with the worker before creating any of them', async () => {
    const folder = await fake.api.create({ parentId: '2', title: 'F' });
    await fake.api.create({ parentId: folder.id, title: 'P', url: 'https://p.test/' });
    await fake.api.create({ parentId: folder.id, title: 'P again', url: 'https://p.test/' });
    const undo = await deleteNodes([folder.id, 'A']);
    expect(fake.order('1')).toBe('BCDE');
    await undo();
    expect(events).toEqual([
      'mark https://p.test/ https://p.test/ https://a.test/',
      'create https://a.test/',
      'create F',
      'create https://p.test/',
      'create https://p.test/',
    ]);
    expect(fake.node('1').children!.map((n) => n.title).join('')).toBe('ABCDE');
  });
  it('marks before recreating removed bookmarks on toast undo', async () => {
    const removed = await removeBookmarks(['A', 'B']);
    await restoreBookmarks(removed);
    expect(events).toEqual(['mark https://a.test/ https://b.test/', 'create https://b.test/', 'create https://a.test/']);
    expect(fake.node('1').children!.map((n) => n.title).join('')).toBe('ABCDE');
  });
  it('marks a new bookmark before saving it', async () => {
    await saveNode({ parentId: '2', title: 'New', url: 'https://new.test/' });
    expect(events).toEqual(['mark https://new.test/', 'create https://new.test/']);
  });
});

describe('restoring when the auto-sort marks fail', () => {
  async function bigFolder(count: number) {
    const folder = await fake.api.create({ parentId: '2', title: 'Big' });
    for (let i = 0; i < count; i++)
      await fake.api.create({ parentId: folder.id, title: `${i}`, url: `https://big.test/${i}` });
    return folder;
  }
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it('still recreates every bookmark of a large delete when the worker rejects the marks', async () => {
    const folder = await bigFolder(10_001);
    const undo = await deleteNodes([folder.id]);
    expect(fake.order('2')).toBe('XJ');
    rejectMarks = true;
    await undo();
    const restored = fake.node('2').children!.find((n) => n.title === 'Big')!;
    expect(restored.children!.map((n) => n.url)).toEqual(
      Array.from({ length: 10_001 }, (_, i) => `https://big.test/${i}`),
    );
    expect(events.filter((e) => e.startsWith('mark'))).toEqual([]);
    expect(warn).toHaveBeenCalled();
  });
  it('rolls a failed delete back even when the worker rejects the marks', async () => {
    const folder = await fake.api.create({ parentId: '2', title: 'F' });
    await fake.api.create({ parentId: folder.id, title: 'P', url: 'https://p.test/' });
    const remove = chrome.bookmarks.remove;
    (chrome.bookmarks as { remove: unknown }).remove = async () => {
      throw Error('boom');
    };
    rejectMarks = true;
    await expect(deleteNodes([folder.id, 'A'])).rejects.toThrow('boom');
    (chrome.bookmarks as { remove: unknown }).remove = remove;
    const restored = fake.node('2').children!.find((n) => n.title === 'F')!;
    expect(restored.children!.map((n) => n.url)).toEqual(['https://p.test/']);
  });
  it('sends more than 10,000 marks in chunks, all acknowledged before the first create', async () => {
    const folder = await bigFolder(25_000);
    const undo = await deleteNodes([folder.id]);
    await undo();
    const firstCreate = events.findIndex((e) => e.startsWith('create'));
    const marks = events.filter((e) => e.startsWith('mark'));
    expect(marks.map((e) => e.split(' ').length - 1)).toEqual([10_000, 10_000, 5_000]);
    expect(events.slice(0, 3)).toEqual(marks);
    expect(firstCreate).toBe(3);
    expect(marks.flatMap((e) => e.split(' ').slice(1))).toEqual(
      Array.from({ length: 25_000 }, (_, i) => `https://big.test/${i}`),
    );
    expect(events.filter((e) => e.startsWith('create')).length).toBe(25_001);
  });
  it('restoreBookmarks recreates the bookmarks when the mark is rejected', async () => {
    const removed = await removeBookmarks(['A', 'B']);
    rejectMarks = true;
    await restoreBookmarks(removed);
    expect(events).toEqual(['create https://b.test/', 'create https://a.test/']);
    expect(fake.node('1').children!.map((n) => n.title).join('')).toBe('ABCDE');
    expect(warn).toHaveBeenCalled();
  });
  it('a single new bookmark still fails when its mark is rejected', async () => {
    rejectMarks = true;
    await expect(saveNode({ parentId: '2', title: 'New', url: 'https://new.test/' })).rejects.toThrow('Too big');
    expect(events).toEqual([]);
  });
});
