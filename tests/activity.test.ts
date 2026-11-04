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
  DEFAULT_TRACKER,
  type ActivityPage,
  type ActivityCursor,
  type ActivityRule,
  type ActivitySummaryPreview,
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
    await db.meta.put({
      id: 'state',
      cursor: null,
      rules: [],
      status: 'Ready',
      settings: {
        ...DEFAULT_TRACKER,
        enabled: true,
        urlMode: 'full',
        retentionDays: 0,
        privacyReviewed: true,
      },
    });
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
  it('exports all retained days, recaps and the live interval for Claude without AI credentials', async () => {
    const f = await setup();
    const now = new Date(2026, 9, 21, 10).getTime();
    const previous = now - 86400000;
    vi.spyOn(Date, 'now').mockReturnValue(now);
    try {
      await f.db.intervals.bulkPut(splitActivity(cursor(previous), previous + 5000));
      const recap = {
        day: localDay(previous),
        generatedAt: previous + 6000,
        model: 'saved-model',
        summary: 'Previous day recap',
        highlights: ['Research'],
        suggestions: [],
      };
      await f.db.summaries.put(recap);
      await f.service.capture(now);
      vi.spyOn(Date, 'now').mockReturnValue(now + 15000);
      const exported = JSON.parse(
        JSON.stringify(await f.service.command({ type: 'trackerExportClaude' })),
      );
      expect(exported).toMatchObject({
        format: 'nested-tabs-activity-claude',
        version: 1,
        exportedAt: new Date(now + 15000).toISOString(),
        settings: { urlMode: 'full', retentionDays: 0 },
        rules: [],
        summaries: [recap],
      });
      expect(exported.intervals).toHaveLength(2);
      expect(exported.intervals[0]).toMatchObject({
        day: localDay(previous),
        start: previous,
        end: previous + 5000,
        url: page.url,
      });
      expect(exported.intervals[1]).toMatchObject({
        day: localDay(now),
        start: now,
        end: now + 15000,
      });
      expect(exported).not.toHaveProperty('cursor');
      expect(exported).not.toHaveProperty('apiKey');
      expect(await f.db.intervals.count()).toBe(2);
      expect(await f.db.summaries.get(recap.day)).toEqual(recap);
    } finally {
      await f.db.delete();
    }
  });
  it('exports only today with the live interval split at local midnight', async () => {
    const f = await setup();
    const midnight = new Date(2026, 9, 21).getTime();
    const previous = midnight - 10000;
    vi.spyOn(Date, 'now').mockReturnValue(previous);
    try {
      const recap = (day: string) => ({
        day,
        generatedAt: midnight,
        model: 'saved-model',
        summary: 'Day recap',
        highlights: [],
        suggestions: [],
      });
      await f.db.summaries.bulkPut([recap(localDay(previous)), recap(localDay(midnight))]);
      await f.service.capture(previous);
      vi.spyOn(Date, 'now').mockReturnValue(midnight + 15000);
      const exported = JSON.parse(
        JSON.stringify(
          await f.service.command({
            type: 'trackerExportTodayClaude',
            day: localDay(previous),
          }),
        ),
      );
      expect(exported).toMatchObject({
        format: 'nested-tabs-activity-claude',
        version: 1,
        exportedAt: new Date(midnight + 15000).toISOString(),
        settings: { urlMode: 'full', retentionDays: 0 },
        rules: [],
        summaries: [recap(localDay(midnight))],
      });
      expect(exported.scope).toContain(localDay(midnight));
      expect(exported.intervals).toHaveLength(1);
      expect(exported.intervals[0]).toMatchObject({
        day: localDay(midnight),
        start: midnight,
        end: midnight + 15000,
        url: page.url,
      });
      expect(await f.db.intervals.count()).toBe(2);
      expect(await f.db.summaries.count()).toBe(2);
      expect(exported).not.toHaveProperty('cursor');
      expect(exported).not.toHaveProperty('apiKey');
    } finally {
      await f.db.delete();
    }
  });
  it('exports an empty today when only older history exists and tracking is paused', async () => {
    const f = await setup();
    const now = new Date(2026, 9, 21, 10).getTime();
    vi.spyOn(Date, 'now').mockReturnValue(now);
    try {
      await f.db.intervals.bulkPut(splitActivity(cursor(now - 86400000), now - 86395000));
      await f.service.command({ type: 'trackerSettings', settings: DEFAULT_TRACKER });
      expect(await f.service.command({ type: 'trackerExportTodayClaude' })).toMatchObject({
        intervals: [],
        summaries: [],
        settings: { enabled: false },
      });
      expect(await f.db.intervals.count()).toBe(1);
    } finally {
      await f.db.delete();
    }
  });
  it('exports an empty history while tracking is paused', async () => {
    const f = await setup();
    try {
      await f.service.command({ type: 'trackerSettings', settings: DEFAULT_TRACKER });
      expect(await f.service.command({ type: 'trackerExportClaude' })).toMatchObject({
        intervals: [],
        summaries: [],
        settings: { enabled: false },
      });
    } finally {
      await f.db.delete();
    }
  });
  it('captures automatic folder time and explicit shared-tool projects as separate intervals', async () => {
    const f = await setup();
    let now = new Date(2026, 9, 21, 10).getTime();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      const s = (await f.engine.execute({
        type: 'create',
        kind: 'folder',
        title: 'Client',
        parentId: 'inbox',
      })) as import('../core/model').State;
      const folder = s.nodes.find((n) => n.title === 'Client')!;
      const nodeId = s.bindings[0]!.nodeId;
      await f.engine.execute({ type: 'move', id: nodeId, parentId: folder.id });
      await f.service.capture(now);
      now += 5000;
      await f.service.capture(now);
      await f.engine.execute({ type: 'move', id: nodeId, parentId: 'inbox' });
      const settings = (await f.db.meta.get('state'))!.settings;
      await f.service.command({
        type: 'trackerSettings',
        settings: { ...settings, activeProjectId: folder.id },
      });
      now += 7000;
      await f.service.capture(now);
      const rows = (await f.db.intervals.toArray()).filter((r) => r.end > r.start);
      expect(rows.reduce((sum, r) => sum + r.end - r.start, 0)).toBe(12000);
      expect(rows.find((r) => r.folderId === folder.id)).toMatchObject({ folder: 'Client' });
      expect(rows.find((r) => r.projectId === folder.id)).toMatchObject({
        folder: '',
        project: 'Inbox / Client',
      });
      await expect(
        f.service.command({
          type: 'trackerSettings',
          settings: { ...settings, activeProjectId: 'missing' },
        }),
      ).rejects.toThrow('existing project');
    } finally {
      await f.db.delete();
    }
  });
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
  it('records nothing before opt-in and applies exclusions and address privacy to future intervals', async () => {
    const f = await setup();
    let now = new Date(2026, 9, 21, 10).getTime();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      await f.db.meta.delete('state');
      await f.service.capture(now);
      now += 1000;
      await f.service.capture(now);
      expect(await f.db.intervals.count()).toBe(0);
      await f.service.command({
        type: 'trackerSettings',
        settings: { ...DEFAULT_TRACKER, enabled: true, privacyReviewed: true },
      });
      now += 1000;
      await f.service.capture(now);
      expect((await f.db.intervals.toArray())[0]?.url).toBe('https://docs.example.com/client/a');
      await f.service.command({
        type: 'trackerSettings',
        settings: {
          ...DEFAULT_TRACKER,
          enabled: true,
          excludedDomains: ['EXAMPLE.com'],
          privacyReviewed: true,
        },
      });
      const count = await f.db.intervals.count();
      now += 1000;
      await f.service.capture(now);
      expect(await f.db.intervals.count()).toBe(count);
      expect((await f.db.meta.get('state'))?.cursor).toBeNull();
    } finally {
      await f.db.delete();
    }
  });
  it('prunes expired days and summaries together and supports clearing all history', async () => {
    const f = await setup();
    const now = new Date(2026, 9, 21, 10).getTime();
    vi.spyOn(Date, 'now').mockReturnValue(now);
    try {
      await f.db.intervals.bulkPut([
        { ...splitActivity(cursor(now), now + 1000)[0]!, id: 'old', day: '2026-10-14' },
        { ...splitActivity(cursor(now), now + 1000)[0]!, id: 'kept', day: '2026-10-15' },
      ]);
      await f.db.summaries.put({
        day: '2026-10-14',
        model: 'test',
        generatedAt: now,
        summary: 'Old private summary',
        highlights: [],
        suggestions: [],
      });
      await f.service.command({
        type: 'trackerSettings',
        settings: { ...DEFAULT_TRACKER, retentionDays: 7 },
      });
      expect((await f.db.intervals.toArray()).map((r) => r.id)).toEqual(['kept']);
      expect(await f.db.summaries.count()).toBe(0);
      await f.service.command({ type: 'trackerDeleteAll' });
      expect(await f.db.intervals.count()).toBe(0);
      expect((await f.db.meta.get('state'))?.cursor).toBeNull();
    } finally {
      await f.db.delete();
    }
  });
  it('rejects invalid tracker commands before checkpointing any time', async () => {
    const f = await setup();
    const now = new Date(2026, 9, 21, 10).getTime();
    vi.spyOn(Date, 'now').mockReturnValue(now);
    try {
      await f.service.capture(now);
      const before = await f.db.meta.get('state');
      await expect(
        f.service.command({ type: 'trackerSettings', settings: { enabled: 'yes' } }),
      ).rejects.toThrow();
      await expect(f.service.command({ type: 'trackerRead', day: 'invalid' })).rejects.toThrow();
      await expect(f.service.command({ type: 'trackerUnknown' })).rejects.toThrow();
      expect(await f.db.meta.get('state')).toEqual(before);
      expect(await f.db.intervals.count()).toBe(0);
    } finally {
      await f.db.delete();
    }
  });
  it.each(['trackerDeleteDay', 'trackerDeleteAll', 'trackerSettings'] as const)(
    'discards an in-flight recap after %s and prevents duplicate requests',
    async (type) => {
      const f = await setup();
      let now = new Date(2026, 9, 21, 10).getTime();
      vi.spyOn(Date, 'now').mockImplementation(() => now);
      Object.assign(chrome, { permissions: { contains: async () => true } });
      Object.assign(chrome.storage, {
        local: { get: async () => ({ nestedAI: { apiKey: 'fixture', model: 'test' } }) },
      });
      let finish!: (response: Response) => void;
      const fetcher = vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            finish = resolve;
          }),
      );
      vi.stubGlobal('fetch', fetcher);
      try {
        await f.service.capture(now);
        now += 1000;
        await f.service.capture(now);
        const preview = (await f.service.command({
          type: 'trackerSummaryPreview',
          day: localDay(now),
        })) as ActivitySummaryPreview;
        const request = f.service.command({
          type: 'trackerSummary',
          day: localDay(now),
          previewId: preview.id,
        });
        const rejected = expect(request).rejects.toThrow(/discarded/);
        await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
        await expect(
          f.service.command({ type: 'trackerSummary', day: localDay(now), previewId: preview.id }),
        ).rejects.toThrow('already being generated');
        await f.service.command(
          type === 'trackerSettings'
            ? { type, settings: { ...DEFAULT_TRACKER, enabled: false } }
            : { type, day: localDay(now) },
        );
        finish(
          new Response(
            JSON.stringify({
              candidates: [
                {
                  finishReason: 'STOP',
                  content: {
                    parts: [
                      {
                        text: JSON.stringify({
                          summary: 'Private recap',
                          highlights: [],
                          suggestions: [],
                        }),
                      },
                    ],
                  },
                },
              ],
            }),
          ),
        );
        await rejected;
        expect(await f.db.summaries.count()).toBe(0);
        if (type !== 'trackerSettings') expect(await f.db.intervals.count()).toBe(0);
      } finally {
        await f.db.delete();
      }
    },
  );
  it('persists a local preview across worker restart and sends exactly the reviewed payload once', async () => {
    const f = await setup();
    let now = new Date(2026, 9, 21, 10).getTime();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    Object.assign(chrome, { permissions: { contains: async () => true } });
    let recapLanguage = 'en';
    Object.assign(chrome.storage, {
      local: {
        get: async () => ({ nestedAI: { apiKey: 'fixture', model: 'test', recapLanguage } }),
      },
    });
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                finishReason: 'STOP',
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        summary: 'Reviewed recap',
                        highlights: [],
                        suggestions: [],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
        ),
    );
    vi.stubGlobal('fetch', fetcher);
    try {
      await f.service.capture(now);
      now += 1000;
      await f.service.capture(now);
      const preview = (await f.service.command({
        type: 'trackerSummaryPreview',
        day: localDay(now),
      })) as ActivitySummaryPreview;
      expect(fetcher).not.toHaveBeenCalled();
      const restarted = new ActivityService(f.engine, f.db);
      await restarted.initialize();
      await restarted.command({
        type: 'trackerSummary',
        day: localDay(now),
        previewId: preview.id,
      });
      const [, options] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
      const prompt = JSON.parse(options.body as string).contents[0].parts[0].text as string;
      expect(prompt).toContain('in English.');
      expect(JSON.parse(prompt.slice(prompt.indexOf('\n') + 1))).toEqual(preview.payload);
      const fresh = (await restarted.command({ type: 'trackerRead', day: localDay(now) })) as {
        summaryStale: boolean;
      };
      expect(fresh.summaryStale).toBe(false);
      recapLanguage = 'uk';
      const changed = (await restarted.command({ type: 'trackerRead', day: localDay(now) })) as {
        summaryStale: boolean;
      };
      expect(changed.summaryStale).toBe(true);
      await expect(
        restarted.command({ type: 'trackerSummary', day: localDay(now), previewId: preview.id }),
      ).rejects.toThrow('expired');
      expect(fetcher).toHaveBeenCalledTimes(1);
    } finally {
      await f.db.delete();
    }
  });
});
