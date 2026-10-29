import { describe, expect, it } from 'vitest';
import { Engine } from '../core/engine';
import { harness } from './helpers';
import { getNode, initialState, type State } from '../core/model';
import {
  DEFAULT_TRACKER,
  activitySummaryPayload,
  samePage,
  trackerGroup,
  type ActivityInterval,
} from '../core/activity';
import { activityDigest, compactActivity, projectDuration } from '../core/activity-review';
import { diagnostics } from '../core/diagnostics';
import { temporaryHome } from '../core/home';
import { routingFingerprint } from '../core/rules';

const row = (id: string, start: number, end: number): ActivityInterval => ({
  id,
  visitId: id,
  start,
  end,
  day: '2026-10-22',
  timezone: 'Europe/Warsaw',
  tabId: 1,
  url: 'https://shared.example/',
  title: 'Shared',
  domain: 'shared.example',
  workspace: 'Inbox',
  folder: '',
});

describe('real-usage regression scenarios', () => {
  it('keeps folder totals stable after a rename and includes descendants by identity', async () => {
    const h = harness();
    const engine = new Engine(h.api, h.repo);
    let state = (await engine.execute({
      type: 'create',
      kind: 'folder',
      parentId: 'inbox',
      title: 'Client',
    })) as State;
    const folder = state.nodes.find((n) => n.title === 'Client')!;
    state = (await engine.execute({
      type: 'create',
      kind: 'folder',
      parentId: folder.id,
      title: 'Research',
    })) as State;
    const child = state.nodes.find((n) => n.title === 'Research')!;
    const captured = { ...row('a', 0, 1000), folderId: child.id, folder: 'Client / Research' };
    state = (await engine.execute({ type: 'edit', id: folder.id, title: 'Renamed' })) as State;
    expect(projectDuration(state, [captured], folder.id)).toBe(1000);
    expect(captured.folder).toBe('Client / Research');
  });
  it('keeps routing review stable for volatile page titles but rejects custom-name and URL changes', async () => {
    const h = harness();
    h.addTab(1, 'https://example.test/');
    const engine = new Engine(h.api, h.repo);
    const s = (await engine.execute({ type: 'read' })) as State;
    const tab = s.nodes.find((n) => n.type === 'tab')!;
    const before = routingFingerprint(s);
    tab.title = 'Page updated its unread count';
    expect(routingFingerprint(s)).toBe(before);
    tab.customTitle = 'User label';
    expect(routingFingerprint(s)).not.toBe(before);
    delete tab.customTitle;
    tab.url = 'https://different.test/';
    expect(routingFingerprint(s)).not.toBe(before);
  });
  it('does not evict an edit after 40 live tab switches and preserves redo after navigation', async () => {
    const h = harness();
    h.addTab(1, 'https://example.test/');
    const engine = new Engine(h.api, h.repo);
    let s = (await engine.execute({ type: 'read' })) as State;
    const id = s.bindings[0]!.nodeId;
    const original = getNode(s, id).title;
    await engine.execute({ type: 'edit', id, title: 'Client' });
    for (let i = 0; i < 40; i++) await engine.execute({ type: 'open', id });
    s = (await engine.execute({ type: 'undo' })) as State;
    expect(getNode(s, id).title).toBe(original);
    await engine.execute({ type: 'open', id });
    s = (await engine.execute({ type: 'redo' })) as State;
    expect(getNode(s, id).title).toBe('Client');
  });

  it('requires review before reopening a transient home, preserving identity and deliberate login homes', async () => {
    const h = harness();
    const t = h.addTab(1, 'https://accounts.google.com/signin?code_challenge=secret');
    t.pinned = true;
    const engine = new Engine(h.api, h.repo);
    let s = (await engine.execute({ type: 'read' })) as State;
    const id = s.bindings[0]!.nodeId;
    await engine.execute({ type: 'saveClose', id });
    await expect(engine.execute({ type: 'open', id })).rejects.toThrow('Review this sign-in');
    await expect(engine.execute({ type: 'setHome', id, url: t.url! })).rejects.toThrow('Confirm');
    await engine.execute({ type: 'setHome', id, url: 'https://app.example/project/42' });
    s = (await engine.execute({ type: 'open', id })) as State;
    expect(getNode(s, id).url).toBe('https://app.example/project/42');
    expect(h.tabs.find((t) => t.url === 'https://app.example/project/42')!.pinned).toBe(true);
    await engine.execute({
      type: 'setHome',
      id,
      url: 'https://app.example/login',
      allowTemporary: true,
    });
    await expect(engine.execute({ type: 'returnHome', id })).resolves.toBeDefined();
  });

  it('splits reporting projects without overwriting capture folders or attributing unassigned tools', () => {
    const a = row('a', 1000, 5000),
      b = { ...row('b', 5000, 9000), projectId: 'client', project: 'Inbox / Client' };
    expect(samePage(a, b)).toBe(false);
    expect(trackerGroup(a, 'project', [])).toBe('Inbox');
    expect(trackerGroup(b, 'project', [])).toBe('Inbox / Client');
    expect(b.folder).toBe('');
  });

  it('detects additional activity and recap language changes deterministically', async () => {
    const a = row('a', 1000, 5000),
      b = row('b', 5000, 8000);
    const payload = (rows: ActivityInterval[]) =>
      activitySummaryPayload(a.day, rows, DEFAULT_TRACKER, []);
    expect(await activityDigest(payload([a]), 'uk')).not.toBe(
      await activityDigest(payload([a, b]), 'uk'),
    );
    expect(await activityDigest(payload([a]), 'uk')).not.toBe(
      await activityDigest(payload([a]), 'en'),
    );
    expect(await activityDigest(payload([a, b]), 'uk')).toBe(
      await activityDigest(payload([b, a]), 'uk'),
    );
    expect(payload([a]).through).toBe(5000);
  });

  it('compacts only adjacent brief same-context visits and retains all raw durations', () => {
    const rows = [
      row('a', 0, 2000),
      row('b', 2000, 4000),
      row('c', 5000, 6000),
      { ...row('d', 6000, 7000), projectId: 'other' },
    ];
    const groups = compactActivity(rows);
    expect(groups.map((g) => g.length)).toEqual([2, 1, 1]);
    expect(groups.flat()).toEqual(rows);
  });

  it('exports only allowlisted counts even when current, history and recap records contain secrets', () => {
    const s = initialState();
    s.nodes[0]!.title = 'SECRET';
    s.error = 'SECRET';
    const data = diagnostics(
      s,
      {
        settings: { ...DEFAULT_TRACKER, excludedDomains: ['SECRET'] },
        rules: [],
        intervals: [
          { ...row('a', 0, 1000), title: 'SECRET', url: 'https://secret.example/?token=SECRET' },
        ],
        summaries: [
          {
            day: '2026-10-22',
            generatedAt: 1,
            model: 'SECRET',
            summary: 'SECRET',
            highlights: [],
            suggestions: [],
          },
        ],
      },
      '0.8.0',
    );
    expect(JSON.stringify(data)).not.toContain('SECRET');
    expect(JSON.stringify(data)).not.toContain('secret.example');
    expect(data.activity.totalMs).toBe(1000);
    expect(temporaryHome('https://app.example/project/42')).toBe(false);
  });
});
