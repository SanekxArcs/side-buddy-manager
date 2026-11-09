import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../core/engine';
import { ActivityDatabase } from '../db/activity';
import { ActivityService } from '../core/activity-service';
import { DEFAULT_TRACKER, localDay, type ActivityHop } from '../core/activity';
import { harness } from './helpers';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function setup() {
  const h = harness();
  const engine = new Engine(h.api, h.repo);
  const db = new ActivityDatabase('paths-' + crypto.randomUUID());
  let chromeFocused = true;
  vi.stubGlobal('chrome', {
    ...h.api,
    idle: { queryState: async () => 'active', setDetectionInterval: vi.fn() },
    windows: {
      ...h.api.windows,
      getLastFocused: async () => ({ id: 1, focused: chromeFocused, incognito: false }),
      getAll: async () => [{ id: 1, state: 'normal', incognito: false }],
    },
    tabs: {
      ...h.api.tabs,
      query: async (q: { active?: boolean }) => h.tabs.filter((t) => !q.active || t.active),
    },
    storage: { ...h.api.storage, local: { get: async () => ({}) } },
  });
  const service = new ActivityService(engine, db);
  await db.meta.put({
    id: 'state',
    cursor: null,
    rules: [],
    status: 'Ready',
    settings: { ...DEFAULT_TRACKER, enabled: true, retentionDays: 0, privacyReviewed: true },
  });
  await service.initialize();
  const focus = (id: number) => h.tabs.forEach((t) => (t.active = t.id === id));
  const day = localDay();
  const read = async () =>
    (await service.command({ type: 'trackerRead', day })) as {
      hops: ActivityHop[];
      ambient: Array<{ reason: string; tabId?: number; page: { tabId: number } }>;
    };
  return { h, service, focus, read, setFocused: (v: boolean) => (chromeFocused = v) };
}

describe('activity paths', () => {
  it('records starts, opened tabs, links and switches as hops', async () => {
    const { h, service, focus, read } = await setup();
    let now = Date.now();
    const step = () => (now += 5000);
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    h.addTab(1, 'https://news.test/');
    service.noteCreated(1);
    focus(1);
    await service.capture(step());
    // A link in the same tab.
    h.tabs[0]!.url = 'https://news.test/story';
    service.noteUrl(1);
    await service.capture(step());
    // A tab opened from the story.
    h.addTab(2, 'https://video.test/watch');
    service.noteCreated(2, 1);
    focus(2);
    await service.capture(step());
    // Back to the first tab.
    focus(1);
    await service.capture(step());
    const { hops } = await read();
    expect(hops.map((x) => [x.kind, x.from?.domain ?? null, x.to.domain])).toEqual([
      ['typed', null, 'news.test'],
      ['link', 'news.test', 'news.test'],
      ['opened', 'news.test', 'video.test'],
      ['switch', 'video.test', 'news.test'],
    ]);
    expect(hops[2]!.from!.url).toContain('story');
  });

  it('uses webNavigation transitions when they are available', async () => {
    const { h, service, focus, read } = await setup();
    let now = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    h.addTab(1, 'https://a.test/');
    focus(1);
    await service.capture((now += 5000));
    h.tabs[0]!.url = 'https://search.test/?q=x';
    service.noteNavigation(1, 'generated', []);
    service.noteUrl(1);
    await service.capture((now += 5000));
    h.tabs[0]!.url = 'https://a.test/';
    service.noteNavigation(1, 'link', ['forward_back']);
    await service.capture((now += 5000));
    const { hops } = await read();
    expect(hops.slice(1).map((x) => [x.kind, x.from?.domain ?? null])).toEqual([
      ['search', null],
      ['back', 'search.test'],
    ]);
  });

  it('records playing and visible tabs that are not in focus', async () => {
    const { h, service, focus, read, setFocused } = await setup();
    let now = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    h.addTab(1, 'https://work.test/');
    const music = h.addTab(2, 'https://music.test/');
    Object.assign(music, { audible: true, windowId: 2 });
    focus(1);
    await service.capture((now += 1000));
    await service.capture((now += 30000));
    let { ambient } = await read();
    expect(ambient).toHaveLength(1);
    expect(ambient[0]).toMatchObject({ reason: 'audio', domain: 'music.test' });
    // Chrome loses the focus: sound still counts, nothing is focused time.
    setFocused(false);
    await service.capture((now += 30000));
    await service.capture((now += 30000));
    ({ ambient } = await read());
    const audio = ambient.filter((a) => a.reason === 'audio');
    expect(audio).toHaveLength(1);
    expect((audio[0] as unknown as { end: number; start: number }).end).toBe(now);
  });
});
