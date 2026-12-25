import { describe, expect, it, vi } from 'vitest';
import {
  activeRest,
  isOpen,
  OUTSIDE,
  WORKDAY_KEY,
  WORKDAY_SETTINGS_KEY,
  workedMs,
  type TrackedSpan,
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

function setup(
  settings: Record<string, unknown> = {},
  allowed = true,
  tracked?: (day: string) => Promise<TrackedSpan[] | undefined>,
) {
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
  const service = new WorkdayService(api as never, () => now, play, tracked);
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

describe('hours per project of a day whose times changed', () => {
  const HOUR = 60 * MINUTE;
  const nextMorning = new Date(2026, 7, 27, 7, 0).getTime();
  const sum = (projects: Record<string, number> = {}) =>
    Object.values(projects).reduce((total, ms) => total + ms, 0);
  const alpha = (start: number, end: number): TrackedSpan[] => [
    { start, end, name: 'Alpha', chosen: false },
  ];
  /** `rows` is what the tracker answers for the day; tests change it as they go. */
  const tracking = (rows: TrackedSpan[] | undefined) => {
    const tracker = { rows };
    const tracked = vi.fn(async (day: string) => (day === DAY ? tracker.rows : []));
    return { tracker, tracked, ...setup({}, true, tracked) };
  };
  /** A finished past day, as stored. */
  const past = (projects: Record<string, number>): WorkdayStore => ({
    version: 1,
    days: {
      [DAY]: {
        day: DAY,
        sessions: [{ start: at(8), end: at(16) }],
        rests: [],
        plan: { work: 480, lunch: 30, breaks: 45 },
        projects,
      },
    },
    marks: {},
  });
  const edit = { type: 'workdaySetDay', day: DAY, start: at(9), end: at(17), lunch: 30 } as const;

  it('follow a past day that is edited', async () => {
    const { service, day, at: go } = tracking(alpha(at(9), at(12)));
    await service.command({ type: 'workdayStart' });
    go(new Date(2026, 7, 26, 23, 55).getTime());
    await service.rollup(true);
    go(nextMorning);
    await service.tick();
    await service.command(edit);
    await vi.waitFor(() => expect(day().projectsStale).toBeUndefined());
    expect(sum(day().projects)).toBe(7.5 * HOUR);
    expect(day().projects!.Alpha).toBe(3 * HOUR);
  });
  it('follow a day closed at midnight', async () => {
    const { service, day, at: go } = tracking(alpha(at(9), at(12)));
    await service.command({ type: 'workdayStart' });
    go(at(17));
    await service.rollup(true);
    expect(sum(day().projects)).toBe(9 * HOUR);
    go(nextMorning);
    await service.tick();
    await service.rollup();
    expect(workedMs(day(), nextMorning)).toBe(16 * HOUR);
    expect(day().projects).toEqual({ Alpha: 3 * HOUR, [OUTSIDE]: 13 * HOUR });
  });
  it('follow today at once when it is edited after its end', async () => {
    const { service, day, at: go } = tracking(alpha(at(9), at(12)));
    await service.command({ type: 'workdayStart' });
    go(at(18));
    await service.command({ type: 'workdayEnd' });
    await vi.waitFor(() => expect(sum(day().projects)).toBe(10 * HOUR));
    await service.command(edit);
    await vi.waitFor(() => expect(sum(day().projects)).toBe(7.5 * HOUR));
  });
  it('stay as they were when the tracker has forgotten the day', async () => {
    const { service, stored, day, tracked, at: go } = tracking([]);
    // Far older than the week the rollup looks back at.
    go(new Date(2026, 10, 1, 9).getTime());
    stored[WORKDAY_KEY] = past({ Alpha: 6 * HOUR, [OUTSIDE]: 2 * HOUR });
    await service.command(edit);
    await vi.waitFor(() => expect(day().projectsStale).toBeUndefined());
    expect(tracked).toHaveBeenCalledWith(DAY);
    expect(day().projects).toEqual({ Alpha: 6 * HOUR, [OUTSIDE]: 2 * HOUR });
  });
  it('are counted again without records when all of it was outside the browser', async () => {
    const { service, stored, day, at: go } = tracking([]);
    go(nextMorning);
    stored[WORKDAY_KEY] = past({ [OUTSIDE]: 8 * HOUR });
    await service.command(edit);
    await vi.waitFor(() => expect(day().projectsStale).toBeUndefined());
    expect(day().projects).toEqual({ [OUTSIDE]: 7.5 * HOUR });
  });
  it('wait for a tracker that cannot answer yet', async () => {
    const { service, stored, day, tracker, tracked, at: go } = tracking(undefined);
    go(nextMorning);
    stored[WORKDAY_KEY] = past({ Alpha: 8 * HOUR });
    await service.command(edit);
    await service.rollup(true);
    expect(tracked).toHaveBeenCalledWith(DAY);
    expect(day().projectsStale).toBe(true);
    expect(day().projects).toEqual({ Alpha: 8 * HOUR });
    tracker.rows = alpha(at(9), at(17));
    await service.rollup(true);
    expect(day().projectsStale).toBeUndefined();
    expect(day().projects).toEqual({ Alpha: 7.5 * HOUR });
  });
  it('are counted for the other days when one cannot be read', async () => {
    const { service, stored, day, tracked, at: go } = tracking([]);
    const now = new Date(2026, 7, 27, 12).getTime();
    const TODAY = '2026-08-27';
    go(now);
    const store = past({ Alpha: 8 * HOUR });
    store.days[DAY]!.projectsStale = true;
    store.days[TODAY] = {
      ...store.days[DAY]!,
      day: TODAY,
      sessions: [{ start: now - 3 * HOUR }],
      projects: undefined,
      projectsStale: undefined,
    };
    stored[WORKDAY_KEY] = store;
    const broken = new Error('unreadable');
    tracked.mockImplementation(async (d) => {
      if (d === DAY) throw broken;
      return alpha(now - 2 * HOUR, now);
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await service.rollup(true);
      expect(error).toHaveBeenCalledWith('Work day:', broken);
    } finally {
      error.mockRestore();
    }
    expect((stored[WORKDAY_KEY] as WorkdayStore).days[TODAY]!.projects).toEqual({
      Alpha: 2 * HOUR,
      [OUTSIDE]: HOUR,
    });
    expect(day().projectsStale).toBe(true);
    expect(day().projects).toEqual({ Alpha: 8 * HOUR });
    tracked.mockImplementation(async () => alpha(at(8), at(12)));
    await service.rollup(true);
    expect(day().projectsStale).toBeUndefined();
    expect(day().projects).toEqual({ Alpha: 4 * HOUR, [OUTSIDE]: 4 * HOUR });
  });
  it('are not asked for again once they match', async () => {
    const { service, stored, day, tracked, at: go } = tracking(alpha(at(9), at(17)));
    go(nextMorning);
    stored[WORKDAY_KEY] = past({ Alpha: 7.5 * HOUR });
    await service.command(edit);
    await vi.waitFor(() => expect(day().projectsStale).toBeUndefined());
    tracked.mockClear();
    await service.rollup(true);
    expect(tracked).not.toHaveBeenCalled();
  });
  it('of an imported day nobody edited are left alone', async () => {
    const { service, stored, tracked, at: go } = tracking(alpha(at(9), at(10)));
    go(nextMorning);
    // Imported projects may overlap or leave gaps, so they need not add up to the time worked.
    stored[WORKDAY_KEY] = past({ Alpha: 5 * HOUR });
    await service.tick();
    await service.rollup(true);
    expect(tracked).not.toHaveBeenCalled();
    expect((stored[WORKDAY_KEY] as WorkdayStore).days).toEqual(past({ Alpha: 5 * HOUR }).days);
  });
});
