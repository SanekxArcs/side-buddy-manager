import { describe, expect, it } from 'vitest';
import { duplicatePreview, validateDuplicateCleanup } from '../core/duplicates';
import { Engine } from '../core/engine';
import { INBOX, initialState, makeNode, type State, uid } from '../core/model';
import { harness } from './helpers';

function add(s: State, id: string, url: string, live = false, parentId = INBOX) {
  const n = { ...makeNode('tab', id, parentId), id, url };
  s.nodes.push(n);
  if (live)
    s.bindings.push({
      nodeId: id,
      tabId: s.bindings.length + 1,
      windowId: 1,
      groupId: -1,
      index: s.bindings.length,
      pinned: false,
    });
  return n;
}
const command = (s: State, ids: string[], workspaceId?: string) => ({
  type: 'deduplicate',
  ids,
  workspaceId,
  expected: duplicatePreview(s, workspaceId).fingerprint,
  requestId: uid(),
});
async function liveFixture(count = 3) {
  const h = harness();
  for (let i = 0; i < count; i++) h.addTab(i + 1, 'https://copies.test/page?account=one#section');
  const e = new Engine(h.api, h.repo),
    s = (await e.execute({ type: 'read' })) as State;
  return { h, e, s, group: duplicatePreview(s).groups[0]! };
}

describe('conservative duplicate discovery', () => {
  it('keeps review fingerprints stable across extension-message object key reordering', () => {
    const s = initialState(),
      n = add(s, 'a', 'https://same.test', true);
    add(s, 'b', n.url, true);
    n.home = { url: n.url, title: 'Saved home', pinned: false, at: 123 };
    const before = duplicatePreview(s).fingerprint;
    const reorder = <T extends object>(value: T) =>
      Object.fromEntries(Object.entries(value).reverse()) as T;
    s.nodes = s.nodes.map((n) => reorder({ ...n, ...(n.home ? { home: reorder(n.home) } : {}) }));
    s.bindings = s.bindings.map(reorder);
    expect(duplicatePreview(s).fingerprint).toBe(before);
  });
  it('ignores volatile page titles but invalidates changes to user labels', () => {
    const s = initialState(),
      n = add(s, 'a', 'https://same.test', true);
    add(s, 'b', n.url, true);
    const before = duplicatePreview(s).fingerprint;
    n.title = 'A changing unread counter';
    n.pageTitle = n.title;
    expect(duplicatePreview(s).fingerprint).toBe(before);
    n.customTitle = 'A user label';
    expect(duplicatePreview(s).fingerprint).not.toBe(before);
  });
  it('ignores native tab order and discard state but not protection flags in fingerprints', () => {
    const s = initialState(),
      n = add(s, 'a', 'https://same.test', true);
    add(s, 'b', n.url, true);
    const before = duplicatePreview(s).fingerprint;
    s.bindings[0]!.index = 7;
    s.bindings[1]!.discarded = true;
    expect(duplicatePreview(s).fingerprint).toBe(before);
    s.bindings[1]!.pinned = true;
    expect(duplicatePreview(s).fingerprint).not.toBe(before);
  });
  it('matches exact addresses, preserves query/fragment/case and joins open and saved copies', () => {
    const s = initialState(),
      address = 'https://copies.test/page?a=1#one';
    add(s, 'saved-a', address);
    add(s, 'open-a', address, true);
    add(s, 'saved-b', address);
    add(s, 'open-b', address, true);
    for (const [i, url] of [
      address.replace('a=1', 'a=2'),
      address.replace('#one', '#two'),
      address.replace('https:', 'http:'),
      address.replace('page', 'Page'),
      'chrome://newtab/',
      'file:///a',
    ].entries())
      add(s, `other-${i}`, url, true);
    const [group] = duplicatePreview(s).groups;
    expect(duplicatePreview(s).groups).toHaveLength(1);
    // Open copies are listed first and the first one stays by default.
    expect(group!.members.map((m) => m.node.id)).toEqual([
      'open-a',
      'open-b',
      'saved-a',
      'saved-b',
    ]);
    expect(group!.suggested).toEqual(['open-b', 'saved-a', 'saved-b']);
    for (const id of ['open-a', 'open-b', 'saved-b'])
      s.nodes.find((n) => n.id === id)!.pending = true;
    expect(duplicatePreview(s).groups).toHaveLength(0);
  });
  it('never offers a copy with nested items for removal', () => {
    const s = initialState();
    add(s, 'a', 'https://same.test');
    const parent = add(s, 'b', 'https://same.test');
    s.nodes.push({ ...makeNode('tab', 'Child', parent.id), url: 'https://child.test' });
    const group = duplicatePreview(s).groups[0]!;
    expect(group.members.find((m) => m.node.id === 'b')?.protected).toBe('nested');
    expect(group.keeperId).toBe('b');
    expect(group.suggested).toEqual(['a']);
  });
  it('respects workspace scope, including archived descendants and saved home addresses', () => {
    const s = initialState(),
      project = makeNode('workspace', 'Project', null),
      folder = makeNode('folder', 'Archive', project.id);
    folder.archived = true;
    s.nodes.push(project, folder);
    add(s, 'a', 'https://same.test', false, folder.id);
    const b = add(s, 'b', 'https://away.test', false, project.id);
    b.home = { url: 'https://same.test', title: 'Home', pinned: false, at: 1 };
    add(s, 'c', 'https://same.test');
    const scoped = duplicatePreview(s, project.id).groups[0]!;
    expect(scoped.members).toHaveLength(2);
    expect(scoped.members.find((m) => m.node.id === 'a')?.archived).toBe(true);
    expect(duplicatePreview(s, INBOX).groups).toHaveLength(0);
    expect(duplicatePreview(s).groups[0]!.members).toHaveLength(3);
    expect(() => duplicatePreview(s, 'missing')).toThrow(/workspace/);
  });
  it('protects important native tabs and excludes saved metadata from safe suggestions', () => {
    const s = initialState(),
      url = 'https://same.test';
    const labels = [
      'active',
      'pinned',
      'audible',
      'away',
      'essential',
      'notes',
      'custom',
      'icon',
      'favorite',
      'home',
      'plain-a',
      'plain-b',
    ];
    for (const label of labels) add(s, label, url, true);
    const n = (id: string) => s.nodes.find((n) => n.id === id)!;
    s.bindings[0]!.active = true;
    s.bindings[1]!.pinned = true;
    s.bindings[2]!.audible = true;
    n('away').home = { url: 'https://original.test', title: 'Original', pinned: false, at: 1 };
    n('essential').essential = true;
    n('notes').notes = 'Keep these notes';
    n('custom').customTitle = 'Custom';
    n('icon').icon = '⭐';
    n('favorite').favorite = true;
    n('home').home = { url, title: 'Home', pinned: false, at: 1 };
    const group = duplicatePreview(s).groups[0]!;
    expect(
      group.members
        .filter((m) => m.protected)
        .map((m) => m.node.id)
        .sort(),
    ).toEqual(labels.slice(0, 5).sort());
    // A saved address alone is not user data; the one pinned copy is the best copy.
    expect(group.keeperId).toBe('pinned');
    expect(group.suggested.sort()).toEqual(['home', 'plain-a', 'plain-b']);
  });
  it('requires distinct reviewed IDs, an unselected survivor and unprotected copies', () => {
    const s = initialState();
    add(s, 'a', 'https://same.test', true);
    add(s, 'b', 'https://same.test', true);
    s.bindings[0]!.active = true;
    const p = duplicatePreview(s);
    for (const ids of [[], ['b', 'b'], Array.from({ length: 101 }, (_, i) => String(i))])
      expect(() => validateDuplicateCleanup(s, ids, p.fingerprint)).toThrow(/1 and 100/);
    expect(() => validateDuplicateCleanup(s, ['a', 'b'], p.fingerprint)).toThrow(/at least one/);
    expect(() => validateDuplicateCleanup(s, ['a'], p.fingerprint)).toThrow(/Protected/);
    expect(() => validateDuplicateCleanup(s, ['foreign'], p.fingerprint)).toThrow(/listed/);
    expect(() => validateDuplicateCleanup(s, ['b'], p.fingerprint, INBOX)).toThrow(/changed/);
  });
  it('handles a 50k-entry library using indexed grouping without changing its data', () => {
    const s = initialState();
    for (let i = 0; i < 50000; i++) add(s, `copy-${i}`, `https://library.test/${i >> 1}`);
    const before = s.nodes.map((n) => n.parentId);
    const p = duplicatePreview(s);
    expect(p.groups).toHaveLength(25000);
    expect(s.nodes.map((n) => n.parentId)).toEqual(before);
  });
  it('keeps the copy in the best place: a folder, then a workspace, then Inbox', () => {
    const s = initialState(),
      url = 'https://place.test/',
      project = makeNode('workspace', 'Project', null),
      folder = makeNode('folder', 'Docs', project.id);
    s.nodes.push(project, folder);
    add(s, 'loose', url, true);
    add(s, 'project', url, false, project.id);
    add(s, 'folder', url, false, folder.id);
    let group = duplicatePreview(s).groups[0]!;
    expect(group.members.map((m) => m.node.id)).toEqual(['folder', 'project', 'loose']);
    expect(group.suggested).toEqual(['project', 'loose']);
    s.nodes = s.nodes.filter((n) => n.id !== 'folder');
    group = duplicatePreview(s).groups[0]!;
    expect(group.keeperId).toBe('project');
  });
  it('lets one of two pinned copies go, and keeps a pin over a copy in a folder', () => {
    const s = initialState(),
      url = 'https://pins.test/',
      folder = makeNode('folder', 'Docs', INBOX);
    s.nodes.push(folder);
    add(s, 'pin-a', url, true);
    add(s, 'pin-b', url, true);
    add(s, 'folder', url, false, folder.id);
    s.bindings[0]!.pinned = true;
    s.bindings[1]!.pinned = true;
    const group = duplicatePreview(s).groups[0]!;
    expect(group.keeperId).toBe('pin-a');
    expect(group.members.find((m) => m.node.id === 'pin-a')!.protected).toBe('pinned');
    const extra = group.members.find((m) => m.node.id === 'pin-b')!;
    expect(extra.protected).toBeUndefined();
    expect(extra.extraPin).toBe(true);
    expect(group.suggested).toEqual(['pin-b', 'folder']);
  });
});

describe('reviewed duplicate cleanup', () => {
  it('closes selected open copies into Recently removed and keeps the rest', async () => {
    const { h, e, s, group } = await liveFixture();
    const ids = group.suggested;
    const result = (await e.execute(command(s, ids))) as State;
    expect(h.tabs).toHaveLength(1);
    expect(result.bindings.map((b) => b.nodeId)).toEqual([group.keeperId]);
    expect(result.nodes.some((n) => ids.includes(n.id))).toBe(false);
    expect(result.trash!.map((t) => t.node.id).sort()).toEqual([...ids].sort());
    expect(result.lastDuplicateReport).toMatchObject({ closed: 2, failed: 0, skipped: 0 });
  });
  it('closes an extra pinned copy while the other pin stays', async () => {
    const h = harness(),
      url = 'https://pins.test/';
    h.addTab(1, url, 1, -1, true);
    h.addTab(2, url, 1, -1, true);
    const e = new Engine(h.api, h.repo),
      s = (await e.execute({ type: 'read' })) as State;
    const group = duplicatePreview(s).groups[0]!;
    expect(group.suggested).toHaveLength(1);
    const result = (await e.execute(command(s, group.suggested))) as State;
    expect(h.tabs).toHaveLength(1);
    expect(h.tabs[0]!.pinned).toBe(true);
    expect(result.lastDuplicateReport).toMatchObject({ closed: 1, skipped: 0 });
  });
  it('cleans up open and saved copies together, keeping a saved link', async () => {
    const seed = initialState(),
      url = 'https://mixed.test/';
    add(seed, 'saved', url);
    add(seed, 'saved-extra', url);
    // Same browser session: the open tab gets its own entry instead of taking a saved one.
    seed.session = 'session-1';
    const h = harness(seed);
    h.session.sessionId = 'session-1';
    h.addTab(1, url);
    h.addTab(2, 'https://other.test/').active = true;
    const e = new Engine(h.api, h.repo),
      s = (await e.execute({ type: 'read' })) as State;
    const open = s.bindings.find((b) => b.tabId === 1)!.nodeId;
    const group = duplicatePreview(s).groups[0]!;
    expect(group.members).toHaveLength(3);
    const result = (await e.execute(command(s, [open, 'saved-extra']))) as State;
    expect(h.tabs.map((t) => t.id)).toEqual([2]);
    expect(result.nodes.filter((n) => n.url === url).map((n) => n.id)).toEqual(['saved']);
    expect(result.lastDuplicateReport).toMatchObject({ closed: 1, removed: 1, skipped: 0 });
  });
  it('rejects stale navigation, active status or survivor changes before touching Chrome', async () => {
    for (const change of ['url', 'active', 'keeper']) {
      const { h, e, s, group } = await liveFixture();
      const selected = group.suggested[0]!,
        tab = h.tabs.find((t) => t.id === s.bindings.find((b) => b.nodeId === selected)!.tabId)!;
      if (change === 'url') tab.url = 'https://changed.test';
      if (change === 'active') tab.active = true;
      if (change === 'keeper')
        h.tabs.splice(
          h.tabs.findIndex(
            (t) => t.id === s.bindings.find((b) => b.nodeId === group.keeperId)!.tabId,
          ),
          1,
        );
      e.invalidate();
      await expect(e.execute(command(s, [selected]))).rejects.toThrow(/changed/);
      expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    }
  });
  it('rechecks candidates and survivors after the checkpoint and skips a changed tab', async () => {
    const { h, e, s, group } = await liveFixture();
    const selected = group.suggested[0]!;
    h.mocks.tabs.get.mockImplementationOnce(async (id) => {
      const tab = h.tabs.find((t) => t.id === id)!;
      tab.url = 'https://changed-after-checkpoint.test';
      return structuredClone(tab);
    });
    const result = (await e.execute(command(s, [selected]))) as State;
    expect(result.lastDuplicateReport).toMatchObject({ skipped: 1, closed: 0 });
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    expect(
      ((await e.execute({ type: 'read' })) as State).nodes.find((n) => n.id === selected)?.url,
    ).toBe('https://changed-after-checkpoint.test');
  });
  it('skips cleanup if the only kept tab disappears during native checks', async () => {
    const { h, e, s, group } = await liveFixture(2);
    const keeper = s.bindings.find((b) => b.nodeId === group.keeperId)!.tabId;
    h.mocks.tabs.get.mockImplementation(async (id) => {
      if (id === keeper) {
        h.tabs.splice(
          h.tabs.findIndex((t) => t.id === id),
          1,
        );
        throw Error('Gone');
      }
      return structuredClone(h.tabs.find((t) => t.id === id)!);
    });
    const result = (await e.execute(command(s, group.suggested))) as State;
    expect(result.lastDuplicateReport).toMatchObject({ skipped: 1, closed: 0 });
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
  });
  it('protects a tab activated while its survivor is being checked', async () => {
    const { h, e, s, group } = await liveFixture(2);
    const keeper = s.bindings.find((b) => b.nodeId === group.keeperId)!.tabId;
    const selected = s.bindings.find((b) => b.nodeId === group.suggested[0])!.tabId;
    h.mocks.tabs.get.mockImplementation(async (id) => {
      if (id === keeper) h.tabs.find((t) => t.id === selected)!.active = true;
      return structuredClone(h.tabs.find((t) => t.id === id)!);
    });
    const result = (await e.execute(command(s, group.suggested))) as State;
    expect(result.lastDuplicateReport).toMatchObject({ skipped: 1, closed: 0 });
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
  });
  it('reports partial native failure and keeps the unfinished copy without automatic retry', async () => {
    const { h, e, s, group } = await liveFixture();
    const original = h.mocks.tabs.remove.getMockImplementation()!;
    h.mocks.tabs.remove
      .mockImplementationOnce(original)
      .mockRejectedValueOnce(Error('Chrome failed'));
    const result = (await e.execute(command(s, group.suggested))) as State;
    expect(result.lastDuplicateReport).toMatchObject({ closed: 1, failed: 1 });
    expect(h.mocks.tabs.remove).toHaveBeenCalledTimes(2);
    expect(result.nodes.some((n) => n.id === group.suggested[0])).toBe(false);
    expect(result.nodes.some((n) => n.id === group.suggested[1])).toBe(true);
  });
  it('removes saved copies atomically to trash and restores all metadata and the original home', async () => {
    const seed = initialState(),
      url = 'https://saved.test/home';
    add(seed, 'keeper', url);
    const extra = add(seed, 'extra', 'https://saved.test/away');
    Object.assign(extra, {
      notes: 'Important notes',
      customTitle: 'My copy',
      favorite: true,
      icon: '⭐',
      home: { url, title: 'Original home', pinned: false, at: 123 },
    });
    const h = harness(seed),
      e = new Engine(h.api, h.repo),
      s = (await e.execute({ type: 'read' })) as State;
    const removed = (await e.execute(command(s, ['extra'], INBOX))) as State;
    expect(removed.nodes.some((n) => n.id === 'extra')).toBe(false);
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    expect(removed.trash![0]!.node).toMatchObject(extra);
    const restored = (await e.execute({
      type: 'restoreTrash',
      id: removed.trash![0]!.id,
    })) as State;
    expect(restored.nodes.find((n) => n.id === 'extra')).toMatchObject(extra);
    expect(restored.nodes.find((n) => n.id === 'extra')!.home!.at).toBe(123);
  });
});
