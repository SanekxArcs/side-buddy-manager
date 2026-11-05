import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../core/engine';
import { getNode, type State } from '../core/model';
import { ActivityDatabase } from '../db/activity';
import { ActivityService } from '../core/activity-service';
import { DEFAULT_TRACKER, localDay } from '../core/activity';
import { harness } from './helpers';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('write amplification', () => {
  it('reveals the active tab without saving the library or re-reading Chrome when nothing changed', async () => {
    const h = harness();
    h.addTab(1, 'https://docs.test/a');
    const e = new Engine(h.api, h.repo);
    const s = (await e.execute({ type: 'read' })) as State;
    const nodeId = s.bindings[0]!.nodeId;
    const saves = vi.spyOn(h.repo, 'save');
    const queries = h.mocks.tabs.query.mock.calls.length;
    const revealed = (await e.execute({ type: 'reveal', id: nodeId })) as State;
    expect(revealed.focusRequest?.id).toBe(nodeId);
    expect(saves).not.toHaveBeenCalled();
    expect(h.mocks.tabs.query.mock.calls.length).toBe(queries);
    // Reveal still writes when it had to expand a folder on the way.
    const folder = (await e.execute({ type: 'create', kind: 'folder', title: 'F' })) as State;
    const folderId = folder.nodes.find((n) => n.title === 'F')!.id;
    await e.execute({ type: 'move', id: nodeId, parentId: folderId });
    await e.execute({ type: 'edit', id: folderId, expanded: false });
    saves.mockClear();
    const opened = (await e.execute({ type: 'reveal', id: nodeId })) as State;
    expect(getNode(opened, folderId).expanded).toBe(true);
    expect(saves).toHaveBeenCalledTimes(1);
  });
});

describe('partial failures', () => {
  it('keeps an undo entry when a bulk close fails after the first tab', async () => {
    const h = harness();
    h.addTab(1, 'https://one.test');
    h.addTab(2, 'https://two.test');
    const e = new Engine(h.api, h.repo);
    const s = (await e.execute({ type: 'read' })) as State;
    const ids = s.bindings.map((b) => b.nodeId);
    const history = s.history?.length ?? 0;
    h.mocks.tabs.remove.mockImplementationOnce(async (id: number) => {
      const index = h.tabs.findIndex((t) => t.id === id);
      h.tabs.splice(index, 1);
    });
    h.mocks.tabs.remove.mockImplementationOnce(async () => {
      throw new Error('Tabs cannot be edited right now');
    });
    await expect(e.execute({ type: 'bulk', ids, action: 'close' })).rejects.toThrow(
      'Tabs cannot be edited',
    );
    const after = (await e.execute({ type: 'read' })) as State;
    // The first tab was closed and saved; the second is still live.
    expect(after.bindings.some((b) => b.nodeId === ids[0])).toBe(false);
    expect(after.bindings.some((b) => b.nodeId === ids[1])).toBe(true);
    expect(getNode(after, ids[0]!).home).toBeDefined();
    expect(after.history).toHaveLength(history + 1);
    const undone = (await e.execute({ type: 'undo' })) as State;
    expect(getNode(undone, ids[0]!).home).toBeUndefined();
  });
  it('reports a full browser storage in plain words', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    vi.spyOn(h.repo, 'save').mockRejectedValueOnce(
      Object.assign(new Error('QuotaExceededError Failed'), { name: 'QuotaExceededError' }),
    );
    await expect(e.execute({ type: 'create', kind: 'folder', title: 'Big' })).rejects.toThrow(
      /storage is full/i,
    );
  });
});

describe('recovery across a service-worker restart', () => {
  it('rebinds a late-restored tab on the same site after the worker restarted mid-window', async () => {
    const h = harness();
    const tab = h.addTab(1, 'https://mail.google.com/mail/u/0/#inbox', 1, -1, true);
    let e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    const nodeId = before.bindings[0]!.nodeId;
    // Extension update: new session, and Chrome has not restored the tab yet.
    delete h.session.sessionId;
    h.tabs.splice(0, 1);
    e = new Engine(h.api, h.repo);
    const fresh = (await e.execute({ type: 'read' })) as State;
    expect(fresh.recoveryIds).toContain(nodeId);
    expect(fresh.recoveryBindings?.map((b) => b.nodeId)).toEqual([nodeId]);
    expect(h.persisted().recoveryBindings).toHaveLength(1);
    // The worker is killed and restarted inside the recovery window; the tab comes back
    // with an address that moved on, so only the same-site fallback can reclaim it.
    h.tabs.push({ ...tab, url: 'https://mail.google.com/mail/u/0/#inbox/FMfcg', index: 0 });
    e = new Engine(h.api, h.repo);
    const restored = (await e.execute({ type: 'read' })) as State;
    expect(restored.bindings[0]!.nodeId).toBe(nodeId);
    expect(restored.nodes.filter((n) => n.type === 'tab')).toHaveLength(1);
  });
  it('drops the stored recovery positions once the window has passed', async () => {
    const h = harness();
    h.addTab(1, 'https://docs.test');
    let e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    delete h.session.sessionId;
    e = new Engine(h.api, h.repo);
    const fresh = (await e.execute({ type: 'read' })) as State;
    expect(fresh.recoveryBindings).toHaveLength(1);
    const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 130000);
    try {
      e = new Engine(h.api, h.repo);
      const after = (await e.execute({ type: 'reconcile' })) as State;
      expect(after.recoveryBindings).toBeUndefined();
    } finally {
      later.mockRestore();
    }
  });
});

describe('tracker reads', () => {
  it('extends the open visit without querying Chrome and writes nothing while idle', async () => {
    const h = harness();
    const t = h.addTab(1, 'https://docs.example.com/page');
    t.active = true;
    const engine = new Engine(h.api, h.repo);
    const db = new ActivityDatabase('stability-' + crypto.randomUUID());
    const queryState = vi.fn(async () => 'active');
    vi.stubGlobal('chrome', {
      ...h.api,
      idle: { queryState, setDetectionInterval: vi.fn() },
      windows: {
        ...h.api.windows,
        getLastFocused: async () => ({ id: 1, focused: true, incognito: false }),
      },
      tabs: { ...h.api.tabs, query: async () => h.tabs.filter((t) => t.active) },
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
    const start = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
    try {
      await service.capture(start);
      expect(queryState).toHaveBeenCalledTimes(1);
      const day = localDay(start);
      // A poll a moment later neither observes Chrome nor writes an interval.
      clock.mockReturnValue(start + 3000);
      const early = (await service.command({ type: 'trackerRead', day })) as { rows: unknown[] };
      expect(queryState).toHaveBeenCalledTimes(1);
      expect(early.rows).toHaveLength(0);
      // Half a minute later the open visit is extended, still without observing.
      clock.mockReturnValue(start + 30000);
      const later = (await service.command({ type: 'trackerRead', day })) as {
        rows: Array<{ end: number; start: number }>;
        current: unknown;
      };
      expect(queryState).toHaveBeenCalledTimes(1);
      expect(later.rows).toHaveLength(1);
      expect(later.rows[0]!.end - later.rows[0]!.start).toBe(30000);
      expect(later.current).not.toBeNull();
      // With no open visit, a read never writes.
      await service.command({
        type: 'trackerSettings',
        settings: { ...DEFAULT_TRACKER, enabled: false, privacyReviewed: true },
      });
      const writes = vi.spyOn(db.meta, 'put');
      clock.mockReturnValue(start + 90000);
      await service.command({ type: 'trackerRead', day });
      expect(writes).not.toHaveBeenCalled();
    } finally {
      clock.mockRestore();
      await db.delete();
    }
  });
});
