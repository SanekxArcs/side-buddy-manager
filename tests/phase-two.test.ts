import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../core/engine';
import { initialState, makeNode, subtree, type State } from '../core/model';
import { treeIndex } from '../core/tree-index';
import { folderSections } from '../core/folder-archive';
import { rankSearch, searchItems } from '../core/search';
import { harness } from './helpers';
import { BookmarkStore } from '../lib/bookmark-store';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
describe('cached reads and durable writes', () => {
  it('preserves the last known URL through an empty navigation observation, then accepts the committed address', async () => {
    const h = harness();
    h.addTab(1, 'https://navigation.test/home');
    const e = new Engine(h.api, h.repo),
      initial = (await e.execute({ type: 'read' })) as State;
    const id = initial.bindings[0]!.nodeId;
    h.tabs[0]!.url = '';
    e.invalidate();
    await e.execute({ type: 'savePlace', id });
    expect(h.persisted().nodes.find((n) => n.id === id)?.home?.url).toBe(
      'https://navigation.test/home',
    );
    h.tabs[0]!.url = 'https://navigation.test/next';
    e.invalidate();
    const next = (await e.execute({ type: 'read' })) as State;
    expect(next.nodes.find((n) => n.id === id)).toMatchObject({
      url: 'https://navigation.test/next',
      home: { url: 'https://navigation.test/home' },
    });
  });
  it('prefers URL events over a transient blank query and still accepts an explicit navigation to about:blank', async () => {
    const h = harness();
    h.addTab(1, 'about:blank');
    const e = new Engine(h.api, h.repo);
    e.observeTabUrl(1, 'https://navigation.test/committed');
    const first = (await e.execute({ type: 'read' })) as State;
    const id = first.bindings[0]!.nodeId;
    await e.execute({ type: 'savePlace', id });
    expect(h.persisted().nodes.find((n) => n.id === id)?.home?.url).toBe(
      'https://navigation.test/committed',
    );
    e.observeTabUrl(1, 'about:blank');
    expect(((await e.execute({ type: 'read' })) as State).nodes.find((n) => n.id === id)?.url).toBe(
      'about:blank',
    );
    e.forgetTab(1);
    h.tabs.splice(0);
    await e.execute({ type: 'read' });
    h.addTab(1, 'https://another.test');
    e.invalidate();
    expect(((await e.execute({ type: 'read' })) as State).bindings).toHaveLength(1);
  });
  it('does no browser scan or disk write for repeated clean reads and skips unchanged reconciliation writes', async () => {
    const h = harness(),
      save = vi.spyOn(h.repo, 'save'),
      e = new Engine(h.api, h.repo);
    const first = (await e.execute({ type: 'read' })) as State;
    save.mockClear();
    h.mocks.tabs.query.mockClear();
    const values = await Promise.all(Array.from({ length: 50 }, () => e.execute({ type: 'read' })));
    expect(h.mocks.tabs.query).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    expect(values.every((v) => typeof v !== 'string' && v.revision === first.revision)).toBe(true);
    await e.execute({ type: 'reconcile' });
    await e.execute({ type: 'reconcile' });
    expect(save).not.toHaveBeenCalled();
    await new Engine(h.api, h.repo).execute({ type: 'read' });
    expect(save).not.toHaveBeenCalled();
    expect(((await e.execute({ type: 'read' })) as State).history).toHaveLength(0);
  });
  it('coalesces invalidations into the next read, keeps snapshot copies isolated and gives the tracker only labels', async () => {
    const h = harness(),
      e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    h.addTab(7, 'https://new.test');
    for (let i = 0; i < 100; i++) e.invalidate();
    h.mocks.tabs.query.mockClear();
    const state = (await e.execute({ type: 'read' })) as State;
    expect(state.bindings).toHaveLength(1);
    expect(h.mocks.tabs.query).toHaveBeenCalledTimes(1);
    state.nodes[0]!.title = 'Not the engine';
    expect(((await e.execute({ type: 'read' })) as State).nodes[0]!.title).toBe('Inbox');
    const clone = vi.spyOn(globalThis, 'structuredClone');
    clone.mockClear();
    expect(await e.tabContext(7)).toEqual({ workspace: 'Inbox', folder: '' });
    expect(clone).not.toHaveBeenCalled();
  });
  it('does not lose a new invalidation while a browser scan is already running', async () => {
    const h = harness(),
      e = new Engine(h.api, h.repo);
    let finish!: () => void;
    h.mocks.tabs.query.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve([]);
        }),
    );
    const first = e.execute({ type: 'read' });
    await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
    h.addTab(8, 'https://later.test');
    e.invalidate();
    finish();
    await first;
    expect(((await e.execute({ type: 'read' })) as State).bindings[0]?.tabId).toBe(8);
  });
  it('keeps browser tabs open on checkpoint failure and recovers with the original error preserved', async () => {
    const h = harness();
    h.addTab(1, 'https://important.test');
    const e = new Engine(h.api, h.repo),
      state = (await e.execute({ type: 'read' })) as State;
    const id = state.bindings[0]!.nodeId;
    const save = vi
      .spyOn(h.repo, 'save')
      .mockRejectedValueOnce(Error('Disk full'))
      .mockRejectedValueOnce(Error('Still unavailable'));
    await expect(e.execute({ type: 'saveClose', id })).rejects.toThrow('Disk full');
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    save.mockRestore();
    const recovered = (await e.execute({ type: 'read' })) as State;
    expect(recovered.error).toBe('Disk full');
    expect(recovered.nodes.find((n) => n.id === id)?.home?.url).toBe('https://important.test');
    await e.execute({ type: 'saveClose', id });
    expect(h.tabs.map((t) => t.url)).toEqual(['chrome://newtab/']); // keeps the window open
    expect(h.persisted().nodes.find((n) => n.id === id)?.home).toBeDefined();
  });
  it('reconciles changed browser IDs after worker/session restart despite cached reads', async () => {
    const h = harness();
    h.addTab(1, 'https://restore.test');
    const first = (await new Engine(h.api, h.repo).execute({ type: 'read' })) as State;
    delete h.session.sessionId;
    h.tabs[0]!.id = 55;
    const restored = (await new Engine(h.api, h.repo).execute({ type: 'read' })) as State;
    expect(restored.bindings[0]?.nodeId).toBe(first.bindings[0]?.nodeId);
    expect(restored.bindings[0]?.tabId).toBe(55);
  });
});

describe('large tree operations', () => {
  it.each([1000, 10000, 50000])(
    'handles a %i-level expanded chain iteratively with bounded search paths',
    (count) => {
      const s = initialState();
      let parent = 'inbox';
      for (let i = 0; i < count; i++) {
        const n = { ...makeNode('folder', `Folder ${i}`, parent), id: `deep-${i}` };
        s.nodes.push(n);
        parent = n.id;
      }
      const started = performance.now(),
        index = treeIndex(s, true);
      const sections = folderSections(s, 'inbox', {}, index);
      expect(sections.normal).toHaveLength(count);
      expect(sections.normal.at(-1)?.depth).toBe(count - 1);
      expect(index.paths.get(parent)!.length).toBeLessThanOrEqual(1024);
      expect(subtree(s, 'inbox')).toHaveLength(count + 1);
      console.log(
        `Deep tree ${count}: ${(performance.now() - started).toFixed(1)} ms (index + sections + traversal)`,
      );
    },
  );
  it.each([1000, 10000, 50000])(
    'indexes and searches %i sibling links and preserves ranking after edits',
    (count) => {
      const s = initialState();
      for (let i = 0; i < count; i++)
        s.nodes.push({
          ...makeNode('tab', `Document ${i}`, 'inbox', i),
          id: `wide-${i}`,
          url: `https://example.test/${i}`,
        });
      const started = performance.now(),
        items = searchItems(s);
      expect(rankSearch(`Document ${count - 1}`, items)[0]?.id).toBe(`wide-${count - 1}`);
      const warmed = performance.now();
      rankSearch('Document 123', items);
      console.log(
        `Wide tree ${count}: index + first search ${(warmed - started).toFixed(1)} ms; cached search ${(performance.now() - warmed).toFixed(1)} ms`,
      );
      items[1]!.title = 'Changed title';
      expect(rankSearch('Changed', items)[0]?.id).toBe(items[1]!.id);
    },
  );
});

describe('shared bookmark index', () => {
  function setup() {
    const events = Array.from({ length: 8 }, () => {
      const listeners = new Set<(...args: unknown[]) => void>();
      return {
        addListener: vi.fn((fn: (...args: unknown[]) => void) => listeners.add(fn)),
        removeListener: vi.fn((fn: (...args: unknown[]) => void) => listeners.delete(fn)),
        emit: (...args: unknown[]) => {
          for (const fn of listeners) fn(...args);
        },
      };
    });
    let enabled = true;
    const getTree = vi.fn(async () => [{ id: '1', title: 'Saved', url: 'https://saved.test' }]);
    const api = {
      permissions: {
        contains: vi.fn(async () => enabled),
        onAdded: events[0],
        onRemoved: events[1],
      },
      bookmarks: {
        getTree,
        onCreated: events[2],
        onRemoved: events[3],
        onChanged: events[4],
        onMoved: events[5],
        onChildrenReordered: events[6],
        onImportEnded: events[7],
      },
    };
    const store = new BookmarkStore(() => api as unknown as typeof chrome);
    return {
      store,
      api,
      events,
      getTree,
      revoke: () => {
        enabled = false;
        events[1]!.emit({ permissions: ['bookmarks'] });
      },
    };
  }
  it('shares one load/subscription and releases them after the last consumer', async () => {
    const f = setup(),
      a = f.store.subscribe(vi.fn()),
      b = f.store.subscribe(vi.fn());
    await vi.waitFor(() => expect(f.store.getSnapshot().items).toHaveLength(1));
    expect(f.getTree).toHaveBeenCalledTimes(1);
    expect(f.api.permissions.contains).toHaveBeenCalledTimes(1);
    expect(f.events[2]!.addListener).toHaveBeenCalledTimes(1);
    a();
    expect(f.events[2]!.removeListener).not.toHaveBeenCalled();
    b();
    expect(f.events[2]!.removeListener).toHaveBeenCalledTimes(1);
    expect(f.store.getSnapshot().items).toHaveLength(0);
  });
  it('clears revoked access immediately and ignores an outstanding stale load', async () => {
    const f = setup();
    let finish!: (rows: Awaited<ReturnType<typeof f.getTree>>) => void;
    f.getTree.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const stop = f.store.subscribe(vi.fn());
    await vi.waitFor(() => expect(finish).toBeTypeOf('function'));
    f.revoke();
    expect(f.store.getSnapshot().items).toHaveLength(0);
    finish([{ id: 'private', title: 'Must not return', url: 'https://private.test' }]);
    await Promise.resolve();
    await Promise.resolve();
    expect(f.store.getSnapshot()).toMatchObject({ enabled: false, items: [] });
    stop();
  });
});
