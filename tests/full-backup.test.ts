import 'fake-indexeddb/auto';
import { defaultHabitView } from '../core/habit-view';
import { z } from 'zod';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../core/engine';
import { ActivityService } from '../core/activity-service';
import { ActivityDatabase } from '../db/activity';
import { TransferDatabase } from '../db/transfers';
import { FullBackupService, restoredTree } from '../core/full-backup-service';
import {
  fullBackupSchema,
  parseFullBackup,
  portableLibrary,
  TRANSFER_CHARS,
  type FullBackup,
  type BackupPreferences,
} from '../core/full-backup-format';
import { DEFAULT_TRACKER } from '../core/activity';
import {
  INBOX,
  initialState,
  makeNode,
  MANUAL_SNAPSHOT_LIMIT,
  PREFERENCE_KEYS,
  type State,
} from '../core/model';
import { harness } from './helpers';

const preferences: BackupPreferences = {
  theme: 'beige',
  language: 'uk',
  workspace: 'inbox',
  trackerDay: '2026-10-21',
  archiveExpanded: { folder: true },
};
function fixture(): z.infer<typeof fullBackupSchema> {
  const s = initialState(),
    folder = {
      ...makeNode('folder', 'Проєкт', 'inbox'),
      id: 'folder',
      notes: 'Нотатки',
      icon: '📁',
      pinGrid: { columns: 4, rows: 3 },
      favorite: true,
    };
  const tab = {
    ...makeNode('tab', 'Вкладка', folder.id),
    id: 'tab',
    url: 'https://example.com/path?all=yes#part',
    home: { url: 'https://example.com/home', title: 'Home', pinned: true, at: 123 },
    status: 'Робота',
    customTitle: 'Власна назва',
    icon: '⭐',
    essential: true,
    archived: true,
    pinOrder: 7,
    pinTile: { x: 0, y: 0, w: 2, h: 1 },
  };
  s.nodes.push(folder, tab);
  s.statuses = [{ id: 'status', name: 'Робота', color: 'blue' }];
  s.rules = [
    {
      id: 'rule',
      folderId: folder.id,
      kind: 'domain',
      pattern: 'example.com',
      enabled: true,
      priority: 1,
    },
  ];
  const snapshot = {
    id: 'snap',
    title: 'Знімок теки',
    at: Date.now(),
    workspaceId: folder.id,
    nodes: structuredClone([folder, tab]),
    rules: s.rules,
    liveNodeIds: ['tab'],
  };
  s.snapshots = [snapshot, { ...snapshot, id: 'auto', automatic: true }];
  s.history = [{ ...snapshot, id: 'undo' }];
  s.redo = [{ ...snapshot, id: 'redo' }];
  s.trash = [{ id: 'trash', at: Date.now(), node: { ...tab, id: 'deleted' } }];
  s.backupOpenTabs = [
    { nodeId: 'tab', window: 'original-window', index: 2, pinned: true, active: true },
  ];
  return {
    kind: 'nested-tabs-full-backup',
    formatVersion: 3,
    appVersion: '0.7.8',
    createdAt: Date.now(),
    includesApiKey: true,
    preferences,
    settings: {
      ai: { apiKey: 'fixture-secret-never-real', model: 'fixture-model' },
      models: [{ id: 'fixture-model', name: 'Fixture' }],
    },
    access: { bookmarks: true, gemini: true },
    library: portableLibrary(s),
    activity: {
      settings: { ...DEFAULT_TRACKER, retentionDays: 0 },
      rules: [
        { id: 'time', name: 'Робота', kind: 'domain', pattern: 'example.com', enabled: true },
      ],
      intervals: [
        {
          id: 'interval',
          visitId: 'visit',
          tabId: 100,
          url: tab.url,
          title: tab.title,
          domain: 'example.com',
          workspace: 'Inbox',
          folder: 'Проєкт',
          day: '2026-10-21',
          start: 1000,
          end: 6000,
          timezone: 'Europe/Warsaw',
        },
      ],
      summaries: [
        {
          day: '2026-10-21',
          generatedAt: 7000,
          model: 'fixture-model',
          summary: 'Підсумок',
          highlights: ['Все'],
          suggestions: ['Далі'],
        },
      ],
      hops: [
        {
          id: 'backup-hop',
          day: '2026-10-21',
          at: 1000,
          kind: 'link',
          from: {
            tabId: 99,
            url: 'https://from.example/',
            title: 'Звідки',
            domain: 'from.example',
            workspace: 'Inbox',
          },
          to: {
            tabId: 100,
            url: tab.url,
            title: tab.title,
            domain: 'example.com',
            workspace: 'Inbox',
          },
          gap: 500,
        },
      ],
      ambient: [
        {
          id: 'backup-ambient',
          visitId: 'visit-audio',
          tabId: 101,
          url: 'https://music.example/',
          title: 'Музика',
          domain: 'music.example',
          workspace: 'Inbox',
          folder: 'Inbox',
          day: '2026-10-21',
          start: 2000,
          end: 5000,
          timezone: 'Europe/Warsaw',
          reason: 'audio',
        },
      ],
    },
  };
}
/** The same backup as written by builds before format 3: no path or background rows. */
function fixtureV2(): FullBackup {
  const data = fixture(),
    { hops: _hops, ambient: _ambient, ...activity } = data.activity;
  return { ...data, formatVersion: 2, activity };
}
const localEnd = {
  tabId: 1,
  url: 'https://a.test/',
  title: 'A',
  domain: 'a.test',
  workspace: 'Inbox',
};
async function seedPaths(db: ActivityDatabase) {
  await db.hops.put({
    id: 'hop',
    day: '2026-10-21',
    at: 1,
    kind: 'link',
    from: null,
    to: localEnd,
  });
  await db.ambient.put({
    ...fixture().activity.intervals[0]!,
    id: 'ambient',
    reason: 'audio',
  });
}
it('exports tabs without transient close prompts', () => {
  const s = initialState();
  s.nodes.push({
    ...makeNode('tab', 'Pending', 'inbox'),
    id: 'pending-tab',
    url: 'https://example.com/',
    pending: true,
  });
  const nodes = portableLibrary(s).nodes;
  expect(nodes.find((n) => n.id === 'pending-tab')?.pending).toBe(false);
  expect(nodes.find((n) => n.id === 'inbox')?.pending).toBeUndefined();
});
it('round-trips independent recap language, coverage, home consent and stable project IDs', () => {
  const data = fixture();
  data.settings.ai!.recapLanguage = 'uk';
  data.activity.settings.activeProjectId = 'folder';
  Object.assign(data.activity.intervals[0]!, {
    folderId: 'folder',
    projectId: 'folder',
    project: 'Inbox / Проєкт',
  });
  Object.assign(data.activity.summaries[0]!, {
    language: 'uk',
    inputDigest: 'abc123',
    inputThrough: 6000,
    inputTotalMs: 5000,
  });
  data.library.nodes.find((n) => n.id === 'tab')!.home!.allowTemporary = true;
  expect(parseFullBackup(JSON.stringify(data))).toEqual(data);
});
it('keeps every current tree preference on restore', () => {
  const current = initialState();
  const values: Record<string, unknown> = {
    foldersFirst: true,
    archiveAfterDays: 17,
    sleepAfterMinutes: 33,
    staleTabDays: 9,
    agentGroups: false,
    agentCloseAfterMinutes: 44,
    switchToExisting: true,
    preventDuplicates: false,
    closeBlankTabs: false,
    closedInChrome: 'all',
    nestByOpener: false,
    groupFromPins: false,
    showWorkspacePicker: false,
    startWorkspace: 'inbox',
    followAcrossWorkspaces: true,
    newTabsToCurrent: false,
    showCloseButton: true,
  };
  for (const key of PREFERENCE_KEYS) {
    expect(values, key).toHaveProperty(key);
    (current as unknown as Record<string, unknown>)[key] = values[key];
  }
  const tree = restoredTree(fixture(), current);
  for (const key of PREFERENCE_KEYS) expect(tree[key], key).toEqual(values[key]);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe('full portable backup', () => {
  it('round-trips every portable field including folder snapshots, history, tracker and credentials', () => {
    const data = fixture();
    expect(parseFullBackup(JSON.stringify(data))).toEqual(data);
    expect(restoredTree(data, initialState()).snapshots).toEqual(data.library.snapshots);
  });
  it.each([
    'cycle',
    'foreign-open',
    'duplicate-activity',
    'key-flag',
    'unknown-field',
    'missing-inbox',
    'v3-without-hops',
    'v2-with-hops',
    'duplicate-hop',
    'unknown-hop-field',
    'bad-ambient-reason',
  ])('rejects %s before restoration', (kind) => {
    const data = fixture();
    if (kind === 'cycle') data.library.nodes[1]!.parentId = 'folder';
    if (kind === 'foreign-open') data.library.openTabs[0]!.nodeId = 'missing';
    if (kind === 'duplicate-activity') data.activity.intervals.push(data.activity.intervals[0]!);
    if (kind === 'key-flag') data.includesApiKey = false;
    if (kind === 'unknown-field') Object.assign(data.settings.ai!, { unrecognized: true });
    if (kind === 'v3-without-hops') Object.assign(data.activity, { hops: undefined });
    if (kind === 'v2-with-hops') Object.assign(data, { formatVersion: 2 });
    if (kind === 'duplicate-hop') data.activity.hops!.push(data.activity.hops![0]!);
    if (kind === 'unknown-hop-field') Object.assign(data.activity.hops![0]!, { extra: 1 });
    if (kind === 'bad-ambient-reason')
      Object.assign(data.activity.ambient![0]!, { reason: 'muted' });
    if (kind === 'missing-inbox') {
      data.library.nodes[0]!.id = 'other';
      data.library.nodes[1]!.parentId = 'other';
    }
    expect(() => parseFullBackup(JSON.stringify(data))).toThrow();
  });
  async function setup() {
    const h = harness(),
      engine = new Engine(h.api, h.repo);
    const stored: Record<string, unknown> = {
      nestedAI: { apiKey: 'local-before', model: 'before' },
      unrelated: 'preserve',
    };
    const local = {
      get: vi.fn(async (keys: string | string[] | null) =>
        Object.fromEntries(
          (keys === null ? Object.keys(stored) : typeof keys === 'string' ? [keys] : keys)
            .filter((k) => k in stored)
            .map((k) => [k, structuredClone(stored[k])]),
        ),
      ),
      set: vi.fn(async (next: object) => {
        Object.assign(stored, structuredClone(next));
      }),
      remove: vi.fn(async (keys: string | string[]) => {
        for (const k of typeof keys === 'string' ? [keys] : keys) delete stored[k];
      }),
    };
    vi.stubGlobal('chrome', {
      ...h.api,
      storage: { ...h.api.storage, local },
      idle: { setDetectionInterval: vi.fn() },
      permissions: { contains: async () => true },
    });
    const activity = new ActivityService(
      engine,
      new ActivityDatabase('backup-activity-' + crypto.randomUUID()),
    );
    await activity.initialize();
    const transfer = new TransferDatabase('backup-transfer-' + crypto.randomUUID()),
      service = new FullBackupService(engine, activity, h.repo, transfer);
    return { h, engine, activity, transfer, service, stored, local };
  }
  async function upload(service: FullBackupService, data: FullBackup) {
    const text = JSON.stringify(data),
      parts = Math.ceil(text.length / TRANSFER_CHARS);
    const { id } = (await service.command({
      type: 'fullBackupUpload',
      parts,
      chars: text.length,
    })) as { id: string };
    for (let index = 0; index < parts; index++)
      await service.command({
        type: 'fullBackupUploadChunk',
        id,
        index,
        text: text.slice(index * TRANSFER_CHARS, (index + 1) * TRANSFER_CHARS),
      });
    return id;
  }
  it('previews without replacing data, restores all stores, exports chunks and survives a fresh service', async () => {
    const x = await setup(),
      data = fixture();
    // More than two transport chunks, including non-ASCII data.
    for (let i = 0; i < 22; i++)
      data.library.nodes.push({
        ...data.library.nodes[2]!,
        id: 'large-' + i,
        icon: 'data:image/png;base64,' + 'A'.repeat(65000),
        notes: '🙂Україна',
      });
    const id = await upload(x.service, data);
    await expect(
      x.service.command({
        type: 'fullBackupRestore',
        id,
        confirmed: true,
        currentPreferences: preferences,
      }),
    ).rejects.toThrow('Review');
    const before = x.h.persisted();
    expect(await x.service.command({ type: 'fullBackupPreview', id })).toMatchObject({
      intervals: 1,
      summaries: 1,
      hasApiKey: true,
      tabs: 23,
    });
    expect(x.h.persisted()).toEqual(before);
    await x.service.command({
      type: 'fullBackupRestore',
      id,
      confirmed: true,
      currentPreferences: preferences,
    });
    expect(x.stored.nestedAI).toEqual(data.settings.ai);
    expect(x.stored.unrelated).toBe('preserve');
    expect(x.h.persisted()).toMatchObject({
      snapshots: data.library.snapshots,
      history: data.library.history,
      redo: data.library.redo,
      trash: data.library.trash,
    });
    await x.activity.withBackup(async (actual) => {
      expect(actual).toEqual(data.activity);
    });
    expect(await x.transfer.journal.count()).toBe(0);
    await expect(
      x.service.command({
        type: 'fullBackupRestore',
        id,
        confirmed: true,
        currentPreferences: preferences,
      }),
    ).rejects.toThrow('expired');
    const restarted = new FullBackupService(
      new Engine(x.h.api, x.h.repo),
      x.activity,
      x.h.repo,
      x.transfer,
    );
    const result = (await restarted.command({
      type: 'fullBackupExport',
      includeApiKey: true,
      preferences,
    })) as { id: string; parts: number };
    expect(result.parts).toBeGreaterThan(2);
    const chunks: string[] = [];
    for (let index = 0; index < result.parts; index++)
      chunks.push(
        (await restarted.command({ type: 'fullBackupChunk', id: result.id, index })) as string,
      );
    const exported = parseFullBackup(chunks.join(''));
    expect(exported.formatVersion).toBe(3);
    expect(exported.library).toEqual(data.library);
    expect(exported.activity).toEqual(data.activity);
    expect(exported.activity.hops).toHaveLength(1);
    expect(exported.activity.ambient).toHaveLength(1);
    expect(exported.settings).toEqual(data.settings);
    const keyless = (await restarted.command({
      type: 'fullBackupExport',
      includeApiKey: false,
      preferences,
    })) as { id: string; parts: number };
    const keylessChunks = [];
    for (let index = 0; index < keyless.parts; index++)
      keylessChunks.push(
        await restarted.command({ type: 'fullBackupChunk', id: keyless.id, index }),
      );
    expect(parseFullBackup(keylessChunks.join('')).settings.ai?.apiKey).toBeUndefined();
  });
  it('carries tasks, their pictures and task settings; older files leave tasks alone', async () => {
    const x = await setup(),
      data = fixture();
    const task = {
      id: 'task',
      kind: 'task' as const,
      title: 'Звіт',
      icon: 'img:pic',
      createdAt: 1,
      updatedAt: 1,
    };
    data.tasks = {
      enabled: true,
      place: 'before',
      voiceLanguage: 'uk',
      rows: 12,
      snooze: 1440,
      store: { version: 1, tasks: [task] },
      habitView: {
        ...defaultHabitView(),
        layout: 'grid',
        categories: [{ name: 'Дім', icon: '🏠' }],
      },
      icons: { pic: { data: 'data:image/webp;base64,AA', at: 1 } },
    };
    x.stored.sideBuddyTasks = { version: 1, tasks: [{ ...task, id: 'local', title: 'Local' }] };
    x.stored['taskIcon:stale'] = { data: 'x', at: 1 };
    const id = await upload(x.service, data);
    expect(await x.service.command({ type: 'fullBackupPreview', id })).toMatchObject({ tasks: 1 });
    await x.service.command({
      type: 'fullBackupRestore',
      id,
      confirmed: true,
      currentPreferences: preferences,
    });
    expect(x.stored.sideBuddyTasks).toEqual(data.tasks.store);
    expect(x.stored.tasksEnabled).toBe(true);
    expect(x.stored.tasksInTree).toBe('before');
    expect(x.stored.taskVoiceLanguage).toBe('uk');
    expect(x.stored.tasksInTreeRows).toBe(12);
    expect(x.stored.taskSnoozeMinutes).toBe(1440);
    expect(x.stored.habitView).toEqual(data.tasks.habitView);
    expect(x.stored['taskIcon:pic']).toEqual(data.tasks.icons.pic);
    expect(x.stored['taskIcon:stale']).toBeUndefined();
    // Exported again, the unused picture stays behind and the used one travels.
    x.stored['taskIcon:unused'] = { data: 'y', at: 1 };
    const out = (await x.service.command({
      type: 'fullBackupExport',
      includeApiKey: true,
      preferences,
    })) as { id: string; parts: number };
    let text = '';
    for (let index = 0; index < out.parts; index++)
      text += (await x.service.command({ type: 'fullBackupChunk', id: out.id, index })) as string;
    expect(parseFullBackup(text).tasks).toEqual(data.tasks);
    // A file written before tasks existed has no `tasks`: this device keeps its own.
    const old = fixture();
    delete old.tasks;
    const oldId = await upload(x.service, old);
    await x.service.command({ type: 'fullBackupPreview', id: oldId });
    await x.service.command({
      type: 'fullBackupRestore',
      id: oldId,
      confirmed: true,
      currentPreferences: preferences,
    });
    expect(x.stored.sideBuddyTasks).toEqual(data.tasks.store);
    expect(x.stored['taskIcon:pic']).toEqual(data.tasks.icons.pic);
    expect(x.stored.tasksEnabled).toBe(true);
    expect(x.stored.habitView).toEqual(data.tasks.habitView);
  });
  it('rolls back library, tracker and credentials on a storage failure', async () => {
    const x = await setup(),
      data = fixture(),
      id = await upload(x.service, data);
    await x.service.command({ type: 'fullBackupPreview', id });
    const before = x.h.persisted();
    x.local.set.mockRejectedValueOnce(Error('fixture storage failure'));
    await expect(
      x.service.command({
        type: 'fullBackupRestore',
        id,
        confirmed: true,
        currentPreferences: preferences,
      }),
    ).rejects.toThrow('fixture storage failure');
    expect(x.h.persisted().nodes).toEqual(before.nodes);
    expect(x.stored.nestedAI).toEqual({ apiKey: 'local-before', model: 'before' });
    expect(await x.activity.db.intervals.count()).toBe(0);
    expect(await x.transfer.journal.count()).toBe(0);
  });
  it('recovers an interrupted cross-store restore before processing new commands', async () => {
    const x = await setup(),
      data = fixture(),
      oldTree = x.h.persisted();
    await x.transfer.journal.put({
      id: 'restore',
      tree: oldTree,
      activity: { ...data.activity, intervals: [], summaries: [] },
      settings: { nestedAI: { apiKey: 'before-crash', model: 'old' } },
      preferences,
    });
    await x.activity.replaceBackup(data.activity);
    x.stored.nestedAI = data.settings.ai;
    await x.service.recover();
    expect(x.stored.nestedAI).toEqual({ apiKey: 'before-crash', model: 'old' });
    expect(x.stored.nestedPendingPreferences).toMatchObject({ preferences });
    expect(await x.activity.db.intervals.count()).toBe(0);
    expect(x.h.persisted().nodes).toEqual(oldTree.nodes);
    expect(await x.transfer.journal.count()).toBe(0);
  });
  it('rolls back all stores if the library commit fails', async () => {
    const x = await setup(),
      data = fixture(),
      id = await upload(x.service, data);
    await x.service.command({ type: 'fullBackupPreview', id });
    await x.engine.execute({ type: 'reconcile' });
    await seedPaths(x.activity.db);
    const save = x.h.repo.save.bind(x.h.repo);
    vi.spyOn(x.h.repo, 'save')
      .mockRejectedValueOnce(Error('fixture disk failure'))
      .mockImplementation(save);
    await expect(
      x.service.command({
        type: 'fullBackupRestore',
        id,
        confirmed: true,
        currentPreferences: preferences,
      }),
    ).rejects.toThrow('fixture disk failure');
    expect(x.h.persisted().nodes).toHaveLength(1);
    expect(x.stored.nestedAI).toEqual({ apiKey: 'local-before', model: 'before' });
    expect(await x.activity.db.intervals.count()).toBe(0);
    // The rollback snapshot carries the local paths, so the format 3 rows are undone too.
    expect((await x.activity.db.hops.toArray()).map((r) => r.id)).toEqual(['hop']);
    expect((await x.activity.db.ambient.toArray()).map((r) => r.id)).toEqual(['ambient']);
  });
  it('replaces path hops and background intervals with those of a format 3 backup', async () => {
    const x = await setup(),
      data = fixture();
    await seedPaths(x.activity.db);
    const id = await upload(x.service, data);
    await x.service.command({ type: 'fullBackupPreview', id });
    await x.service.command({
      type: 'fullBackupRestore',
      id,
      confirmed: true,
      currentPreferences: preferences,
    });
    expect(await x.activity.db.hops.toArray()).toEqual(data.activity.hops);
    expect(await x.activity.db.ambient.toArray()).toEqual(data.activity.ambient);
  });
  it('recovers previous path hops from the restore journal', async () => {
    const x = await setup(),
      data = fixture();
    await seedPaths(x.activity.db);
    const old = await x.activity.withBackup(async (activity) => activity);
    expect(old.hops).toHaveLength(1);
    await x.transfer.journal.put({
      id: 'restore',
      tree: x.h.persisted(),
      activity: old,
      settings: {},
      preferences,
    });
    await x.activity.replaceBackup(data.activity);
    expect((await x.activity.db.hops.toArray()).map((r) => r.id)).toEqual(['backup-hop']);
    await x.service.recover();
    expect((await x.activity.db.hops.toArray()).map((r) => r.id)).toEqual(['hop']);
    expect((await x.activity.db.ambient.toArray()).map((r) => r.id)).toEqual(['ambient']);
  });
  it('exports a library holding every manual and automatic snapshot the engine keeps', async () => {
    const x = await setup();
    let s = (await x.engine.execute({ type: 'read' })) as State;
    for (let i = 0; i < MANUAL_SNAPSHOT_LIMIT; i++)
      await x.engine.execute({ type: 'snapshot', id: INBOX, title: 'Manual ' + i });
    for (let i = 0; i < 3; i++) {
      await x.engine.execute({ type: 'create', kind: 'folder', title: 'Change ' + i });
      s = (await x.engine.execute({ type: 'autoSnapshot' })) as State;
    }
    expect(s.snapshots).toHaveLength(MANUAL_SNAPSHOT_LIMIT + 3);
    expect(fullBackupSchema.shape.library.safeParse(portableLibrary(s)).success).toBe(true);
    await expect(
      x.service.command({ type: 'fullBackupExport', includeApiKey: false, preferences }),
    ).resolves.toMatchObject({ parts: expect.any(Number) });
  });
  it('keeps path hops and background intervals through a format 2 restore and its rollback', async () => {
    const x = await setup();
    await seedPaths(x.activity.db);
    await x.activity.replaceBackup(fixtureV2().activity);
    expect(await x.activity.db.hops.count()).toBe(1);
    expect(await x.activity.db.ambient.count()).toBe(1);
    const failing = await upload(x.service, fixtureV2());
    await x.service.command({ type: 'fullBackupPreview', id: failing });
    const save = x.h.repo.save.bind(x.h.repo);
    vi.spyOn(x.h.repo, 'save')
      .mockRejectedValueOnce(Error('fixture disk failure'))
      .mockImplementation(save);
    await expect(
      x.service.command({
        type: 'fullBackupRestore',
        id: failing,
        confirmed: true,
        currentPreferences: preferences,
      }),
    ).rejects.toThrow('fixture disk failure');
    expect(await x.activity.db.hops.count()).toBe(1);
    expect(await x.activity.db.ambient.count()).toBe(1);
    // A successful format 2 restore still imports everything else and leaves the paths alone.
    const data = fixtureV2(),
      id = await upload(x.service, data);
    expect(parseFullBackup(JSON.stringify(data))).toEqual(data);
    await x.service.command({ type: 'fullBackupPreview', id });
    await x.service.command({
      type: 'fullBackupRestore',
      id,
      confirmed: true,
      currentPreferences: preferences,
    });
    expect((await x.activity.db.intervals.toArray()).map((r) => r.id)).toEqual(['interval']);
    expect((await x.activity.db.hops.toArray()).map((r) => r.id)).toEqual(['hop']);
    expect((await x.activity.db.ambient.toArray()).map((r) => r.id)).toEqual(['ambient']);
  });
  it('blocks further writes if rollback fails and retains its recovery journal', async () => {
    const x = await setup(),
      id = await upload(x.service, fixture());
    await x.service.command({ type: 'fullBackupPreview', id });
    x.local.set
      .mockRejectedValueOnce(Error('restore failure'))
      .mockRejectedValueOnce(Error('rollback failure'));
    await expect(
      x.service.command({
        type: 'fullBackupRestore',
        id,
        confirmed: true,
        currentPreferences: preferences,
      }),
    ).rejects.toThrow('interrupted');
    expect(await x.transfer.journal.count()).toBe(1);
    await expect(
      x.engine.execute({ type: 'create', kind: 'workspace', title: 'Blocked' }),
    ).rejects.toThrow('recover');
    await expect(x.activity.capture()).rejects.toThrow('recover');
  });
  it('expires abandoned chunks containing credentials', async () => {
    const x = await setup(),
      id = await upload(x.service, fixture());
    await x.transfer.jobs.update(id, { at: Date.now() - 61 * 60000 });
    await expect(x.service.command({ type: 'fullBackupPreview', id })).rejects.toThrow('expired');
    expect(await x.transfer.chunks.where('job').equals(id).count()).toBe(0);
  });
  it('keeps current Chrome tabs and never applies imported native identities', async () => {
    const x = await setup();
    x.h.addTab(7, 'https://current.example/');
    const current = await x.engine.execute({ type: 'reconcile' });
    if (typeof current === 'string') throw Error('state');
    const restored = restoredTree(fixture(), current);
    expect(restored.bindings).toHaveLength(1);
    expect(restored.bindings[0]?.tabId).toBe(7);
    expect(restored.nodes.find((n) => n.id === restored.bindings[0]?.nodeId)?.url).toBe(
      'https://current.example/',
    );
    expect(x.h.mocks.tabs.remove).not.toHaveBeenCalled();
  });
  it('rejects out-of-order chunks and incomplete preview without changing stores', async () => {
    const x = await setup(),
      text = JSON.stringify(fixture());
    const { id } = (await x.service.command({
      type: 'fullBackupUpload',
      parts: 1,
      chars: text.length,
    })) as { id: string };
    await expect(
      x.service.command({ type: 'fullBackupUploadChunk', id, index: 1, text }),
    ).rejects.toThrow('order');
    await expect(x.service.command({ type: 'fullBackupPreview', id })).rejects.toThrow(
      'incomplete',
    );
    expect(x.stored.nestedAI).toEqual({ apiKey: 'local-before', model: 'before' });
  });
});
