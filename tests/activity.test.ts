import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  splitActivity,
  activityTotals,
  trackerGroup,
  localDay,
  shiftDay,
  validDay,
  webDomain,
  type ActivityPage,
  type ActivityCursor,
  type ActivityRule,
} from '../core/activity';
import { ActivityDatabase } from '../db/activity';
import { ActivityService } from '../core/activity-service';
import { Engine } from '../core/engine';
import { harness } from './helpers';
const page: ActivityPage = {
  tabId: 1,
  url: 'https://docs.example.com/client/a?full=yes#part',
  title: 'A',
  domain: 'docs.example.com',
  workspace: 'Acme',
  folder: 'Research',
};
const cursor = (since: number): ActivityCursor => ({
  id: 'visit',
  since,
  page,
  session: 'browser',
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe('activity accounting', () => {
  it('splits local midnight and preserves full URLs and visit identity', () => {
    const start = new Date(2026, 9, 20, 23, 59, 40).getTime(),
      rows = splitActivity(cursor(start), start + 40000);
    expect(rows.map((r) => [r.day, r.end - r.start])).toEqual([
      ['2026-10-20', 20000],
      ['2026-10-21', 20000],
    ]);
    expect(rows.every((r) => r.url === page.url && r.visitId === 'visit')).toBe(true);
  });
  it('does not fabricate sleep gaps, reversed or empty time', () => {
    expect(splitActivity(cursor(100), 900101)).toEqual([]);
    expect(splitActivity(cursor(100), 99)).toEqual([]);
    expect(splitActivity(cursor(100), 100)).toEqual([]);
  });
  it('validates dates and uses calendar arithmetic', () => {
    expect(validDay('2026-02-30')).toBe(false);
    expect(validDay('2026-10-21')).toBe(true);
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(webDomain('chrome://settings')).toBe('');
    expect(webDomain(page.url)).toBe(page.domain);
  });
  it('groups rules in priority order, matches subdomains and applies them retrospectively', () => {
    const rules: ActivityRule[] = [
      { id: 'a', name: 'Client', kind: 'url', pattern: '/client/', enabled: true },
      { id: 'b', name: 'Docs', kind: 'domain', pattern: 'example.com', enabled: true },
    ];
    expect(trackerGroup(page, 'rules', rules)).toBe('Client');
    expect(trackerGroup(page, 'rules', [rules[1]!])).toBe('Docs');
    expect(
      trackerGroup({ ...page, domain: 'notexample.com', url: 'https://notexample.com' }, 'rules', [
        rules[1]!,
      ]),
    ).toBe('Unmatched');
    expect(trackerGroup(page, 'project', [])).toBe('Acme / Research');
  });
  it('aggregates repeated links without losing visits or exact URLs', () => {
    const a = splitActivity(cursor(1000), 6000)[0]!,
      b = splitActivity({ ...cursor(10000), id: 'visit2' }, 17000)[0]!;
    const groups = activityTotals([a, b]);
    expect(groups[0]?.ms).toBe(12000);
    expect(groups[0]?.links[0]).toMatchObject({ url: page.url, ms: 12000, visits: 2 });
  });
});
describe('durable tracker service', () => {
  async function setup() {
    const h = harness();
    const t = h.addTab(1, page.url);
    t.active = true;
    const engine = new Engine(h.api, h.repo);
    const db = new ActivityDatabase('tracker-test-' + crypto.randomUUID());
    let focused = true,
      idle: 'active' | 'idle' | 'locked' = 'active';
    vi.stubGlobal('chrome', {
      ...h.api,
      idle: { queryState: async () => idle, setDetectionInterval: vi.fn() },
      windows: {
        ...h.api.windows,
        getLastFocused: async () => ({ id: 1, focused, incognito: false }),
      },
      tabs: { ...h.api.tabs, query: async () => h.tabs.filter((t) => t.active) },
    });
    const service = new ActivityService(engine, db);
    await service.initialize();
    return {
      h,
      db,
      engine,
      service,
      setFocused: (v: boolean) => {
        focused = v;
      },
      setIdle: (v: typeof idle) => {
        idle = v;
      },
    };
  }
  it('counts one foreground tab, navigations, pauses and durable same-session restart without overlap', async () => {
    const f = await setup();
    const base = new Date(2026, 9, 21, 10).getTime();
    let now = base;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      await f.service.capture(now);
      now += 10000;
      await f.service.capture(now);
      f.h.tabs[0]!.url = 'https://docs.example.com/b';
      now += 5000;
      await f.service.capture(now);
      f.setFocused(false);
      now += 5000;
      await f.service.capture(now);
      now += 20000;
      await f.service.capture(now);
      let rows = await f.db.intervals.toArray();
      expect(rows.reduce((s, r) => s + r.end - r.start, 0)).toBe(20000);
      expect(new Set(rows.map((r) => r.url)).size).toBe(2);
      f.setFocused(true);
      await f.service.capture(now);
      now += 5000;
      const resumed = new ActivityService(f.engine, f.db);
      await resumed.initialize();
      await resumed.capture(now);
      now += 5000;
      f.setIdle('locked');
      await resumed.capture(now);
      now += 10000;
      await resumed.capture(now);
      rows = await f.db.intervals.toArray();
      expect(rows.reduce((s, r) => s + r.end - r.start, 0)).toBe(30000);
      expect(
        rows
          .sort((a, b) => a.start - b.start)
          .every((r, i, all) => i === 0 || all[i - 1]!.end <= r.start),
      ).toBe(true);
    } finally {
      await f.db.delete();
    }
  });
  it('excludes incognito and browser internal pages', async () => {
    const f = await setup();
    let now = new Date(2026, 9, 21, 10).getTime();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      f.h.tabs[0]!.incognito = true;
      await f.service.capture(now);
      now += 1000;
      await f.service.capture(now);
      f.h.tabs[0]!.incognito = false;
      f.h.tabs[0]!.url = 'chrome://settings';
      now += 1000;
      await f.service.capture(now);
      expect(await f.db.intervals.count()).toBe(0);
      expect((await f.db.meta.get('state'))?.cursor).toBeNull();
    } finally {
      await f.db.delete();
    }
  });
  it('does not bridge time between separate browser sessions', async () => {
    const f = await setup();
    let now = new Date(2026, 9, 21, 10).getTime();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      await f.service.capture(now);
      now += 1000;
      await f.service.capture(now);
      now += 5000;
      Object.assign(f.h.api.storage.session, { get: vi.fn(async () => ({})) });
      const fresh = new ActivityService(f.engine, f.db);
      await fresh.initialize();
      await fresh.capture(now);
      expect((await f.db.intervals.toArray()).reduce((s, r) => s + r.end - r.start, 0)).toBe(1000);
    } finally {
      await f.db.delete();
    }
  });
  it('skips a long device sleep and respects disabled tracking and day deletion', async () => {
    const f = await setup();
    let now = new Date(2026, 9, 21, 10).getTime();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      await f.service.capture(now);
      now += 10000;
      await f.service.capture(now);
      now += 3600000;
      await f.service.capture(now);
      expect((await f.db.intervals.toArray()).reduce((s, r) => s + r.end - r.start, 0)).toBe(10000);
      await f.service.command({
        type: 'trackerSettings',
        settings: { enabled: false, idleSeconds: 60 },
      });
      now += 5000;
      await f.service.capture(now);
      expect((await f.db.meta.get('state'))?.cursor).toBeNull();
      await f.service.command({ type: 'trackerDeleteDay', day: localDay(now) });
      expect(await f.db.intervals.count()).toBe(0);
      await f.service.capture(now + 5000);
      expect(await f.db.intervals.count()).toBe(0);
    } finally {
      await f.db.delete();
    }
  });
});
