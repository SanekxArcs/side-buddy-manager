import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILD_VERSION, PROTOCOL_VERSION } from '../shared/protocol';
import {
  consumeSelfCreated,
  markSelfCreated,
  ownSelfCreatedStore,
  requestSelfCreated,
  resetSelfCreatedForTests,
  storeSelfCreated,
} from '../lib/bookmarks/self-created';

const KEY = 'nestedBookmarkSelfCreated';
let data: Record<string, unknown>;
/** Optional async gaps inside get/set, to let unserialized read-modify-writes interleave. */
let delay = { get: 0, set: 0 };
const pause = (ms: number) => (ms ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

beforeEach(() => {
  data = {};
  delay = { get: 0, set: 0 };
  resetSelfCreatedForTests();
  vi.stubGlobal('browser', {
    storage: {
      session: {
        get: async (key: string) => {
          const value = key in data ? { [key]: structuredClone(data[key]) } : {};
          await pause(delay.get);
          return value;
        },
        set: async (items: Record<string, unknown>) => {
          await pause(delay.set);
          Object.assign(data, structuredClone(items));
        },
      },
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('auto-sort bypass marks', () => {
  it('bypasses each repeated URL once', async () => {
    await storeSelfCreated(['u', 'u']);
    expect(await consumeSelfCreated('u')).toBe(true);
    expect(await consumeSelfCreated('u')).toBe(true);
    expect(await consumeSelfCreated('u')).toBe(false);
  });
  it('ignores marks older than 30 seconds', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    await storeSelfCreated(['u']);
    vi.setSystemTime(1_000_000 + 30_001);
    expect(await consumeSelfCreated('u')).toBe(false);
  });
  it('consumes a mark stored in the old single-timestamp format once', async () => {
    data[KEY] = { u: Date.now() };
    expect(await consumeSelfCreated('u')).toBe(true);
    expect(await consumeSelfCreated('u')).toBe(false);
  });
  it('loses no mark when marks and consumes interleave', async () => {
    delay = { get: 5, set: 1 };
    const results = await Promise.all([
      storeSelfCreated(['u', 'u']),
      consumeSelfCreated('u'),
      storeSelfCreated(['v']),
      consumeSelfCreated('w'),
      storeSelfCreated(['u']),
    ]);
    expect(results[1]).toBe(true);
    expect(results[3]).toBe(false);
    expect(Object.fromEntries(Object.entries(data[KEY] as Record<string, number[]>).map(([k, v]) => [k, v.length])))
      .toEqual({ u: 2, v: 1 });
    expect(await Promise.all([consumeSelfCreated('u'), consumeSelfCreated('v'), consumeSelfCreated('u'), consumeSelfCreated('u')]))
      .toEqual([true, true, true, false]);
  });
  it('keeps the queue running after a failed storage write', async () => {
    const session = (browser as unknown as { storage: { session: { set: unknown } } }).storage.session;
    const set = session.set;
    session.set = async () => { throw Error('quota'); };
    await expect(storeSelfCreated(['u'])).rejects.toThrow('quota');
    session.set = set;
    await storeSelfCreated(['u']);
    expect(await consumeSelfCreated('u')).toBe(true);
  });
});

describe('marking from a panel', () => {
  function stubWorker() {
    const order: string[] = [];
    const sendMessage = vi.fn(async (message: { channel: string; command: { type: string; urls?: string[] } }): Promise<unknown> => {
      if (message.command.type === 'handshake')
        return { ok: true, value: { version: BUILD_VERSION, protocol: PROTOCOL_VERSION } };
      await pause(5);
      order.push('acked');
      return { ok: true, value: null };
    });
    vi.stubGlobal('chrome', { runtime: { sendMessage, reload: vi.fn() }, storage: { local: { get: async () => ({}), set: async () => {} } } });
    return { sendMessage, order };
  }
  it('sends the URLs to the worker and waits for its acknowledgement', async () => {
    const { sendMessage, order } = stubWorker();
    await markSelfCreated(['u', 'u']).then(() => order.push('resolved'));
    expect(sendMessage).toHaveBeenLastCalledWith({
      channel: 'nested-tabs',
      command: { type: 'bookmarksMarkSelfCreated', urls: ['u', 'u'] },
    });
    expect(order).toEqual(['acked', 'resolved']);
    // The panel never touches the session store itself.
    expect(data).toEqual({});
  });
  it('fails when the worker cannot store the marks', async () => {
    const { sendMessage } = stubWorker();
    sendMessage.mockImplementation(async (message) =>
      message.command.type === 'handshake'
        ? { ok: true, value: { version: BUILD_VERSION, protocol: PROTOCOL_VERSION } }
        : { ok: false, error: 'nope' },
    );
    await expect(requestSelfCreated(['u'])).rejects.toThrow('nope');
  });
  it('splits more than 10,000 URLs into chunks the worker accepts and waits for each', async () => {
    const { sendMessage, order } = stubWorker();
    const urls = Array.from({ length: 10_001 }, (_, i) => `u${i}`);
    await requestSelfCreated(urls).then(() => order.push('resolved'));
    const marks = sendMessage.mock.calls
      .map(([message]) => message.command)
      .filter((command) => command.type === 'bookmarksMarkSelfCreated');
    expect(marks.map((command) => command.urls)).toEqual([urls.slice(0, 10_000), ['u10000']]);
    expect(order).toEqual(['acked', 'acked', 'resolved']);
  });
  it('sends nothing for an empty list', async () => {
    const { sendMessage } = stubWorker();
    await requestSelfCreated([]);
    expect(sendMessage).not.toHaveBeenCalled();
  });
  it('writes directly inside the worker instead of messaging itself', async () => {
    const { sendMessage } = stubWorker();
    ownSelfCreatedStore();
    await markSelfCreated(['u']);
    expect(sendMessage).not.toHaveBeenCalled();
    expect(await consumeSelfCreated('u')).toBe(true);
  });
});
