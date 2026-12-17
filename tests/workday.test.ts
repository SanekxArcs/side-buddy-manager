import { describe, expect, it } from 'vitest';
import {
  activeRest,
  applyWorkdayCommand,
  breakInMs,
  dueReminders,
  dueRests,
  emptyWorkdayStore,
  isOpen,
  overtimeBalanceMs,
  overtimeLeftMs,
  overtimeMs,
  parseWorkdayStore,
  plannedEnd,
  projectTotals,
  readWorkdaySettings,
  restRemaining,
  restRunning,
  scheduledMinutes,
  summarizeRange,
  workedMs,
  type WorkdayCommand,
  type WorkdaySettings,
  type WorkdayStore,
} from '../core/workday';

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
/** A Wednesday. */
const at = (hours: number, minutes = 0, dayOffset = 0) =>
  new Date(2026, 7, 26 + dayOffset, hours, minutes).getTime();
const DAY = '2026-08-26';
const settings = (patch: Record<string, unknown> = {}): WorkdaySettings =>
  readWorkdaySettings({ enabled: true, startTime: '08:00', endTime: '16:00', ...patch });
/** Runs commands in order, each at its own time. */
const run = (
  steps: [number, WorkdayCommand][],
  s: WorkdaySettings = settings(),
  store: WorkdayStore = emptyWorkdayStore(),
) => steps.reduce((acc, [now, command]) => applyWorkdayCommand(acc, s, command, now), store);

describe('workday settings', () => {
  it('fills defaults and survives broken values', () => {
    const s = readWorkdaySettings({ startTime: 'late', lunch: { minutes: -4 }, sound: 7 });
    expect(s.enabled).toBe(false);
    expect(s.startTime).toBe('09:00');
    expect(s.lunch.minutes).toBe(30);
    expect(s.breaks.everyMinutes).toBe(55);
    expect(s.sound.kind).toBe('soft');
    expect(readWorkdaySettings('nonsense').days).toEqual([1, 2, 3, 4, 5]);
  });
  it('measures the scheduled day, over midnight too', () => {
    expect(scheduledMinutes(settings())).toBe(480);
    expect(scheduledMinutes(settings({ startTime: '22:00', endTime: '06:00' }))).toBe(480);
  });
});

describe('workday', () => {
  it('starts, ends and continues a day', () => {
    let store = run([[at(8), { type: 'workdayStart' }]]);
    expect(isOpen(store.days[DAY])).toBe(true);
    expect(store.days[DAY]!.plan).toEqual({ work: 480, lunch: 30, breaks: 45 });
    store = run([[at(12), { type: 'workdayEnd' }]], settings(), store);
    expect(isOpen(store.days[DAY])).toBe(false);
    expect(workedMs(store.days[DAY]!, at(13))).toBe(4 * HOUR);
    store = run([[at(13), { type: 'workdayStart' }]], settings(), store);
    expect(store.days[DAY]!.sessions).toHaveLength(2);
    // The hour off moves the planned finish, and is not work.
    expect(plannedEnd(store.days[DAY]!, at(14))).toBe(at(17));
    expect(workedMs(store.days[DAY]!, at(14))).toBe(5 * HOUR);
  });
  it('keeps the plan the day began with', () => {
    const store = run([[at(8), { type: 'workdayStart' }]]);
    const later = run([[at(9), { type: 'workdayEnd' }]], settings({ endTime: '20:00' }), store);
    expect(later.days[DAY]!.plan.work).toBe(480);
  });
  it('ends a forgotten day at midnight', () => {
    const store = run([
      [at(8), { type: 'workdayStart' }],
      [at(9), { type: 'workdayRestStart', rest: 'break' }],
      [at(9, 0, 1), { type: 'workdayStart' }],
    ]);
    const old = store.days[DAY]!;
    expect(old.sessions[0]!.end).toBe(at(0, 0, 1));
    expect(old.rests[0]!.done).toBe(true);
    expect(old.rests[0]!.intervals[0]!.end).toBe(at(0, 0, 1));
    expect(isOpen(store.days['2026-08-27'])).toBe(true);
  });
  it('moves the start only inside today and before the first break', () => {
    const store = run([
      [at(8), { type: 'workdayStart' }],
      [at(9), { type: 'workdayRestStart', rest: 'break' }],
      [at(9, 5), { type: 'workdayRestFinish' }],
    ]);
    const moved = run([[at(10), { type: 'workdayEditStart', at: at(7, 30) }]], settings(), store);
    expect(moved.days[DAY]!.sessions[0]!.start).toBe(at(7, 30));
    expect(() =>
      run([[at(10), { type: 'workdayEditStart', at: at(9, 30) }]], settings(), store),
    ).toThrow();
    expect(() =>
      run([[at(10), { type: 'workdayEditStart', at: at(23, 0, -1) }]], settings(), store),
    ).toThrow();
  });
  it('resets today', () => {
    const store = run([
      [at(8), { type: 'workdayStart' }],
      [at(9), { type: 'workdayReset' }],
    ]);
    expect(store.days[DAY]).toBeUndefined();
  });
});

describe('rests', () => {
  it('takes lunch out of the worked time', () => {
    const store = run([
      [at(8), { type: 'workdayStart' }],
      [at(12), { type: 'workdayRestStart', rest: 'lunch' }],
      [at(12, 30), { type: 'workdayRestFinish' }],
      [at(16), { type: 'workdayEnd' }],
    ]);
    expect(workedMs(store.days[DAY]!, at(17))).toBe(7.5 * HOUR);
  });
  it('pauses lunch for a call and goes on with what is left', () => {
    let store = run([
      [at(8), { type: 'workdayStart' }],
      [at(12), { type: 'workdayRestStart', rest: 'lunch' }],
      [at(12, 10), { type: 'workdayRestPause' }],
    ]);
    const paused = activeRest(store.days[DAY])!;
    expect(restRunning(paused)).toBe(false);
    expect(restRemaining(paused, at(12, 40))).toBe(20 * MINUTE);
    store = run([[at(12, 40), { type: 'workdayRestStart', rest: 'lunch' }]], settings(), store);
    expect(store.days[DAY]!.rests).toHaveLength(1);
    expect(restRunning(activeRest(store.days[DAY]))).toBe(true);
    // The call in the middle was work.
    expect(workedMs(store.days[DAY]!, at(13))).toBe(4 * HOUR + 30 * MINUTE);
  });
  it('plans a break by what the day has left', () => {
    const s = settings({ breaks: { minutes: 10, dailyMinutes: 15 } });
    const store = run(
      [
        [at(8), { type: 'workdayStart' }],
        [at(9), { type: 'workdayRestStart', rest: 'break' }],
        [at(9, 10), { type: 'workdayRestFinish' }],
        [at(10), { type: 'workdayRestStart', rest: 'break' }],
      ],
      s,
    );
    expect(store.days[DAY]!.rests.map((r) => r.planned)).toEqual([10, 5]);
  });
  it('reminds about a break after a stretch of work, once', () => {
    const s = settings();
    const store = run([[at(8), { type: 'workdayStart' }]]);
    expect(dueRests(s, store.days[DAY], at(8, 54))).toEqual([]);
    expect(breakInMs(s, store.days[DAY], at(8, 54))).toBe(MINUTE);
    expect(dueRests(s, store.days[DAY], at(8, 55))).toEqual(['break']);
    const due = dueReminders(s, store, at(8, 56));
    expect(due.map((r) => r.kind)).toEqual(['break']);
    const shown = run([[at(8, 56), { type: 'workdayShown', keys: due.map((r) => r.key) }]], s, store);
    expect(dueReminders(s, shown, at(9, 30))).toEqual([]);
  });
  it('starts the cadence again after a rest', () => {
    const s = settings();
    const store = run([
      [at(8), { type: 'workdayStart' }],
      [at(9), { type: 'workdayRestStart', rest: 'break' }],
      [at(9, 5), { type: 'workdayRestFinish' }],
    ]);
    expect(dueRests(s, store.days[DAY], at(9, 30))).toEqual([]);
    expect(dueRests(s, store.days[DAY], at(10))).toEqual(['break']);
  });
  it('a skipped break stays quiet; a skipped lunch does not silence breaks', () => {
    const s = settings({ lunch: { mode: 'clock', time: '09:00' } });
    let store = run([[at(8), { type: 'workdayStart' }]], s);
    expect(dueRests(s, store.days[DAY], at(9))).toEqual(['lunch', 'break']);
    store = run([[at(9), { type: 'workdayRestSkip', rest: 'lunch' }]], s, store);
    expect(dueRests(s, store.days[DAY], at(9))).toEqual(['break']);
    store = run([[at(9), { type: 'workdayRestSkip', rest: 'break' }]], s, store);
    expect(dueRests(s, store.days[DAY], at(11))).toEqual([]);
  });
  it('asks for lunch after the hours worked', () => {
    const s = settings({ breaks: { enabled: false } });
    const store = run([[at(8), { type: 'workdayStart' }]], s);
    expect(dueRests(s, store.days[DAY], at(11, 59))).toEqual([]);
    expect(dueRests(s, store.days[DAY], at(12))).toEqual(['lunch']);
  });
  it('rings when a rest is over until it is muted', () => {
    const s = settings();
    let store = run([
      [at(8), { type: 'workdayStart' }],
      [at(9), { type: 'workdayRestStart', rest: 'break' }],
    ]);
    expect(dueReminders(s, store, at(9, 4))).toEqual([]);
    const due = dueReminders(s, store, at(9, 5));
    expect(due).toMatchObject([{ kind: 'restDone', first: true }]);
    store = run([[at(9, 5), { type: 'workdayShown', keys: due.map((r) => r.key) }]], s, store);
    expect(dueReminders(s, store, at(9, 6))).toMatchObject([{ kind: 'restDone', first: false }]);
    store = run([[at(9, 6), { type: 'workdayRestMute', muted: true }]], s, store);
    expect(dueReminders(s, store, at(9, 7))).toEqual([]);
  });
  it('time away becomes a break or goes off the clock', () => {
    const store = run([[at(8), { type: 'workdayStart' }]]);
    const away = { type: 'workdayAway', from: at(9), to: at(9, 30) } as const;
    const asBreak = run([[at(9, 31), { ...away, as: 'break' }]], settings(), store);
    expect(workedMs(asBreak.days[DAY]!, at(10))).toBe(1.5 * HOUR);
    expect(asBreak.days[DAY]!.rests[0]).toMatchObject({ type: 'break', done: true, planned: 30 });
    const off = run([[at(9, 31), { ...away, as: 'off' }]], settings(), store);
    expect(off.days[DAY]!.sessions).toEqual([{ start: at(8), end: at(9) }, { start: at(9, 30) }]);
    expect(plannedEnd(off.days[DAY]!, at(10))).toBe(at(16, 30));
  });
});

describe('reminders', () => {
  it('asks to start on a working day inside the schedule', () => {
    const s = settings();
    const store = emptyWorkdayStore();
    expect(dueReminders(s, store, at(7, 59))).toEqual([]);
    expect(dueReminders(s, store, at(8)).map((r) => r.kind)).toEqual(['start']);
    expect(dueReminders(s, store, at(16))).toEqual([]);
    // Saturday.
    expect(dueReminders(s, store, at(9, 0, 3))).toEqual([]);
    expect(dueReminders(settings({ enabled: false }), store, at(8))).toEqual([]);
    const vacation = run([[at(7), { type: 'workdayMark', day: DAY, mark: 'vacation' }]]);
    expect(dueReminders(s, vacation, at(8))).toEqual([]);
  });
  it('asks to finish at the planned end, again after a continued day', () => {
    const s = settings({ breaks: { enabled: false }, lunch: { enabled: false } });
    let store = run([[at(8), { type: 'workdayStart' }]], s);
    expect(dueReminders(s, store, at(15, 59))).toEqual([]);
    const due = dueReminders(s, store, at(16));
    expect(due.map((r) => r.kind)).toEqual(['end']);
    store = run(
      [
        [at(16), { type: 'workdayShown', keys: due.map((r) => r.key) }],
        [at(16, 1), { type: 'workdayEnd' }],
        [at(18), { type: 'workdayStart' }],
      ],
      s,
      store,
    );
    expect(dueReminders(s, store, at(18, 1)).map((r) => r.kind)).toEqual(['end']);
  });
});

describe('overtime', () => {
  const day = (steps: [number, WorkdayCommand][], s = settings()) => run(steps, s).days[DAY]!;
  it('counts work after the planned finish', () => {
    const d = day([
      [at(8), { type: 'workdayStart' }],
      [at(17), { type: 'workdayEnd' }],
    ]);
    expect(overtimeMs(d, at(18))).toBe(HOUR);
  });
  it('a late start moves the finish', () => {
    const d = day([
      [at(10), { type: 'workdayStart' }],
      [at(17), { type: 'workdayEnd' }],
    ]);
    expect(overtimeMs(d, at(18))).toBe(0);
  });
  it('only lunch above its allowance makes the day longer', () => {
    const d = day([
      [at(8), { type: 'workdayStart' }],
      [at(12), { type: 'workdayRestStart', rest: 'lunch' }],
      [at(13, 45), { type: 'workdayRestFinish' }],
      [at(17, 15), { type: 'workdayEnd' }],
    ]);
    expect(plannedEnd(d, at(18))).toBe(at(17, 15));
    expect(overtimeMs(d, at(18))).toBe(0);
  });
  it('a break at the end of the day is not overtime', () => {
    const d = day([
      [at(8), { type: 'workdayStart' }],
      [at(16), { type: 'workdayRestStart', rest: 'break' }],
      [at(19), { type: 'workdayEnd' }],
    ]);
    expect(overtimeMs(d, at(20))).toBe(0);
  });
  it('a session after the planned finish counts only its own work', () => {
    const d = day([
      [at(8), { type: 'workdayStart' }],
      [at(16), { type: 'workdayEnd' }],
      [at(20), { type: 'workdayStart' }],
      [at(21), { type: 'workdayEnd' }],
    ]);
    expect(overtimeMs(d, at(22))).toBe(HOUR);
  });
  it('a short morning and a short evening give none', () => {
    const d = day([
      [at(8), { type: 'workdayStart' }],
      [at(9), { type: 'workdayEnd' }],
      [at(20), { type: 'workdayStart' }],
      [at(21), { type: 'workdayEnd' }],
    ]);
    expect(overtimeMs(d, at(22))).toBe(0);
  });

  /** Three finished days with 1 h, 2 h and 30 min of overtime. */
  const three = () =>
    run([
      [at(8, 0, -2), { type: 'workdayStart' }],
      [at(17, 0, -2), { type: 'workdayEnd' }],
      [at(8, 0, -1), { type: 'workdayStart' }],
      [at(18, 0, -1), { type: 'workdayEnd' }],
      [at(8), { type: 'workdayStart' }],
      [at(16, 30), { type: 'workdayEnd' }],
    ]);
  const left = (store: WorkdayStore) =>
    Object.keys(store.days)
      .sort()
      .map((key) => overtimeLeftMs(store.days[key]!, at(20)) / MINUTE);
  it('adds up what was not taken back', () => {
    expect(left(three())).toEqual([60, 120, 30]);
    expect(overtimeBalanceMs(three(), at(20))).toBe(3.5 * HOUR);
  });
  it('takes hours back from the oldest days first', () => {
    const store = run([[at(20), { type: 'workdayRedeem', ms: 2 * HOUR }]], settings(), three());
    expect(left(store)).toEqual([0, 60, 30]);
    expect(overtimeBalanceMs(store, at(20))).toBe(1.5 * HOUR);
    const all = run([[at(20), { type: 'workdayRedeem', ms: 99 * HOUR }]], settings(), store);
    expect(overtimeBalanceMs(all, at(20))).toBe(0);
  });
  it('takes back a whole day and puts it back', () => {
    const key = '2026-08-25';
    let store = run([[at(20), { type: 'workdayRedeemDay', day: key, redeemed: true }]], settings(), three());
    expect(left(store)).toEqual([60, 0, 30]);
    store = run([[at(20), { type: 'workdayRedeemDay', day: key, redeemed: false }]], settings(), store);
    expect(left(store)).toEqual([60, 120, 30]);
  });
  it('has no overtime to take while the day runs', () => {
    const store = run([[at(8), { type: 'workdayStart' }]]);
    expect(overtimeLeftMs(store.days[DAY]!, at(19))).toBe(0);
    expect(overtimeMs(store.days[DAY]!, at(19))).toBe(3 * HOUR);
  });
});

describe('history', () => {
  it('rewrites a finished day', () => {
    const store = run([
      [at(9, 0, 1), { type: 'workdaySetDay', day: DAY, start: at(8), end: at(17), lunch: 60 }],
    ]);
    const d = store.days[DAY]!;
    expect(workedMs(d, at(9, 0, 1))).toBe(8 * HOUR);
    // An hour of lunch against thirty allowed moves the finish by thirty minutes.
    expect(overtimeMs(d, at(9, 0, 1))).toBe(30 * MINUTE);
    expect(() =>
      run([[at(9, 0, 1), { type: 'workdaySetDay', day: DAY, start: at(8), end: at(1, 0, 1), lunch: 0 }]]),
    ).toThrow();
    expect(run([[at(9, 0, 1), { type: 'workdayDeleteDay', day: DAY }]], settings(), store).days).toEqual({});
  });
  it('summarizes a range with marks and project hours', () => {
    const store = run([
      [at(8), { type: 'workdayStart' }],
      [at(17), { type: 'workdayEnd' }],
      [at(18), { type: 'workdayProjects', day: DAY, projects: { Alpha: 3 * HOUR, Beta: HOUR } }],
      [at(18), { type: 'workdayMark', day: '2026-08-27', mark: 'vacation' }],
    ]);
    const days = summarizeRange(store, '2026-08-25', '2026-08-27', at(20));
    expect(days.map((d) => [d.day, d.workedMs / HOUR, d.mark])).toEqual([
      ['2026-08-25', 0, undefined],
      [DAY, 9, undefined],
      ['2026-08-27', 0, 'vacation'],
    ]);
    expect(days[1]!.overtimeLeftMs).toBe(HOUR);
    expect(projectTotals(days)).toEqual([
      { name: 'Alpha', ms: 3 * HOUR },
      { name: 'Beta', ms: HOUR },
    ]);
  });
  it('reads a stored store and rejects a broken one', () => {
    const store = run([[at(8), { type: 'workdayStart' }]]);
    expect(parseWorkdayStore(JSON.parse(JSON.stringify(store)))).toEqual(store);
    expect(parseWorkdayStore({ version: 2 })).toEqual(emptyWorkdayStore());
  });
});
