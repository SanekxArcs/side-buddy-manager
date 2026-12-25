import { describe, expect, it } from 'vitest';
import { Engine } from '../core/engine';
import { parseFullBackup, portableLibrary, type FullBackup } from '../core/full-backup-format';
import { DEFAULT_TRACKER } from '../core/activity';
import { INBOX, type State } from '../core/model';
import { harness } from './helpers';

function setup() {
  const h = harness();
  const e = new Engine(h.api, h.repo);
  const run = async (c: unknown) => (await e.execute(c)) as State;
  const group = (id: number, title: string) =>
    h.groups.push({ id, windowId: 1, title, color: 'green', collapsed: false, shared: false });
  /** The tab closes in Chrome, not through the panel. */
  const close = async (id: number, withWindow = false) => {
    await h.api.tabs.remove(id);
    e.forgetTab(id, withWindow);
    return run({ type: 'reconcile' });
  };
  const has = (s: State, url: string) => s.nodes.some((n) => n.url === url);
  const idOf = (s: State, tabId: number) => s.bindings.find((b) => b.tabId === tabId)!.nodeId;
  return { h, e, run, group, close, has, idOf };
}

describe('tabs an agent closed itself', () => {
  it('leave the panel with their group, although the workspace saves links', async () => {
    const { h, run, group, close } = setup();
    h.addTab(9, 'https://mine.test');
    group(7, '⌛ Claude');
    h.addTab(1, 'https://a.test', 1, 7);
    h.addTab(2, 'https://b.test', 1, 7);
    await run({ type: 'read' });
    let s = await close(1);
    expect(s.nodes.filter((n) => n.type === 'tab').map((n) => n.url)).toEqual([
      'https://mine.test',
      'https://b.test',
    ]);
    s = await close(2);
    expect(s.nodes.some((n) => n.type === 'folder')).toBe(false);
    expect(s.trash!.map((x) => x.node.url)).toEqual(['https://b.test', 'https://a.test']);
  });

  it('stay when you saved or marked them, and go back to the folder they were taken from', async () => {
    const { h, run, group, close, has, idOf } = setup();
    h.addTab(9, 'https://mine.test');
    group(5, 'Research');
    h.addTab(1, 'https://a.test', 1, 5);
    h.addTab(2, 'https://b.test', 1, 5);
    group(7, '⌛ Claude');
    h.addTab(3, 'https://saved.test', 1, 7);
    h.addTab(4, 'https://noted.test', 1, 7);
    let s = await run({ type: 'read' });
    const research = s.nodes.find((n) => n.title === 'Research')!.id;
    await run({ type: 'savePlace', id: idOf(s, 3) });
    await run({ type: 'edit', id: idOf(s, 4), notes: 'Read this' });
    h.tabs.find((t) => t.id === 2)!.groupId = 7;
    s = await run({ type: 'reconcile' });
    expect(s.nodes.find((n) => n.url === 'https://b.test')!.borrowedFrom).toBeDefined();
    await close(3);
    await close(4);
    s = await close(2);
    expect(has(s, 'https://saved.test')).toBe(true);
    expect(has(s, 'https://noted.test')).toBe(true);
    expect(s.nodes.find((n) => n.url === 'https://b.test')!.parentId).toBe(research);
  });
});

describe('Tabs closed in Chrome setting', () => {
  it('keeps the link by default', async () => {
    const { h, run, close } = setup();
    h.addTab(9, 'https://mine.test');
    h.addTab(1, 'https://a.test');
    await run({ type: 'read' });
    const s = await close(1);
    expect(s.nodes.find((n) => n.url === 'https://a.test')!.home).toMatchObject({ auto: true });
  });

  it.each(['unsaved', 'all'] as const)(
    '%s removes a plain tab, also one kept earlier',
    async (mode) => {
      const { h, run, close, has } = setup();
      h.addTab(9, 'https://mine.test');
      h.addTab(1, 'https://a.test');
      h.addTab(2, 'https://saved.test');
      h.addTab(3, 'https://pin.test', 1, -1, true);
      let s = await run({ type: 'read' });
      const at = (url: string) => s.nodes.find((n) => n.url === url)!.id;
      await run({ type: 'savePlace', id: at('https://saved.test') });
      await close(1);
      s = await run({ type: 'preferences', closedInChrome: mode });
      // Reopened from the link Chrome's close left behind, then closed again.
      s = await run({ type: 'open', id: at('https://a.test') });
      const reopened = s.bindings.find((b) => b.nodeId === at('https://a.test'))!.tabId;
      await close(reopened);
      await close(2);
      s = await close(3);
      expect(has(s, 'https://a.test')).toBe(false);
      expect(has(s, 'https://saved.test')).toBe(mode === 'unsaved');
      expect(has(s, 'https://pin.test')).toBe(true);
      expect(s.trash![mode === 'all' ? 1 : 0]!.node.url).toBe('https://a.test');
    },
  );

  it('keeps tabs that close with their window or with Chrome', async () => {
    const { h, run, close, has } = setup();
    h.addTab(9, 'https://mine.test');
    h.addTab(8, 'https://other.test');
    h.addTab(1, 'https://window.test', 2);
    await run({ type: 'preferences', closedInChrome: 'all' });
    expect(has(await close(1), 'https://window.test')).toBe(true);
    // Chrome reports the window closing while other tabs of it are still listed.
    expect(has(await close(8, true), 'https://other.test')).toBe(true);

    h.session.sessionId = 'next browser session';
    h.tabs.splice(0);
    const s = (await new Engine(h.api, h.repo).execute({ type: 'read' })) as State;
    expect(has(s, 'https://mine.test')).toBe(true);
  });
});

describe('clearing the Agents list', () => {
  it('drops links left from closed tabs, keeps marked ones, and can be undone', async () => {
    const { h, run, group, close, has, idOf } = setup();
    h.addTab(9, 'https://mine.test');
    group(7, '✅ Claude');
    h.addTab(1, 'https://left.test', 1, 7);
    h.addTab(2, 'https://live.test', 1, 7);
    group(8, '✅ Kept');
    h.addTab(3, 'https://noted.test', 1, 8);
    let s = await run({ type: 'read' });
    // A saved link without a mark, as earlier versions left behind.
    await run({ type: 'savePlace', id: idOf(s, 1) });
    await run({ type: 'edit', id: idOf(s, 3), notes: 'Keep' });
    await close(1);
    s = await close(3);
    expect(has(s, 'https://left.test')).toBe(true);
    s = await run({ type: 'closeAgentGroups', id: INBOX });
    expect(s.nodes.filter((n) => n.type !== 'workspace').map((n) => n.url ?? n.title)).toEqual([
      'https://mine.test',
      'https://noted.test',
      '✅ Kept',
    ]);
    s = await run({ type: 'undo' });
    expect(has(s, 'https://left.test')).toBe(true);
  });

  it('removes the emptied group together with its last saved link', async () => {
    const { h, run, group, close, idOf } = setup();
    h.addTab(9, 'https://mine.test');
    group(7, '⌛ Claude');
    h.addTab(1, 'https://a.test', 1, 7);
    let s = await run({ type: 'read' });
    const id = idOf(s, 1);
    await run({ type: 'savePlace', id });
    await close(1);
    s = await run({ type: 'closeRemove', id });
    expect(s.nodes.some((n) => n.type === 'folder')).toBe(false);
  });
});

describe('undo and links left by tabs closed after the step', () => {
  const start = async () => {
    const x = setup();
    x.h.addTab(9, 'https://mine.test');
    const s = await x.run({ type: 'read' });
    let next = 20;
    /** A tab opened and closed in Chrome; its link stays in the tree. */
    const visit = async (url: string, groupId = -1) => {
      const id = next++;
      x.h.addTab(id, url, 1, groupId);
      await x.run({ type: 'reconcile' });
      return x.close(id);
    };
    const at = (s: State, url: string) => s.nodes.find((n) => n.url === url);
    const rename = (title: string) =>
      x.run({ type: 'edit', id: at(s, 'https://mine.test')!.id, title });
    const folder = () => x.run({ type: 'create', kind: 'folder', title: 'F', parentId: INBOX });
    const folders = (s: State) => s.nodes.filter((n) => n.title === 'F').length;
    return { ...x, visit, at, rename, folder, folders };
  };

  it('keeps the link in its place when an earlier rename is undone', async () => {
    const { run, visit, at, rename } = await start();
    await rename('Renamed');
    const link = at(await visit('https://a.test'), 'https://a.test')!;
    const s = await run({ type: 'undo' });
    expect(at(s, 'https://mine.test')!.customTitle).not.toBe('Renamed');
    expect(at(s, 'https://a.test')).toEqual(link);
    expect(s.trash).toHaveLength(0);
  });

  it('keeps links that appeared between steps through two undos and two redos', async () => {
    const { run, visit, has, rename, folder, folders } = await start();
    await rename('Renamed');
    await visit('https://a.test');
    await folder();
    await visit('https://b.test');
    let s = await run({ type: 'undo' });
    expect([has(s, 'https://a.test'), has(s, 'https://b.test'), folders(s)]).toEqual([
      true,
      true,
      0,
    ]);
    s = await run({ type: 'undo' });
    expect([has(s, 'https://a.test'), has(s, 'https://b.test')]).toEqual([true, true]);
    await visit('https://c.test');
    await run({ type: 'redo' });
    s = await run({ type: 'redo' });
    for (const url of ['https://a.test', 'https://b.test', 'https://c.test'])
      expect(s.nodes.filter((n) => n.url === url)).toHaveLength(1);
    expect(folders(s)).toBe(1);
    expect(folders(await run({ type: 'undo' }))).toBe(0);
  });

  it('keeps the later Chrome group a link belongs to', async () => {
    const { run, group, visit, at, rename } = await start();
    await rename('Renamed');
    group(7, 'Research');
    let s = await visit('https://a.test', 7);
    const parent = at(s, 'https://a.test')!.parentId;
    expect(parent).not.toBe(INBOX);
    s = await run({ type: 'undo' });
    expect(at(s, 'https://a.test')!.parentId).toBe(parent);
    expect(s.nodes.find((n) => n.id === parent)!.title).toBe('Research');
  });

  it('moves a later link to the Inbox when the undone step created its folder', async () => {
    const { h, visit, at, folder, folders } = await start();
    let s = await folder();
    const id = s.nodes.find((n) => n.title === 'F')!.id;
    await visit('https://a.test');
    // The link got into the folder without a step of its own.
    const saved = h.persisted();
    saved.nodes.find((n) => n.url === 'https://a.test')!.parentId = id;
    await h.repo.save(saved);
    s = (await new Engine(h.api, h.repo).execute({ type: 'undo' })) as State;
    expect(folders(s)).toBe(0);
    expect(at(s, 'https://a.test')!.parentId).toBe(INBOX);
  });

  it('still takes away what an undone import added', async () => {
    const { run, visit, has, folder } = await start();
    await folder();
    const text = (await run({ type: 'export' })) as unknown as string;
    const count = (await run({ type: 'read' })).nodes.length;
    expect((await run({ type: 'import', text })).nodes.length).toBeGreaterThan(count);
    await visit('https://a.test');
    const s = await run({ type: 'undo' });
    expect(has(s, 'https://a.test')).toBe(true);
    expect(s.nodes).toHaveLength(count + 1);
  });

  it('keeps a link that redo brought back from Recently removed when undone again', async () => {
    const { h, run, close, at, rename } = await start();
    await run({ type: 'preferences', closedInChrome: 'all' });
    h.addTab(5, 'https://z.test');
    await run({ type: 'reconcile' });
    await rename('Renamed');
    await run({ type: 'undo' });
    let s = await close(5);
    expect(at(s, 'https://z.test')).toBeUndefined();
    expect(s.trash!.map((x) => x.node.url)).toEqual(['https://z.test']);
    for (const type of ['redo', 'undo', 'redo', 'undo']) {
      s = await run({ type });
      expect(s.nodes.filter((n) => n.url === 'https://z.test')).toHaveLength(1);
      expect(s.trash).toHaveLength(0);
    }
    expect(at(s, 'https://mine.test')!.customTitle).not.toBe('Renamed');
  });

  it('keeps the page visited in a new tab when opening that tab is undone', async () => {
    const { h, run, close, at, idOf } = await start();
    await run({ type: 'newTab', parentId: INBOX });
    const tab = h.tabs.find((t) => t.id !== 9)!;
    tab.url = 'https://nav.test';
    let s = await run({ type: 'reconcile' });
    const id = idOf(s, tab.id!);
    s = await close(tab.id!);
    expect(at(s, 'https://nav.test')!.home).toMatchObject({ auto: true });
    for (const type of ['undo', 'redo', 'undo']) {
      s = await run({ type });
      expect(s.nodes.filter((n) => n.id === id).map((n) => n.url)).toEqual(['https://nav.test']);
      expect(s.trash).toHaveLength(0);
    }
  });

  it('takes imported copies away without filling Recently removed', async () => {
    const { run, visit, at } = await start();
    await visit('https://a.test');
    const file = JSON.parse((await run({ type: 'export' })) as unknown as string);
    const link = file.nodes.find((n: { url?: string }) => n.url === 'https://a.test');
    link.url = link.home.url = 'https://imported.test';
    link.home.at = 1;
    const count = (await run({ type: 'read' })).nodes.length;
    let s = await run({ type: 'import', text: JSON.stringify(file) });
    expect(at(s, 'https://imported.test')!.home!.auto).toBe(true);
    s = await run({ type: 'undo' });
    expect(s.nodes).toHaveLength(count);
    expect(s.trash).toHaveLength(0);
    s = await run({ type: 'redo' });
    expect(at(s, 'https://imported.test')).toBeDefined();
    s = await run({ type: 'undo' });
    expect(s.nodes).toHaveLength(count);
    expect(s.trash).toHaveLength(0);
  });

  it('takes a closed duplicate away without filling Recently removed', async () => {
    const { h, run, close, at } = await start();
    const before = await run({ type: 'read' });
    await run({ type: 'duplicate', id: at(before, 'https://mine.test')!.id });
    let s = await close(h.tabs.find((t) => t.id !== 9)!.id!);
    expect(s.nodes.filter((n) => n.url === 'https://mine.test')).toHaveLength(2);
    s = await run({ type: 'undo' });
    expect(s.nodes.map((n) => n.id)).toEqual(before.nodes.map((n) => n.id));
    expect(s.trash).toHaveLength(0);
  });

  it('takes a duplicate away again after redo brought it back from Recently removed', async () => {
    const { h, run, close, at } = await start();
    await run({ type: 'preferences', closedInChrome: 'all' });
    const before = await run({ type: 'read' });
    await run({ type: 'duplicate', id: at(before, 'https://mine.test')!.id });
    await run({ type: 'undo' });
    let s = await close(h.tabs.find((t) => t.id !== 9)!.id!);
    expect(s.trash).toHaveLength(1);
    await run({ type: 'redo' });
    s = await run({ type: 'undo' });
    expect(s.nodes.map((n) => n.id)).toEqual(before.nodes.map((n) => n.id));
  });

  it('does not leave a duplicate beside its original when both were closed in turn', async () => {
    const { h, run, close, at } = await start();
    await run({ type: 'preferences', closedInChrome: 'all' });
    h.addTab(5, 'https://o.test');
    let s = await run({ type: 'reconcile' });
    await run({ type: 'duplicate', id: at(s, 'https://o.test')!.id });
    const copy = h.tabs.find((t) => t.id !== 9 && t.id !== 5)!.id!;
    await close(5);
    await run({ type: 'undo' });
    await close(copy);
    await run({ type: 'redo' });
    s = await run({ type: 'undo' });
    expect(s.nodes.filter((n) => n.url === 'https://o.test')).toHaveLength(1);
  });

  it('keeps one of two equal links that redo brought back from Recently removed', async () => {
    const { h, run, close, rename } = await start();
    await run({ type: 'preferences', closedInChrome: 'all' });
    h.addTab(5, 'https://z.test');
    h.addTab(6, 'https://z.test');
    await run({ type: 'reconcile' });
    await rename('Renamed');
    await run({ type: 'undo' });
    await close(5);
    await close(6);
    await run({ type: 'redo' });
    const s = await run({ type: 'undo' });
    expect(s.nodes.filter((n) => n.url === 'https://z.test')).toHaveLength(1);
  });

  it('sends the link to Recently removed for entries written by earlier versions', async () => {
    const { h, visit, has, rename } = await start();
    await rename('Renamed');
    await visit('https://a.test');
    const saved = h.persisted();
    for (const entry of saved.history!) delete entry.dropIds;
    await h.repo.save(saved);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'undo' })) as State;
    expect(has(s, 'https://a.test')).toBe(false);
    expect(s.trash!.map((x) => x.node.url)).toEqual(['https://a.test']);
    s = (await e.execute({ type: 'redo' })) as State;
    expect(has(s, 'https://a.test')).toBe(true);
    expect(s.trash).toHaveLength(0);
  });

  it('fits in a full backup, for undo and for redo', async () => {
    const { run, visit, rename, folder } = await start();
    await rename('Renamed');
    await folder();
    await visit('https://a.test');
    await run({ type: 'undo' });
    let s = await run({ type: 'redo' });
    expect(s.history!.at(-1)!.dropIds).toHaveLength(1);
    s = await run({ type: 'undo' });
    const library = portableLibrary(s);
    const file: FullBackup = {
      kind: 'nested-tabs-full-backup',
      formatVersion: 3,
      appVersion: '1.8.7',
      createdAt: 1,
      includesApiKey: false,
      preferences: {
        theme: 'beige',
        language: 'en',
        workspace: null,
        trackerDay: null,
        archiveExpanded: {},
      },
      settings: { ai: null, models: null },
      access: { bookmarks: false, gemini: false },
      library,
      activity: {
        settings: DEFAULT_TRACKER,
        rules: [],
        intervals: [],
        hops: [],
        ambient: [],
        summaries: [],
      },
    };
    const read = parseFullBackup(JSON.stringify(file)).library;
    expect(read.history).toEqual(library.history);
    expect(read.redo).toEqual(library.redo);
    expect(read.history[0]!.dropIds).toEqual([]);
  });
});
