import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkBuddySync, cleanCloudRows, parseWorkBuddyConnection } from '../core/workbuddy-sync';
import { DEFAULT_TRACKER, localDay, splitActivity, type ActivityInterval } from '../core/activity';
import type { ActivityService } from '../core/activity-service';
const at = Date.now() - 5000;
const row: ActivityInterval = {
  id: 'visit-day',
  visitId: 'visit',
  day: localDay(at),
  start: at,
  end: at + 2000,
  timezone: 'Europe/Warsaw',
  tabId: 1,
  url: 'https://user:pass@docs.test/work?token=secret#part',
  title: 'Research',
  domain: 'docs.test',
  workspace: 'Client',
  folder: 'Docs',
  project: 'Work Buddy',
  projectId: 'browser-project',
};
afterEach(() => vi.unstubAllGlobals());
function setup() {
  const storage: Record<string, unknown> = {};
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: async (key: string) => ({ [key]: storage[key] }),
        set: async (value: Record<string, unknown>) => Object.assign(storage, value),
      },
    },
    permissions: { contains: async () => true },
  });
  let intervals = [{ ...row }];
  let settings = { ...DEFAULT_TRACKER, enabled: true };
  const activity = {
    withBackup: async (fn: (data: unknown) => unknown) => fn({ settings, intervals }),
  } as unknown as ActivityService;
  const bodies: Array<Record<string, unknown>> = [];
  let offline = false;
  const request: typeof fetch = async (_url, options) => {
    if (offline) throw Error('offline');
    const body = JSON.parse(options!.body as string);
    bodies.push(body);
    return new Response(
      JSON.stringify({ sourceId: body.sourceId, day: body.day, syncedAt: Date.now() }),
    );
  };
  const sync = new WorkBuddySync(activity, request);
  return {
    sync,
    storage,
    bodies,
    request,
    activity,
    setRows: (value: ActivityInterval[]) => {
      intervals = value;
    },
    setExcluded: () => {
      settings = { ...settings, excludedDomains: ['docs.test'] };
    },
    setOffline: (value: boolean) => {
      offline = value;
    },
    setUnlimited: () => {
      settings = { ...settings, retentionDays: 0 };
    },
  };
}
describe('Work Buddy browser activity sync', () => {
  it('retains IDs produced by the real tracker and reports safe rejection details for the failing day', async () => {
    const actual = splitActivity(
      { id: '7e8c0022-b616-4594-ae70-23e1a47da248', since: at, page: row, session: 'test' },
      at + 2000,
    )[0]!;
    expect(cleanCloudRows([actual], DEFAULT_TRACKER, 'browser', 'pc')[0]?.id).toBe(actual.id);
    expect(actual.id).toContain(':');
    const h = setup();
    await h.sync.configure({
      enabled: true,
      siteUrl: 'https://test.convex.site',
      deviceId: 'pc',
      writeKey: 'w'.repeat(32),
    });
    const rejected = new WorkBuddySync(
      h.activity,
      async () =>
        new Response(
          JSON.stringify({ error: 'Invalid activity day', detail: 'Invalid activity record' }),
          { status: 400 },
        ),
    );
    await rejected.sync(true);
    const status = await rejected.status();
    expect(status.error).toContain(row.day);
    expect(status.error).toContain('Invalid activity record');
    expect(status.error).not.toContain('w'.repeat(32));
  });
  it('imports connection settings without retaining the read key', () => {
    const result = parseWorkBuddyConnection(
      'WORK_BUDDY_SITE_URL=https://test.convex.site\nWORK_BUDDY_WRITE_KEY=' +
        'w'.repeat(32) +
        '\nWORK_BUDDY_READ_KEY=reader-secret\nWORK_BUDDY_SOURCE_ID=pc',
    );
    expect(result.deviceId).toBe('pc');
    expect(JSON.stringify(result)).not.toContain('reader-secret');
  });
  it('cleans addresses and applies current exclusions before upload', () => {
    const rows = cleanCloudRows([row], DEFAULT_TRACKER, 'browser', 'pc');
    expect(rows[0]?.url).toBe('https://docs.test/work');
    expect(rows[0]?.projectName).toBe('Work Buddy');
    expect(
      cleanCloudRows(
        [row],
        { ...DEFAULT_TRACKER, excludedDomains: ['docs.test'] },
        'browser',
        'pc',
      ),
    ).toEqual([]);
    expect(
      cleanCloudRows([row], { ...DEFAULT_TRACKER, urlMode: 'domain' }, 'browser', 'pc')[0]?.title,
    ).toBe('docs.test');
  });
  it('keeps credentials out of status; refuses non-Convex origins', async () => {
    const h = setup();
    await expect(
      h.sync.configure({
        enabled: true,
        siteUrl: 'https://evil.test',
        deviceId: 'pc',
        writeKey: 'w'.repeat(32),
      }),
    ).rejects.toThrow();
    await h.sync.configure({
      enabled: true,
      siteUrl: 'https://test.convex.site',
      deviceId: 'pc',
      writeKey: 'w'.repeat(32),
    });
    expect(JSON.stringify(await h.sync.status())).not.toContain('w'.repeat(32));
  });
  it('preserves browser source identity across restart and does not reupload unchanged days', async () => {
    const h = setup();
    await h.sync.configure({
      enabled: true,
      siteUrl: 'https://test.convex.site',
      deviceId: 'pc',
      writeKey: 'w'.repeat(32),
    });
    await h.sync.sync(true);
    const source = (await h.sync.status()).sourceId;
    await h.sync.sync(true);
    expect(h.bodies).toHaveLength(1);
    const restarted = new WorkBuddySync(h.activity, h.request);
    expect((await restarted.status()).sourceId).toBe(source);
    await restarted.sync(true);
    expect(h.bodies).toHaveLength(1);
  });
  it('publishes empty replacements for deleted days and privacy exclusions', async () => {
    const h = setup();
    await h.sync.configure({
      enabled: true,
      siteUrl: 'https://test.convex.site',
      deviceId: 'pc',
      writeKey: 'w'.repeat(32),
    });
    await h.sync.sync(true);
    h.setExcluded();
    await h.sync.sync(true);
    expect(h.bodies[1]?.records).toEqual([]);
    h.setRows([]);
    await h.sync.sync(true);
    expect(h.bodies).toHaveLength(2);
  });
  it('retries failed snapshots without losing the locally stored data', async () => {
    const h = setup();
    await h.sync.configure({
      enabled: true,
      siteUrl: 'https://test.convex.site',
      deviceId: 'pc',
      writeKey: 'w'.repeat(32),
    });
    h.setOffline(true);
    await h.sync.sync(true);
    expect((await h.sync.status()).error).toBe('offline');
    h.setOffline(false);
    await h.sync.sync(true);
    expect(h.bodies).toHaveLength(1);
    expect((await h.sync.status()).error).toBeNull();
  });
  it('does not upload when disabled and caps unlimited local retention at 90 cloud days', async () => {
    const h = setup();
    h.setUnlimited();
    await h.sync.sync(true);
    expect(h.bodies).toHaveLength(0);
    await h.sync.configure({
      enabled: true,
      siteUrl: 'https://test.convex.site',
      deviceId: 'pc',
      writeKey: 'w'.repeat(32),
    });
    await h.sync.sync(true);
    expect(h.bodies[0]?.retentionDays).toBe(90);
  });
});

it('uses a stable captured folder ID when no explicit browser project was selected', () => {
  const clean = cleanCloudRows(
    [{ ...row, projectId: undefined, folderId: 'stable-folder' }],
    DEFAULT_TRACKER,
    'browser',
    'pc',
  );
  expect(clean[0]?.browserProjectId).toBe('stable-folder');
});
it('shares labels and revisioned project links without exposing its key', async () => {
  const h = setup();
  await h.sync.configure({
    enabled: true,
    siteUrl: 'https://test.convex.site',
    deviceId: 'pc',
    writeKey: 'w'.repeat(32),
  });
  const connection = await h.sync.status(),
    requests: Array<{ path: string; body: unknown }> = [];
  const registry = {
    deviceId: 'pc',
    workProjects: [{ id: 'work', name: 'Client', archived: false }],
    browserProjects: [
      { id: 'folder', sourceId: connection.sourceId, name: 'Research', archived: false },
    ],
    links: [],
    updatedAt: Date.now(),
  };
  const sync = new WorkBuddySync(
    h.activity,
    async (url, options) => {
      requests.push({
        path: String(url),
        body: options?.body ? JSON.parse(options.body as string) : null,
      });
      return new Response(JSON.stringify(options?.method === 'GET' ? registry : { ok: true }));
    },
    async () => [{ id: 'folder', name: 'Research', archived: false }],
  );
  expect((await sync.projects()).workProjects[0]?.id).toBe('work');
  await sync.linkProject({ browserProjectId: 'folder', projectId: 'work', expectedRevision: 0 });
  expect(requests.find((r) => r.path.endsWith('/project-link'))?.body).toMatchObject({
    browserSourceId: connection.sourceId,
    expectedRevision: 0,
    projectId: 'work',
  });
  expect(JSON.stringify(await sync.projects(false))).not.toContain('w'.repeat(32));
  expect(JSON.stringify(requests)).not.toContain(row.url);
});
describe('Work Buddy sync resilience', () => {
  const yesterday = localDay(at - 86400000);
  const early: ActivityInterval = {
    ...row,
    id: 'early-day',
    visitId: 'early',
    day: yesterday,
    start: at - 86400000,
    end: at - 86400000 + 2000,
  };
  const accept = (body: { sourceId: string; day: string }) =>
    new Response(JSON.stringify({ sourceId: body.sourceId, day: body.day, syncedAt: Date.now() }));
  async function connect(h: ReturnType<typeof setup>) {
    await h.sync.configure({
      enabled: true,
      siteUrl: 'https://test.convex.site',
      deviceId: 'pc',
      writeKey: 'w'.repeat(32),
    });
  }
  it('continues with later days after a permanently rejected day and resends it only once it changes', async () => {
    const h = setup();
    await connect(h);
    h.setRows([early, { ...row }]);
    const bodies: Array<{ day: string; sourceId: string }> = [];
    const sync = new WorkBuddySync(h.activity, async (_url, options) => {
      const body = JSON.parse(options!.body as string);
      bodies.push(body);
      return body.day === yesterday
        ? new Response(JSON.stringify({ error: 'Invalid activity day' }), { status: 400 })
        : accept(body);
    });
    await sync.sync(true);
    expect(bodies.map((b) => b.day)).toEqual([yesterday, row.day]);
    const status = await sync.status();
    expect(status.error).toContain(yesterday);
    expect(status.syncedDays).toBe(1);
    expect(status.rejectedDays).toBe(1);
    expect(status.lastSyncedAt).toBeNull();
    await sync.sync(true);
    expect(bodies).toHaveLength(2);
    h.setRows([early, { ...early, id: 'early-day-2', visitId: 'early-2' }, { ...row }]);
    await sync.sync(true);
    expect(bodies.map((b) => b.day)).toEqual([yesterday, row.day, yesterday]);
  });
  it('stops the whole run when the write key is rejected', async () => {
    const h = setup();
    await connect(h);
    h.setRows([early, { ...row }]);
    let calls = 0;
    const sync = new WorkBuddySync(h.activity, async () => {
      calls++;
      return new Response('', { status: 401 });
    });
    await sync.sync(true);
    expect(calls).toBe(1);
    const status = await sync.status();
    expect(status.error).toBe('Work Buddy write key was rejected');
    expect(status.rejectedDays).toBe(0);
  });
  it('resync waits for the in-flight upload and then uploads the current data once', async () => {
    const h = setup();
    await connect(h);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const bodies: Array<{ day: string; sourceId: string; records: unknown[] }> = [];
    const sync = new WorkBuddySync(h.activity, async (_url, options) => {
      const body = JSON.parse(options!.body as string);
      bodies.push(body);
      if (bodies.length === 1) await gate;
      return accept(body);
    });
    const first = sync.sync(true);
    await vi.waitFor(() => expect(bodies).toHaveLength(1));
    h.setExcluded();
    const second = sync.resync();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(bodies).toHaveLength(1);
    release();
    await first;
    await second;
    expect(bodies).toHaveLength(2);
    expect(bodies[1]?.records).toEqual([]);
    expect((await sync.status()).error).toBeNull();
  });
  it('keeps a connection change made while an upload was running', async () => {
    const h = setup();
    await connect(h);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let calls = 0;
    const sync = new WorkBuddySync(h.activity, async (_url, options) => {
      const body = JSON.parse(options!.body as string);
      if (calls++ === 0) await gate;
      return accept(body);
    });
    const run = sync.sync(true);
    await vi.waitFor(() => expect(calls).toBe(1));
    const key = 'workBuddyActivityConnection';
    h.storage[key] = { ...(h.storage[key] as object), enabled: false };
    release();
    await run;
    const stored = h.storage[key] as { enabled: boolean; digests: Record<string, string> };
    expect(stored.enabled).toBe(false);
    expect(Object.keys(stored.digests)).toEqual([row.day]);
  });
  it('re-sends the folder catalog only when it changes', async () => {
    const h = setup();
    await connect(h);
    let catalog = [{ id: 'folder', name: 'Research', archived: false }];
    const puts: string[] = [];
    const sync = new WorkBuddySync(
      h.activity,
      async (url, options) => {
        if (options?.method === 'PUT' && String(url).endsWith('/work-buddy/projects'))
          puts.push(options.body as string);
        return new Response(
          JSON.stringify(
            options?.method === 'GET'
              ? { deviceId: 'pc', workProjects: [], browserProjects: [], links: [], updatedAt: 1 }
              : { ok: true },
          ),
        );
      },
      async () => catalog,
    );
    await sync.projects();
    await sync.projects();
    expect(puts).toHaveLength(1);
    catalog = [{ id: 'folder', name: 'Renamed', archived: false }];
    await sync.projects();
    expect(puts).toHaveLength(2);
    expect(puts[1]).toContain('Renamed');
  });
  it('sends timezone fields and keeps a day pending when the server reports a stale upload', async () => {
    const h = setup();
    await connect(h);
    let stale = true;
    const bodies: Array<Record<string, unknown>> = [];
    const sync = new WorkBuddySync(h.activity, async (_url, options) => {
      const body = JSON.parse(options!.body as string);
      bodies.push(body);
      return new Response(
        JSON.stringify({
          sourceId: body.sourceId,
          day: body.day,
          syncedAt: Date.now(),
          accepted: !stale,
          ...(stale ? { reason: 'stale' } : {}),
        }),
      );
    });
    await sync.sync(true);
    expect(typeof bodies[0]?.tzOffsetMinutes).toBe('number');
    expect((await sync.status()).error).toContain('newer upload');
    stale = false;
    await sync.sync(true);
    expect(bodies).toHaveLength(2);
    expect((await sync.status()).error).toBeNull();
    await sync.sync(true);
    expect(bodies).toHaveLength(2);
  });
  it('re-sends a folder catalog that the server reported as stale', async () => {
    const h = setup();
    await connect(h);
    let stale = true;
    const puts: string[] = [];
    const sync = new WorkBuddySync(
      h.activity,
      async (url, options) => {
        if (options?.method === 'PUT' && String(url).endsWith('/work-buddy/projects'))
          puts.push(options.body as string);
        return new Response(
          JSON.stringify(
            options?.method === 'GET'
              ? { deviceId: 'pc', workProjects: [], browserProjects: [], links: [], updatedAt: 1 }
              : { ok: true, accepted: !stale },
          ),
        );
      },
      async () => [{ id: 'folder', name: 'Research', archived: false }],
    );
    await sync.projects();
    stale = false;
    await sync.projects();
    await sync.projects();
    expect(puts).toHaveLength(2);
  });
});

describe('local delivery to Work Buddy on this PC', () => {
  const localUrl = 'http://127.0.0.1:49837';
  const key = 'k'.repeat(43);
  type Seen = { url: string; method: string; headers: Record<string, string>; body: any };
  const bridge =
    (seen: Seen[], deviceId = 'pc'): typeof fetch =>
    async (url, options) => {
      const u = String(url);
      const body = options?.body ? JSON.parse(options.body as string) : null;
      seen.push({
        url: u,
        method: options?.method ?? 'GET',
        headers: (options?.headers ?? {}) as Record<string, string>,
        body,
      });
      if (u === `${localUrl}/activity/pair`)
        return new Response(JSON.stringify({ deviceId, sourceId: 'desktop' }));
      if (u === `${localUrl}/activity`)
        return new Response(
          JSON.stringify({ day: body.day, records: body.records.length, receivedAt: Date.now() }),
        );
      return new Response(
        JSON.stringify({ sourceId: body.sourceId, day: body.day, syncedAt: Date.now() }),
      );
    };
  it('pairs over the bridge, delivers changed days with the access key and throttles the cloud backup', async () => {
    const h = setup();
    const seen: Seen[] = [];
    const sync = new WorkBuddySync(h.activity, bridge(seen));
    await expect(sync.configureLocal({ enabled: true, accessKey: 'short' })).rejects.toThrow();
    const status = await sync.configureLocal({ enabled: true, accessKey: key });
    expect(status.deviceId).toBe('pc');
    expect(status.local.enabled).toBe(true);
    expect(status.local.hasKey).toBe(true);
    expect(JSON.stringify(status)).not.toContain(key);
    await sync.sync();
    const local = () => seen.filter((r) => r.url === `${localUrl}/activity`);
    expect(local()).toHaveLength(1);
    expect(local()[0]?.headers['X-Work-Buddy-Key']).toBe(key);
    expect(local()[0]?.body.deviceId).toBe('pc');
    expect(local()[0]?.body.kind).toBe('browser');
    expect(local()[0]?.body.records[0]?.url).toBe('https://docs.test/work');
    expect(seen.filter((r) => r.url.includes('convex'))).toHaveLength(0);
    await sync.sync();
    expect(local()).toHaveLength(1);
    expect((await sync.status()).local.lastDeliveredAt).not.toBeNull();
    await sync.configure({
      enabled: true,
      siteUrl: 'https://test.convex.site',
      deviceId: 'pc',
      writeKey: 'w'.repeat(32),
    });
    const cloud = () => seen.filter((r) => r.url.startsWith('https://test.convex.site/work-buddy/activity'));
    await sync.sync();
    expect(cloud()).toHaveLength(1);
    h.setExcluded();
    await sync.sync();
    expect(local()).toHaveLength(2);
    expect(local()[1]?.body.records).toEqual([]);
    expect(cloud()).toHaveLength(1);
    await sync.sync(true);
    expect(cloud()).toHaveLength(2);
    const after = await sync.status();
    expect(after.cloudIntervalMinutes).toBe(60);
    expect(after.local.error).toBeNull();
  });
  it('refuses a paired PC ID that differs from the cloud connection and reports a closed Work Buddy', async () => {
    const h = setup();
    await h.sync.configure({
      enabled: true,
      siteUrl: 'https://test.convex.site',
      deviceId: 'pc',
      writeKey: 'w'.repeat(32),
    });
    const other = new WorkBuddySync(h.activity, bridge([], 'other-pc'));
    await expect(other.configureLocal({ enabled: true, accessKey: key })).rejects.toThrow(
      /paired as other-pc/,
    );
    const stored = h.storage.workBuddyActivityConnection as Record<string, unknown>;
    h.storage.workBuddyActivityConnection = {
      ...stored,
      enabled: false,
      local: { enabled: true, accessKey: key, digests: {}, lastDeliveredAt: null, error: null },
    };
    const closed = new WorkBuddySync(h.activity, async (url) => {
      if (String(url).startsWith(localUrl)) throw Error('ECONNREFUSED');
      return new Response('{}');
    });
    await closed.sync();
    expect((await closed.status()).local.error).toBe('Work Buddy is not running on this PC');
    expect((await closed.status()).local.deliveredDays).toBe(0);
  });
});
