import { describe, expect, it, vi } from 'vitest';
import {
  activeRest,
  isOpen,
  WORKDAY_KEY,
  WORKDAY_SETTINGS_KEY,
  workedMs,
  type WorkdayStore,
} from '../core/workday';
import {
  WORKDAY_ALARM,
  WORKDAY_AWAY_KEY,
  WORKDAY_REST_ALARM,
  WorkdayService,
} from '../core/workday-service';

const MINUTE = 60000;
/** A Wednesday. */
const at = (hours: number, minutes = 0) => new Date(2026, 7, 26, hours, minutes).getTime();
const DAY = '2026-08-26';

function setup(settings: Record<string, unknown> = {}, allowed = true) {
  let now = at(8);
  const stored: Record<string, unknown> = {
    [WORKDAY_SETTINGS_KEY]: { enabled: true, startTime: '08:00', endTime: '16:00', ...settings },
  };
  const session: Record<string, unknown> = {};
  const area = (data: Record<string, unknown>) => ({
    get: async (key: string) => (key in data ? { [key]: data[key] } : {}),
    set: async (next: Record<string, unknown>) => void Object.assign(data, structuredClone(next)),
    remove: async (key: string) => void delete data[key],
  });
  const set = new Map<string, unknown>();
  const alarms = {
    get: vi.fn(async (name: string) => set.get(name)),
    create: vi.fn(async (name: string, info: unknown) => void set.set(name, info)),
    clear: vi.fn(async (name: string) => set.delete(name)),
  };
  const notifications = { create: vi.fn(async () => ''), clear: vi.fn(async () => true) };
  const play = vi.fn();
  const api = {
    storage: { local: area(stored), session: area(session) },
    alarms,
    permissions: { contains: async () => allowed },
    notifications,
  };
  const service = new WorkdayService(api as never, () => now, play);
  const day = () => (stored[WORKDAY_KEY] as WorkdayStore).days[DAY]!;
  const shown = () => notifications.create.mock.calls.map((call) => (call as unknown[])[0]);
  return { service, stored, set, notifications, play, day, shown, at: (value: number) => (now = value) };
}

describe('WorkdayService', () => {
  it('asks to start the day, once, with a sound', async () => {
    const { service, shown, play, set } = setup();
    await service.tick();
    await service.tick();
    expect(shown()).toEqual(['workday:start']);
    expect(play).toHaveBeenCalledTimes(1);
    expect(set.get(WORKDAY_ALARM)).toEqual({ periodInMinutes: 1 });
  });
  it('stays silent and unscheduled while turned off', async () => {
    const { service, shown, set, play } = setup({ enabled: false });
    await service.tick();
    expect(shown()).toEqual([]);
    expect(play).not.toHaveBeenCalled();
    expect(set.size).toBe(0);
  });
  it('starts the day from the reminder and clears it', async () => {
    const { service, day, notifications } = setup();
    await service.tick();
    await service.button('workday:start', 0);
    expect(isOpen(day())).toBe(true);
    expect(notifications.clear).toHaveBeenCalledWith('workday:start');
  });
  it('offers a break, starts it from the button and rings when it is over', async () => {
    const { service, day, shown, play, set, at: go } = setup({ lunch: { enabled: false } });
    await service.command({ type: 'workdayStart' });
    go(at(8, 55));
    await service.tick();
    expect(shown()).toEqual(['workday:break']);
    await service.button('workday:break', 0);
    expect(activeRest(day())?.type).toBe('break');
    expect(set.get(WORKDAY_REST_ALARM)).toEqual({ when: at(9) });
    go(at(9));
    await service.tick();
    expect(shown()).toEqual(['workday:break', 'workday:rest']);
    // It keeps ringing every tick without stacking notifications.
    go(at(9, 1));
    await service.tick();
    expect(shown()).toHaveLength(2);
    expect(play).toHaveBeenCalledTimes(3);
    await service.button('workday:rest', 1);
    go(at(9, 2));
    await service.tick();
    expect(play).toHaveBeenCalledTimes(3);
    await service.button('workday:rest', 0);
    expect(activeRest(day())).toBeUndefined();
    expect(set.has(WORKDAY_REST_ALARM)).toBe(false);
  });
  it('starts the break by itself when asked to', async () => {
    const { service, day, shown, at: go } = setup({
      lunch: { enabled: false },
      breaks: { autoStart: true },
    });
    await service.command({ type: 'workdayStart' });
    go(at(8, 55));
    await service.tick();
    expect(shown()).toEqual([]);
    expect(activeRest(day())?.type).toBe('break');
  });
  it('marks reminders shown without the notification permission', async () => {
    const { service, shown, play } = setup({}, false);
    await service.tick();
    await service.tick();
    expect(shown()).toEqual([]);
    expect(play).toHaveBeenCalledTimes(1);
  });
  it('asks about a long time away and applies the answer', async () => {
    const { service, stored, day, shown, at: go } = setup({
      lunch: { enabled: false },
      breaks: { enabled: false },
    });
    await service.command({ type: 'workdayStart' });
    go(at(9));
    await service.idle('idle');
    go(at(9, 5));
    await service.idle('active');
    expect(stored[WORKDAY_AWAY_KEY]).toBeUndefined();
    go(at(10));
    await service.idle('locked');
    go(at(10, 30));
    await service.idle('active');
    expect(stored[WORKDAY_AWAY_KEY]).toEqual({ from: at(10), to: at(10, 30) });
    expect(shown()).toEqual(['workday:away']);
    await service.button('workday:away', 0);
    expect(stored[WORKDAY_AWAY_KEY]).toBeUndefined();
    expect(workedMs(day(), at(11))).toBe(150 * MINUTE);
  });
  it('closes a forgotten day at midnight on the next tick', async () => {
    const { service, day, at: go } = setup();
    await service.command({ type: 'workdayStart' });
    go(new Date(2026, 7, 27, 7, 0).getTime());
    await service.tick();
    expect(day().sessions[0]!.end).toBe(new Date(2026, 7, 27).getTime());
  });
});
