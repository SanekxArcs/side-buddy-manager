import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { consumeSelfCreated, markSelfCreated } from '../lib/bookmarks/bookmarks';

const KEY = 'nestedBookmarkSelfCreated';
let data: Record<string, unknown>;

beforeEach(() => {
  data = {};
  vi.stubGlobal('browser', {
    storage: {
      session: {
        get: async (key: string) => (key in data ? { [key]: structuredClone(data[key]) } : {}),
        set: async (items: Record<string, unknown>) => { Object.assign(data, structuredClone(items)); },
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
    await markSelfCreated(['u', 'u']);
    expect(await consumeSelfCreated('u')).toBe(true);
    expect(await consumeSelfCreated('u')).toBe(true);
    expect(await consumeSelfCreated('u')).toBe(false);
  });
  it('ignores marks older than 30 seconds', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    await markSelfCreated(['u']);
    vi.setSystemTime(1_000_000 + 30_001);
    expect(await consumeSelfCreated('u')).toBe(false);
  });
  it('consumes a mark stored in the old single-timestamp format once', async () => {
    data[KEY] = { u: Date.now() };
    expect(await consumeSelfCreated('u')).toBe(true);
    expect(await consumeSelfCreated('u')).toBe(false);
  });
});
