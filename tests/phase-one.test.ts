import { describe, expect, it } from 'vitest';
import { Engine } from '../core/engine';
import { parseCommand } from '../core/commands';
import { exportBackup, importBackup, MAX_BACKUP_BYTES, parseBackup } from '../core/backup';
import {
  DEFAULT_TRACKER,
  normalizeTrackerSettings,
  activityAddress,
  activitySummaryPayload,
  splitActivity,
} from '../core/activity';
import { INBOX, initialState, makeNode, type State } from '../core/model';
import { COMMANDS } from '../shared/protocol';
import { harness } from './helpers';

describe('command boundary', () => {
  it('rejects malformed payloads before touching browser or storage, and remains usable', async () => {
    const h = harness(),
      engine = new Engine(h.api, h.repo);
    for (const command of [
      null,
      {},
      { type: 'edit', id: INBOX, title: 'Changed', icon: '<script>bad image</script>' },
      { type: 'edit', id: INBOX, color: 'evil' },
      { type: 'create', kind: 'invalid', title: 'Name' },
      { type: 'bulk', ids: [INBOX], action: 'move' },
      { type: 'bulk', ids: 'all', action: 'close' },
      { type: 'close', id: INBOX, unexpected: true },
    ]) {
      await expect(engine.execute(command)).rejects.toThrow();
    }
    expect(h.api.tabs.query).not.toHaveBeenCalled();
    expect((await h.repo.load()).nodes[0]!.title).toBe('Inbox');
    const s = (await engine.execute({ type: 'read' })) as State;
    expect(s.nodes[0]!.title).toBe('Inbox');
  });
  it('has a runtime schema for every supported command', () => {
    for (const type of COMMANDS) {
      try {
        parseCommand({ type });
      } catch (e) {
        expect(String(e)).not.toContain('Unsupported');
      }
    }
  });
  it('cannot forget or duplicate a folder through tab-only commands', async () => {
    const s = initialState(),
      folder = makeNode('folder', 'Keep me', INBOX);
    s.nodes.push(folder, makeNode('folder', 'Child', folder.id));
    const h = harness(s),
      engine = new Engine(h.api, h.repo);
    for (const type of ['forgetPlace', 'duplicate', 'open', 'savePlace', 'returnHome'])
      await expect(engine.execute({ type, id: folder.id })).rejects.toThrow('Choose a tab');
    expect((await h.repo.load()).nodes).toEqual(s.nodes);
    expect(h.api.tabs.create).not.toHaveBeenCalled();
  });
  it('prevalidates a whole save/close batch before saving any home or closing anything', async () => {
    const s = initialState();
    const good = { ...makeNode('tab', 'Good', INBOX), url: 'https://example.com' };
    const bad = { ...makeNode('tab', 'Bad', INBOX), url: 'data:text/plain,no' };
    s.nodes.push(good, bad);
    const h = harness(s),
      engine = new Engine(h.api, h.repo);
    h.addTab(1, good.url);
    h.addTab(2, bad.url);
    s.bindings = [good, bad].map((n, i) => ({
      nodeId: n.id,
      tabId: i + 1,
      windowId: 1,
      index: i,
      groupId: -1,
      pinned: false,
    }));
    // Give the repository a matching session and bindings so these are live transient entries.
    await h.repo.save(s);
    await h.api.storage.session.set({ sessionId: 'same' });
    s.session = 'same';
    await h.repo.save(s);
    await expect(
      engine.execute({ type: 'bulk', ids: [good.id, bad.id], action: 'close' }),
    ).rejects.toThrow('cannot be saved');
    expect(h.api.tabs.remove).not.toHaveBeenCalled();
    expect((await h.repo.load()).nodes.find((n) => n.id === good.id)?.home).toBeUndefined();
  });
});

describe('restorable backups', () => {
  it('checks UTF-8 bytes, not character counts', () => {
    const text = 'ї'.repeat(MAX_BACKUP_BYTES / 2 + 1);
    expect(text.length).toBeLessThan(MAX_BACKUP_BYTES);
    expect(() => parseBackup(text)).toThrow('20 MB');
  });
  it('refuses to download data its own importer would reject', () => {
    const s = initialState();
    s.nodes[0]!.notes = 'x'.repeat(10001);
    expect(() => exportBackup(s)).toThrow('restorable backup');
  });
  it('exports one workspace with only its own rules, omitting secrets and runtime state', () => {
    const s = initialState(),
      ws = makeNode('workspace', 'Client', null);
    const folder = makeNode('folder', 'Research', ws.id);
    s.nodes.push(ws, folder, {
      ...makeNode('tab', 'Український документ', folder.id),
      url: 'https://example.com',
    });
    s.rules = [
      {
        id: 'r',
        folderId: folder.id,
        enabled: true,
        kind: 'domain',
        pattern: 'example.com',
        priority: 0,
      },
    ];
    const backup = exportBackup(s, ws.id),
      imported = initialState();
    expect(parseBackup(backup)).toHaveLength(3);
    expect(backup).not.toMatch(/bindings|session|tabId/);
    importBackup(imported, backup);
    expect(imported.rules?.[0]?.enabled).toBe(false);
    expect(imported.nodes.some((n) => n.title === 'Український документ')).toBe(true);
    expect(() => exportBackup(s, folder.id)).toThrow('workspace');
  });
  it('leaves state unchanged if a merge would exceed the status capacity', () => {
    const s = initialState(),
      incoming = initialState();
    s.statuses = Array.from({ length: 200 }, (_, i) => ({
      id: String(i),
      name: 'Local ' + i,
      color: 'blue' as const,
    }));
    incoming.statuses = [{ id: 'new', name: 'Incoming', color: 'red' }];
    const before = structuredClone(s);
    expect(() => importBackup(s, exportBackup(incoming))).toThrow('200 statuses');
    expect(s).toEqual(before);
  });
});

describe('recording privacy', () => {
  it('starts paused on new installations and preserves explicit legacy choices', () => {
    expect(DEFAULT_TRACKER).toMatchObject({ enabled: false, urlMode: 'clean', retentionDays: 30 });
    expect(normalizeTrackerSettings({ enabled: true, idleSeconds: 120 })).toMatchObject({
      enabled: true,
      idleSeconds: 120,
      urlMode: 'full',
      retentionDays: 0,
      privacyReviewed: false,
    });
  });
  it('redacts addresses and excludes subdomains without matching lookalikes', () => {
    const url = 'https://user:password@docs.example.com/path?token=private#secret';
    expect(activityAddress(url, DEFAULT_TRACKER)).toBe('https://docs.example.com/path');
    expect(activityAddress(url, { ...DEFAULT_TRACKER, urlMode: 'domain' })).toBe(
      'https://docs.example.com/',
    );
    expect(activityAddress(url, { ...DEFAULT_TRACKER, urlMode: 'full' })).not.toContain('password');
    expect(
      activityAddress(url, { ...DEFAULT_TRACKER, excludedDomains: ['example.com'] }),
    ).toBeNull();
    expect(
      activityAddress('https://notexample.com', {
        ...DEFAULT_TRACKER,
        excludedDomains: ['example.com'],
      }),
    ).toBe('https://notexample.com/');
    expect(activityAddress('chrome://settings', DEFAULT_TRACKER)).toBeNull();
  });
  it('builds a privacy-filtered recap without unrelated projects or private rule patterns', () => {
    const row = {
      tabId: 1,
      url: 'https://docs.example.com/path?secret=token#private',
      title: 'Document',
      domain: 'docs.example.com',
      workspace: 'Client',
      folder: 'Research',
    };
    const source = splitActivity({ id: 'v', since: 1000, session: 's', page: row }, 2000);
    const payload = activitySummaryPayload(
      '2026-10-21',
      [
        ...source,
        {
          ...source[0]!,
          id: 'secret',
          url: 'https://bank.example/private',
          domain: 'bank.example',
          workspace: 'Private project',
        },
      ],
      { ...DEFAULT_TRACKER, excludedDomains: ['bank.example'] },
      [
        { id: 'a', name: 'Secret query', kind: 'url', pattern: '?secret=token', enabled: true },
        { id: 'b', name: 'Private rule', kind: 'domain', pattern: 'bank.example', enabled: true },
        { id: 'c', name: 'Docs', kind: 'domain', pattern: 'example.com', enabled: true },
      ],
    );
    const json = JSON.stringify(payload);
    expect(json).not.toMatch(/secret=token|bank.example|Private project|Private rule/);
    expect(payload.totalMs).toBe(1000);
    expect(payload.rules.map((r) => r.name)).toEqual(['Docs']);
    expect(payload.links[0]?.url).toBe('https://docs.example.com/path');
  });
});
