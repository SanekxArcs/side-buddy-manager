import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../core/engine';
import { getNode, type State } from '../core/model';
import { formatTree } from '../core/export-text';
import { harness } from './helpers';

afterEach(() => vi.restoreAllMocks());

/** Chrome reports when a tab was last in front; the harness tabs carry it explicitly. */
const accessed = (tab: chrome.tabs.Tab, at: number) =>
  Object.assign(tab, { lastAccessed: at } as Partial<chrome.tabs.Tab>);

describe('auto-sleep', () => {
  it('does nothing while off, then unloads idle tabs and spares the viewed, audible and never-sleep ones', async () => {
    const h = harness();
    const now = Date.now();
    const idle = accessed(h.addTab(1, 'https://idle.test'), now - 90 * 60000);
    const viewed = accessed(h.addTab(2, 'https://viewed.test'), now - 90 * 60000);
    viewed.active = true;
    const audible = accessed(h.addTab(3, 'https://audible.test'), now - 90 * 60000);
    audible.audible = true;
    const awake = accessed(h.addTab(4, 'https://awake.test'), now - 90 * 60000);
    const fresh = accessed(h.addTab(5, 'https://fresh.test'), now - 5 * 60000);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const awakeId = s.bindings.find((b) => b.tabId === awake.id)!.nodeId;
    await e.execute({ type: 'edit', id: awakeId, keepAwake: true });
    s = (await e.execute({ type: 'autoSleep' })) as State;
    expect(h.mocks.tabs.discard).not.toHaveBeenCalled();
    await e.execute({ type: 'preferences', sleepAfterMinutes: 60 });
    s = (await e.execute({ type: 'autoSleep' })) as State;
    expect(h.mocks.tabs.discard.mock.calls.map((c) => c[0])).toEqual([idle.id]);
    expect(s.bindings.find((b) => b.tabId === idle.id)!.discarded).toBe(true);
    for (const tab of [viewed, audible, awake, fresh]) expect(tab.discarded).toBe(false);
    expect(s.history).toHaveLength(1); // only the edit; timer commands leave no undo entry
  });
  it('sleeps every other tab of one window on the keyboard command', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test', 1).active = true;
    h.addTab(2, 'https://b.test', 1);
    h.addTab(3, 'https://c.test', 2);
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    await e.execute({ type: 'sleepWindow', windowId: 1 });
    expect(h.mocks.tabs.discard.mock.calls.map((c) => c[0])).toEqual([2]);
  });
});

describe('stale tabs', () => {
  it('saves and closes tabs untouched for the configured days, at most once an hour', async () => {
    const h = harness();
    const now = Date.now();
    const stale = accessed(h.addTab(1, 'https://stale.test/page'), now - 10 * 86400000);
    const kept = accessed(h.addTab(2, 'https://kept.test'), now - 10 * 86400000);
    const pinned = accessed(h.addTab(3, 'https://pinned.test', 1, -1, true), now - 10 * 86400000);
    const recent = accessed(h.addTab(4, 'https://recent.test'), now - 86400000);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const staleId = s.bindings.find((b) => b.tabId === stale.id)!.nodeId;
    const keptId = s.bindings.find((b) => b.tabId === kept.id)!.nodeId;
    await e.execute({ type: 'edit', id: keptId, keepOpen: true });
    s = (await e.execute({ type: 'autoSaveClose' })) as State;
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    await e.execute({ type: 'preferences', staleTabDays: 7 });
    s = (await e.execute({ type: 'autoSaveClose' })) as State;
    expect(h.mocks.tabs.remove.mock.calls.map((c) => c[0])).toEqual([stale.id]);
    expect(h.tabs.map((t) => t.id)).toEqual([kept.id, pinned.id, recent.id]);
    const saved = getNode(s, staleId);
    expect(saved.home?.url).toBe('https://stale.test/page');
    expect(s.bindings.some((b) => b.nodeId === staleId)).toBe(false);
    expect(s.lastAutoClose).toMatchObject({ count: 1 });
    expect(s.history?.at(-1)?.title).toBe('autoSaveClose');
    // The next sweep within the hour is a no-op even for another stale tab.
    accessed(h.addTab(5, 'https://later.test'), now - 10 * 86400000);
    s = (await e.execute({ type: 'autoSaveClose' })) as State;
    expect(h.mocks.tabs.remove).toHaveBeenCalledTimes(1);
  });
});

describe('automatic snapshots', () => {
  it('keeps a ring of eight whole-library copies, only when something changed', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    let s = (await e.execute({ type: 'autoSnapshot' })) as State;
    expect(s.snapshots?.filter((x) => x.automatic)).toHaveLength(1);
    s = (await e.execute({ type: 'autoSnapshot' })) as State;
    expect(s.snapshots?.filter((x) => x.automatic)).toHaveLength(1);
    for (let i = 0; i < 9; i++) {
      await e.execute({ type: 'create', kind: 'folder', title: `F${i}` });
      s = (await e.execute({ type: 'autoSnapshot' })) as State;
    }
    expect(s.snapshots?.filter((x) => x.automatic)).toHaveLength(8);
    expect(s.snapshots?.[0]?.automatic).toBe(true);
    // Manual snapshots keep their own cap and order.
    const folder = s.nodes.find((n) => n.title === 'F0')!;
    s = (await e.execute({ type: 'snapshot', id: folder.id })) as State;
    expect(s.snapshots?.[0]?.title).toBe('F0');
    expect(s.snapshots?.[0]?.automatic).toBeUndefined();
    expect(s.snapshots?.filter((x) => x.automatic)).toHaveLength(8);
    // The panel sees the automatic flag; restoring labels every workspace root.
    const panel = (await e.executeForPanel({ type: 'read' })) as {
      savedCopies: { automatic?: boolean }[];
    };
    expect(panel.savedCopies.filter((x) => x.automatic)).toHaveLength(8);
    const auto = s.snapshots!.find((x) => x.automatic)!;
    s = (await e.execute({ type: 'restoreSnapshot', id: auto.id })) as State;
    expect(s.nodes.some((n) => n.type === 'workspace' && n.title === 'Inbox · restored')).toBe(
      true,
    );
  });
});

describe('switch to an open copy', () => {
  it('focuses the tab that already shows a saved address instead of opening a second one', async () => {
    const h = harness();
    h.addTab(1, 'https://docs.test/page');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Docs',
      url: 'https://docs.test/page',
      parentId: 'inbox',
    })) as State;
    const saved = s.nodes.find((n) => n.title === 'Docs')!;
    s = (await e.execute({ type: 'open', id: saved.id })) as State;
    expect(h.mocks.tabs.create).not.toHaveBeenCalled();
    expect(h.mocks.tabs.update).toHaveBeenCalledWith(1, { active: true });
    expect(s.bindings.some((b) => b.nodeId === saved.id)).toBe(false);
    await e.execute({ type: 'preferences', switchToExisting: false });
    s = (await e.execute({ type: 'open', id: saved.id })) as State;
    expect(h.mocks.tabs.create).toHaveBeenCalledTimes(1);
    expect(s.bindings.some((b) => b.nodeId === saved.id)).toBe(true);
  });
});

describe('text export', () => {
  it('renders links, Markdown, text and HTML in display order', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'folder', title: 'Client <A>' })) as State;
    const folder = s.nodes.find((n) => n.title === 'Client <A>')!;
    await e.execute({ type: 'edit', id: folder.id, notes: 'Weekly call' });
    await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Brief',
      url: 'https://a.test/brief',
      parentId: folder.id,
    });
    s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'Sub',
      parentId: folder.id,
    })) as State;
    const sub = s.nodes.find((n) => n.title === 'Sub')!;
    s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Deep',
      url: 'https://a.test/deep',
      parentId: sub.id,
    })) as State;
    expect(formatTree(s, folder.id, 'links')).toBe('https://a.test/brief\nhttps://a.test/deep');
    expect(formatTree(s, folder.id, 'markdown')).toBe(
      '# Client <A>\n\nWeekly call\n\n- [Brief](https://a.test/brief)\n- **Sub**\n  - [Deep](https://a.test/deep)',
    );
    expect(formatTree(s, folder.id, 'text')).toBe(
      'Client <A>\n  Brief  https://a.test/brief\n  Sub\n    Deep  https://a.test/deep',
    );
    const html = formatTree(s, folder.id, 'html');
    expect(html).toContain('<h1>Client &lt;A&gt;</h1>');
    expect(html).toContain(
      '<ul>\n<li><a href="https://a.test/brief">Brief</a></li>\n<li><strong>Sub</strong></li>\n<ul>\n<li><a href="https://a.test/deep">Deep</a></li>\n</ul>\n</ul>',
    );
  });
  it('writes only web and file addresses as HTML links', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'folder', title: 'F' })) as State;
    const folder = s.nodes.find((n) => n.title === 'F')!;
    s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Web',
      url: 'https://a.test/',
      parentId: folder.id,
    })) as State;
    // Imported backups can carry any string as a URL.
    const web = getNode(s, s.nodes.find((n) => n.title === 'Web')!.id);
    s.nodes.push({
      ...web,
      id: 'js',
      title: 'Bad',
      url: 'javascript:alert(1)',
      home: undefined,
      position: 9,
    });
    const html = formatTree(s, folder.id, 'html');
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain('<li>Bad (javascript:alert(1))</li>');
    expect(html).toContain('<a href="https://a.test/">Web</a>');
  });
});

describe('bulk sleep', () => {
  it('unloads the open tabs among the selection and leaves no undo entry', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test').active = true;
    h.addTab(2, 'https://b.test');
    h.addTab(3, 'https://c.test');
    const e = new Engine(h.api, h.repo);
    const s = (await e.execute({ type: 'read' })) as State;
    const ids = s.bindings.filter((b) => b.tabId !== 3).map((b) => b.nodeId);
    const after = (await e.execute({ type: 'bulk', ids, action: 'sleep' })) as State;
    expect(h.mocks.tabs.discard.mock.calls.map((c) => c[0])).toEqual([2]);
    expect(after.bindings.find((b) => b.tabId === 2)!.discarded).toBe(true);
    expect(after.history).toHaveLength(0);
  });
});

describe('bring back separated tabs for one folder', () => {
  it('moves only the open tabs inside that folder back to the main window', async () => {
    const h = harness();
    // The main window is the one with most tabs.
    h.addTab(1, 'https://main.test', 1).active = true;
    h.addTab(4, 'https://main-b.test', 1);
    h.addTab(5, 'https://main-c.test', 1);
    h.addTab(2, 'https://away-a.test', 2);
    h.addTab(3, 'https://away-b.test', 2);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    s = (await e.execute({ type: 'create', kind: 'folder', title: 'F' })) as State;
    const folder = s.nodes.find((n) => n.title === 'F')!;
    const a = s.bindings.find((b) => b.tabId === 2)!.nodeId;
    await e.execute({ type: 'move', id: a, parentId: folder.id });
    s = (await e.execute({ type: 'returnSeparated', id: folder.id })) as State;
    expect(h.mocks.tabs.move.mock.calls.map((c) => c[0])).toEqual([2]);
    expect(s.bindings.find((b) => b.tabId === 2)!.windowId).toBe(1);
    expect(s.bindings.find((b) => b.tabId === 3)!.windowId).toBe(2);
  });
});
