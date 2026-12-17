import { describe, expect, it } from 'vitest';
import {
  applyWorkdayCommand,
  emptyWorkdayStore,
  OUTSIDE,
  overtimeLeftMs,
  overtimeMs,
  projectHours,
  readWorkdaySettings,
  workedMs,
} from '../core/workday';
import { importWorkBuddy } from '../core/workday-import';

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const at = (hours: number, minutes = 0, dayOffset = 0) =>
  new Date(2026, 7, 26 + dayOffset, hours, minutes).getTime();
const DAY = '2026-08-26';
const NOW = at(12, 0, 5);
const settings = readWorkdaySettings({ enabled: true });

describe('hours per project', () => {
  const day = applyWorkdayCommand(
    applyWorkdayCommand(emptyWorkdayStore(), settings, { type: 'workdayStart' }, at(8)),
    settings,
    { type: 'workdayEnd' },
    at(12),
  ).days[DAY]!;
  it('counts tracked pages inside the worked time', () => {
    expect(
      projectHours(
        day,
        [
          { start: at(7), end: at(9), name: 'Alpha', chosen: false },
          { start: at(9), end: at(10), name: 'Beta', chosen: false },
        ],
        NOW,
      ),
    ).toEqual({ Alpha: HOUR, Beta: HOUR, [OUTSIDE]: 2 * HOUR });
  });
  it('gives untracked work to the project chosen by hand before it', () => {
    expect(
      projectHours(
        day,
        [
          { start: at(8), end: at(8, 30), name: 'Alpha', chosen: true },
          { start: at(10), end: at(10, 30), name: 'Beta', chosen: false },
        ],
        NOW,
      ),
    ).toEqual({ Alpha: 2 * HOUR, Beta: 30 * MINUTE, [OUTSIDE]: 1.5 * HOUR });
  });
  it('is all other work without tracked pages', () => {
    expect(projectHours(day, [], NOW)).toEqual({ [OUTSIDE]: 4 * HOUR });
  });
});

describe('Work Buddy import', () => {
  const file = () => ({
    schemaVersion: 1,
    exportedAt: NOW,
    settings: {
      workday: { startTime: '08:00', endTime: '16:00', startReminder: true, endReminder: false, days: [1, 2, 3, 4] },
      breaks: { enabled: true, everyMinutes: 50, durationMinutes: 10, dailyMinutes: 30 },
      lunch: { enabled: true, mode: 'clock', time: '12:30', afterMinutes: 240, durationMinutes: 60 },
      idle: { enabled: false, thresholdMinutes: 15 },
      pomodoro: { enabled: true, autoStartBreak: true },
    },
    projects: [
      { id: 'p1', name: 'Alpha' },
      { id: 'p2', name: 'Beta' },
    ],
    plannedTasks: [],
    tasks: [
      {
        projectId: 'p1',
        intervals: [
          { startedAt: at(8), endedAt: at(12) },
          { startedAt: at(13), endedAt: at(16) },
        ],
      },
      // Runs beside the first task for an hour, then on past the planned finish.
      { projectId: 'p2', intervals: [{ startedAt: at(15), endedAt: at(17, 30) }] },
      { projectId: null, intervals: [{ startedAt: at(9, 0, 1), endedAt: at(10, 0, 1) }] },
    ],
    workdays: [
      { id: 'w1', startedAt: at(8), endedAt: at(18), scheduledMinutes: 480, lunchMinutes: 60, breakMinutes: 30 },
      { id: 'w2', startedAt: at(9, 0, 1), endedAt: at(17, 0, 1), scheduledMinutes: 480, lunchMinutes: 60, breakMinutes: 30 },
      // A day with no tasks at all: only the day and its lunch were used.
      { id: 'w3', startedAt: at(8, 0, 2), endedAt: at(17, 0, 2) },
    ],
    rests: [
      {
        id: 'r1',
        type: 'lunch',
        plannedMinutes: 60,
        intervals: [{ startedAt: at(12), endedAt: at(13) }],
      },
      { id: 'r2', type: 'break', plannedMinutes: 0, intervals: [] },
      {
        id: 'r3',
        type: 'lunch',
        plannedMinutes: 60,
        intervals: [{ startedAt: at(12, 0, 2), endedAt: at(13, 0, 2) }],
      },
    ],
    overtimeRedeemedDates: [DAY],
  });
  it('rejects other files', () => {
    expect(() => importWorkBuddy({ kind: 'nested-tabs-full-backup' }, emptyWorkdayStore(), settings, NOW)).toThrow(
      'This is not a Work Buddy backup file.',
    );
  });
  it('keeps the hours, overtime and project totals of a day with tasks', () => {
    const { store, added } = importWorkBuddy(file(), emptyWorkdayStore(), settings, NOW);
    expect(added).toBe(3);
    const d = store.days[DAY]!;
    // 8–12 and 13–17:30 on tasks; the last half hour of the day was idle.
    expect(workedMs(d, NOW)).toBe(8.5 * HOUR);
    // Planned 8 h from 08:00, lunch inside its allowance: finish at 16:00.
    expect(overtimeMs(d, NOW)).toBe(1.5 * HOUR);
    // Already taken back in Work Buddy, so it does not glow.
    expect(overtimeLeftMs(d, NOW)).toBe(0);
    expect(d.projects).toEqual({ Alpha: 7 * HOUR, Beta: 2.5 * HOUR });
    expect(d.plan).toEqual({ work: 480, lunch: 60, breaks: 30 });
  });
  it('treats untracked time on a day with tasks as breaks', () => {
    const { store } = importWorkBuddy(file(), emptyWorkdayStore(), settings, NOW);
    const d = store.days['2026-08-27']!;
    expect(workedMs(d, NOW)).toBe(HOUR);
    expect(d.projects).toEqual({ [OUTSIDE]: HOUR });
  });
  it('counts a day without tasks by its start and end', () => {
    const { store } = importWorkBuddy(file(), emptyWorkdayStore(), settings, NOW);
    const d = store.days['2026-08-28']!;
    expect(workedMs(d, NOW)).toBe(8 * HOUR);
    expect(d.projects).toBeUndefined();
    expect(d.plan).toEqual({ work: 480, lunch: 60, breaks: 30 });
  });
  it('takes over the schedule and keeps what the file does not hold', () => {
    const { settings: next } = importWorkBuddy(file(), emptyWorkdayStore(), settings, NOW);
    expect(next).toMatchObject({
      enabled: true,
      startTime: '08:00',
      endTime: '16:00',
      endReminder: false,
      days: [1, 2, 3, 4],
      lunch: { mode: 'clock', time: '12:30', minutes: 60 },
      breaks: { everyMinutes: 50, minutes: 10, dailyMinutes: 30, autoStart: true },
      idle: { enabled: false, minutes: 15 },
      sound: settings.sound,
    });
  });
  it('leaves days already here alone', () => {
    const first = importWorkBuddy(file(), emptyWorkdayStore(), settings, NOW);
    const again = importWorkBuddy(file(), first.store, settings, NOW);
    expect(again.added).toBe(0);
    expect(again.skipped).toBe(3);
    expect(again.store.days).toEqual(first.store.days);
  });
});
