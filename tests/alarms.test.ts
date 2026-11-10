import { describe, expect, it, vi } from 'vitest';
import { ensureAlarms } from '../lib/alarms';

function fakeAlarms(existing: Record<string, number>) {
  const alarms = new Map(Object.entries(existing).map(([name, periodInMinutes]) => [name, { name, periodInMinutes, scheduledTime: 0 }]));
  const create = vi.fn(async (name: string, info: { periodInMinutes: number }) => {
    alarms.set(name, { name, periodInMinutes: info.periodInMinutes, scheduledTime: 0 });
  });
  const get = vi.fn(async (name: string) => alarms.get(name));
  return { api: { get, create } as unknown as Parameters<typeof ensureAlarms>[0], create, alarms };
}

describe('ensureAlarms', () => {
  it('creates a missing alarm', async () => {
    const { api, create } = fakeAlarms({});
    await ensureAlarms(api, { reconcile: 1 });
    expect(create).toHaveBeenCalledWith('reconcile', { periodInMinutes: 1 });
  });
  it('keeps an existing alarm with the same period, so its timer is not reset', async () => {
    const { api, create } = fakeAlarms({ 'auto-sleep': 5 });
    await ensureAlarms(api, { 'auto-sleep': 5 });
    expect(create).not.toHaveBeenCalled();
  });
  it('re-creates an alarm whose period changed', async () => {
    const { api, create, alarms } = fakeAlarms({ 'stale-tabs': 30 });
    await ensureAlarms(api, { 'stale-tabs': 60 });
    expect(create).toHaveBeenCalledWith('stale-tabs', { periodInMinutes: 60 });
    expect(alarms.get('stale-tabs')?.periodInMinutes).toBe(60);
  });
});
