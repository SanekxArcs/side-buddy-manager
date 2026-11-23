import { describe, expect, it, vi } from 'vitest';
import { removeWorkBuddy } from '../lib/remove-work-buddy';

function fakeChrome(stored: Record<string, unknown>) {
  const data = { ...stored };
  const api = {
    alarms: { clear: vi.fn(async () => true) },
    permissions: { remove: vi.fn(async () => true) },
    storage: {
      local: {
        get: vi.fn(async () => ({ ...data })),
        remove: vi.fn(async (keys: string[]) => keys.forEach((k) => delete data[k])),
      },
    },
  };
  return { api, data };
}

describe('Work Buddy removal', () => {
  it('drops the alarm, the stored connection, its project caches and the site access', async () => {
    const { api, data } = fakeChrome({
      workBuddyActivityConnection: { siteUrl: 'https://happy-fox-1.convex.site', writeKey: 'k' },
      'workBuddyProjects:https://happy-fox-1.convex.site:pc': { projects: [] },
      nestedAI: { apiKey: 'kept' },
    });
    await removeWorkBuddy(api as never);
    expect(api.alarms.clear).toHaveBeenCalledWith('workbuddy-sync');
    expect(api.permissions.remove).toHaveBeenCalledWith({
      origins: ['https://happy-fox-1.convex.site/*'],
    });
    expect(data).toEqual({ nestedAI: { apiKey: 'kept' } });
  });
  it('leaves storage and permissions alone when Work Buddy was never set up', async () => {
    const { api, data } = fakeChrome({ nestedAI: { apiKey: 'kept' } });
    await removeWorkBuddy(api as never);
    expect(api.permissions.remove).not.toHaveBeenCalled();
    expect(api.storage.local.remove).not.toHaveBeenCalled();
    expect(data).toEqual({ nestedAI: { apiKey: 'kept' } });
  });
});
