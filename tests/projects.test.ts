import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { INBOX, type State, initialState, makeNode } from '../core/model';
import { matchesRule, normalizePattern } from '../core/rules';
import { exportBackup, importBackup } from '../core/backup';
import { harness } from './helpers';

describe('durable project places', () => {
  it.each(['extension', 'chrome'] as const)(
    'preserves pinned homes after external closure from %s pinning',
    async (origin) => {
      const h = harness();
      h.addTab(1, 'https://pin.test/home');
      let e = new Engine(h.api, h.repo);
      let s = (await e.execute({ type: 'read' })) as State;
      const id = s.bindings[0]!.nodeId;
      await e.execute({ type: 'edit', id: INBOX, closePolicy: 'remove' });
      if (origin === 'extension') await e.execute({ type: 'pin', id, pinned: true });
      else {
        h.tabs[0]!.pinned = true;
        await e.execute({ type: 'reconcile' });
      }
      h.tabs[0]!.url = 'https://pin.test/away';
      await e.execute({ type: 'reconcile' });
      h.tabs.splice(0);
      s = (await e.execute({ type: 'reconcile' })) as State;
      expect(s.nodes.find((n) => n.id === id)?.home).toMatchObject({
        url: 'https://pin.test/home',
        pinned: true,
      });
      expect(s.nodes.find((n) => n.id === id)?.pending).toBe(false);
      e = new Engine(h.api, h.repo);
      s = (await e.execute({ type: 'read' })) as State;
      expect(s.nodes.find((n) => n.id === id)?.home?.pinned).toBe(true);
      await e.execute({ type: 'pin', id, pinned: false });
      s = (await e.execute({ type: 'read' })) as State;
      expect(s.nodes.find((n) => n.id === id)?.home?.pinned).toBe(false);
      expect(h.tabs).toHaveLength(0);
    },
  );
  it('does not overwrite an existing home when saving and closing an entire project', async () => {
    const h = harness();
    h.addTab(1, 'https://example.com/home');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const id = s.bindings[0]!.nodeId;
    await e.execute({ type: 'savePlace', id });
    h.tabs[0]!.url = 'https://example.com/away';
    s = (await e.execute({ type: 'saveCloseTree', id: INBOX })) as State;
    expect(s.nodes.find((n) => n.id === id)?.home?.url).toBe('https://example.com/home');
    await e.execute({ type: 'openTree', id: INBOX });
    expect(h.tabs.map((t) => t.url)).toContain('https://example.com/home');
  });
  it('duplicates the current live page without its custom name, saved home or automatic rules', async () => {
    const h = harness();
    h.addTab(1, 'https://example.com/home', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const id = s.bindings[0]!.nodeId;
    await e.execute({ type: 'edit', id, title: 'Pinned dashboard' });
    await e.execute({ type: 'savePlace', id });
    h.tabs[0]!.url = 'https://example.com/current';
    h.tabs[0]!.title = 'Current page';
    s = (await e.execute({ type: 'duplicate', id })) as State;
    const copy = s.nodes.find((n) => n.type === 'tab' && n.id !== id)!;
    expect(copy.url).toBe('https://example.com/current');
    expect(copy.home).toBeUndefined();
    expect(copy.customTitle).toBeUndefined();
    expect(copy.autoRouteDisabled).toBe(true);
    expect(s.bindings.find((b) => b.nodeId === copy.id)?.pinned).toBe(false);
  });
  it('keeps a custom name and original URL through navigation, external close and worker restart', async () => {
    const h = harness();
    h.addTab(1, 'https://example.com/home');
    let e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const id = s.bindings[0]!.nodeId;
    await e.execute({ type: 'edit', id, title: 'Client dashboard' });
    await e.execute({ type: 'savePlace', id });
    h.tabs[0]!.url = 'https://example.com/elsewhere';
    h.tabs[0]!.title = 'Different page';
    e.invalidate(); // native onUpdated event
    s = (await e.execute({ type: 'read' })) as State;
    expect(s.nodes.find((n) => n.id === id)).toMatchObject({
      title: 'Client dashboard',
      home: { url: 'https://example.com/home' },
      url: 'https://example.com/elsewhere',
    });
    await e.execute({ type: 'returnHome', id });
    expect(h.tabs[0]!.url).toBe('https://example.com/home');
    h.tabs.splice(0);
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.find((n) => n.id === id)?.pending).toBe(false);
    e = new Engine(h.api, h.repo);
    await e.execute({ type: 'open', id });
    expect(h.tabs[0]!.url).toBe('https://example.com/home');
  });
  it('closes and removes a saved home with one X, preserving its address in trash', async () => {
    const h = harness();
    h.addTab(1, 'https://example.com');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const id = s.bindings[0]!.nodeId;
    await e.execute({ type: 'savePlace', id });
    s = (await e.execute({ type: 'closeRemove', id })) as State;
    expect(h.tabs.map((t) => t.url)).toEqual(['chrome://newtab/']); // keeps the window open
    expect(s.nodes.some((n) => n.id === id)).toBe(false);
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.some((n) => n.id === id)).toBe(false);
    s = (await e.execute({ type: 'restoreTrash', id: s.trash![0]!.id })) as State;
    expect(s.nodes.find((n) => n.id === id)?.home).toBeDefined();
  });
  it('save and close still retains an already saved home', async () => {
    const h = harness();
    h.addTab(1, 'https://example.com');
    const e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    const id = before.bindings[0]!.nodeId;
    await e.execute({ type: 'savePlace', id });
    const after = (await e.execute({ type: 'saveClose', id })) as State;
    expect(after.bindings.some((b) => b.nodeId === id)).toBe(false);
    expect(after.nodes.find((n) => n.id === id)?.home?.url).toBe('https://example.com');
  });
  it('validates bulk moves before applying any and handles selected ancestors once', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'create', kind: 'folder', title: 'A' });
    let s = (await e.execute({ type: 'create', kind: 'folder', title: 'B' })) as State;
    const a = s.nodes.find((n) => n.title === 'A')!,
      b = s.nodes.find((n) => n.title === 'B')!;
    await e.execute({ type: 'create', kind: 'folder', title: 'Child', parentId: a.id });
    s = (await e.execute({ type: 'read' })) as State;
    const child = s.nodes.find((n) => n.title === 'Child')!;
    await expect(
      e.execute({ type: 'bulk', ids: [b.id, a.id], action: 'move', parentId: child.id }),
    ).rejects.toThrow();
    s = (await e.execute({ type: 'read' })) as State;
    expect(s.nodes.find((n) => n.id === b.id)?.parentId).toBe(INBOX);
    s = (await e.execute({
      type: 'bulk',
      ids: [a.id, child.id],
      action: 'move',
      parentId: b.id,
    })) as State;
    expect(s.nodes.find((n) => n.id === child.id)?.parentId).toBe(a.id);
  });
  it('saves a whole nested project before closing and resumes only one live instance', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test');
    h.addTab(2, 'https://b.test', 2);
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'saveCloseTree', id: INBOX });
    // Both windows would be left empty, so each keeps a new tab.
    expect(h.tabs.map((t) => t.url)).toEqual(['chrome://newtab/', 'chrome://newtab/']);
    expect(h.persisted().nodes.filter((n) => n.home)).toHaveLength(2);
    await e.execute({ type: 'openTree', id: INBOX });
    await e.execute({ type: 'openTree', id: INBOX });
    expect(h.tabs.filter((t) => t.url !== 'chrome://newtab/')).toHaveLength(2);
  });
  it('restores snapshots as a saved copy and undoes tree moves without closing live tabs', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'folder', title: 'Client' })) as State;
    const f = s.nodes.find((n) => n.title === 'Client')!,
      id = s.bindings[0]!.nodeId;
    await e.execute({ type: 'move', id, parentId: f.id });
    s = (await e.execute({ type: 'snapshot', id: f.id })) as State;
    await e.execute({ type: 'move', id, parentId: INBOX });
    s = (await e.execute({ type: 'undo' })) as State;
    expect(s.nodes.find((n) => n.id === id)?.parentId).toBe(f.id);
    s = (await e.execute({ type: 'restoreSnapshot', id: s.snapshots![0]!.id })) as State;
    expect(s.nodes.filter((n) => n.type === 'tab')).toHaveLength(2);
    expect(s.nodes.filter((n) => n.home)).toHaveLength(1);
    expect(h.tabs).toHaveLength(1);
  });
  it('preserves metadata and homes in portable backups and disables imported rules', () => {
    const s = initialState();
    const f = {
      ...makeNode('folder', 'Client', INBOX),
      status: 'Waiting',
      icon: '🎬',
      notes: 'Project notes',
    };
    const t = {
      ...makeNode('tab', 'Dashboard', f.id),
      url: 'https://a.test/other',
      customTitle: 'Dashboard',
      home: { url: 'https://a.test/', title: 'Dashboard', pinned: true, at: 1 },
    };
    s.nodes.push(f, t);
    s.rules = [
      { id: 'rule', folderId: f.id, kind: 'domain', pattern: 'a.test', enabled: true, priority: 0 },
    ];
    const target = initialState();
    importBackup(target, exportBackup(s));
    expect(target.nodes.find((n) => n.title === 'Dashboard')?.home?.url).toBe('https://a.test/');
    expect(target.rules![0]!.enabled).toBe(false);
    expect(target.nodes.find((n) => n.title === 'Client')?.icon).toBe('🎬');
  });
});
describe('folder routing', () => {
  const rule = {
    id: 'r',
    folderId: 'f',
    kind: 'domain' as const,
    pattern: 'youtube.com',
    enabled: true,
    priority: 0,
  };
  it('matches domains safely including subdomains, not lookalikes', () => {
    expect(matchesRule(rule, 'https://m.youtube.com/watch')).toBe(true);
    expect(matchesRule(rule, 'https://evil-youtube.com')).toBe(false);
    expect(matchesRule(rule, 'https://youtube.com.evil.test')).toBe(false);
    expect(normalizePattern('domain', 'https://YouTube.com/watch')).toBe('youtube.com');
    expect(
      matchesRule({ ...rule, kind: 'url', pattern: '/project/a' }, 'https://a.test/project/a/task'),
    ).toBe(true);
  });
  it('routes new and navigated tabs across windows, keeping homes and manual moves fixed', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'folder', title: 'Video' })) as State;
    const f = s.nodes.find((n) => n.title === 'Video')!;
    await e.execute({ type: 'ruleUpsert', rule: { ...rule, folderId: f.id } });
    h.addTab(1, 'https://youtube.com/watch', 2);
    e.invalidate(); // native onCreated event
    s = (await e.execute({ type: 'read' })) as State;
    const id = s.bindings[0]!.nodeId;
    expect(s.nodes.find((n) => n.id === id)?.parentId).toBe(f.id);
    await e.execute({ type: 'move', id, parentId: INBOX });
    h.tabs[0]!.url = 'https://youtube.com/next';
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.find((n) => n.id === id)?.parentId).toBe(INBOX);
    await e.execute({ type: 'edit', id, autoRouteDisabled: false });
    await e.execute({ type: 'savePlace', id });
    s = (await e.execute({ type: 'applyRules' })) as State;
    expect(s.nodes.find((n) => n.id === id)?.parentId).toBe(INBOX);
  });
});
