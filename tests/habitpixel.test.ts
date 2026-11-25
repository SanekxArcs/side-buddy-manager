import { describe, expect, it } from 'vitest';
import { parseHabitPixel, isHabitPixelExport } from '../core/habitpixel';
import { applyTaskCommand, emptyTaskStore, habitStats, timeOn } from '../core/tasks';

const now = timeOn('2026-11-25', '12:00');
const at = (day: string, time = '09:00') => timeOn(day, time);
const exported = () => ({
  habits: {
    a: {
      uid: 'a',
      type: 'positive',
      order: 1,
      name: 'Brush teeth',
      description: 'Twice',
      completionsPerDay: 2,
      incrementStep: 1,
      allowOverCompletions: false,
      streakGoal: 'daily',
      color: '#2980B9',
      icon: 'Hygiene',
      categories: ['cat-health'],
      reminders: ['0 0 23 * * *', '0 5 7 * * *'],
      createdAt: at('2026-11-01'),
      deleted: false,
      permanentlyDeleted: false,
    },
    b: {
      uid: 'b',
      type: 'positive',
      order: 0,
      name: 'Call mum',
      completionsPerDay: 1,
      streakGoal: 'weekly',
      weeklyCompletionPerInterval: 2,
      weeklySpecificDays: [6, 0],
      color: '#27ae60',
      icon: 'emoji:📞',
      categories: ['fitness'],
      reminders: [],
      createdAt: at('2026-11-01'),
    },
    c: {
      uid: 'c',
      name: 'Gym',
      streakGoal: 'weekly',
      weeklyCompletionPerInterval: 3,
      weeklySpecificDays: [],
      categories: [],
      createdAt: at('2026-11-01'),
    },
    gone: { uid: 'gone', name: 'Old', deleted: true, permanentlyDeleted: true },
    bad: { uid: 'bad', name: 'Smoking', type: 'negative' },
  },
  checkIns: {
    1: { habitId: 'a', createdAt: at('2026-11-20', '07:00'), deleted: false },
    2: { habitId: 'a', createdAt: at('2026-11-20', '23:00'), deleted: false },
    3: { habitId: 'a', createdAt: at('2026-11-20', '23:10'), deleted: false },
    4: { habitId: 'a', createdAt: at('2026-11-21'), deleted: false },
    5: { habitId: 'a', createdAt: at('2026-11-22'), deleted: true },
    6: { habitId: 'b', createdAt: at('2026-11-22'), deleted: false },
    7: { habitId: 'a', createdAt: at('2026-12-01'), deleted: false },
  },
  categories: { h: { uid: 'cat-health', name: 'Health', deleted: false } },
  journalEntries: {},
  habitDayResolutions: [],
});

describe('HabitPixel import', () => {
  it('recognises an export', () => {
    expect(isHabitPixelExport(exported())).toBe(true);
    expect(isHabitPixelExport({ version: 1, tasks: [] })).toBe(false);
    expect(() => parseHabitPixel({}, now)).toThrow('not a HabitPixel export');
  });

  it('converts habits, schedules, reminders and history', () => {
    const result = parseHabitPixel(exported(), now);
    expect(result.skipped).toEqual({ deleted: 1, negative: 1, invalid: 0 });
    expect(result.habits.map((h) => h.title)).toEqual(['Call mum', 'Brush teeth', 'Gym']);
    expect(result.categories).toEqual(['Fitness', 'Health']);
    const [mum, teeth, gym] = result.habits;
    expect(teeth).toMatchObject({
      id: 'hp-a',
      kind: 'habit',
      notes: 'Twice',
      goal: 2,
      color: '#2980b9',
      icon: '🪥',
      category: 'Health',
      remindAt: '07:05',
      // Three ticks on a goal of two count as the goal; deleted and future check-ins are left out.
      log: { '2026-11-20': 2, '2026-11-21': 1 },
    });
    // Saturday and Sunday in HabitPixel are 5 and 6 here.
    expect(mum).toMatchObject({ days: [5, 6], icon: '📞', category: 'Fitness' });
    expect(mum!.weekly).toBeUndefined();
    expect(gym).toMatchObject({ weekly: 3 });
    expect(gym!.log).toBeUndefined();
    expect(habitStats(teeth!, 30, '2026-11-25').total).toBe(1);
  });

  it('imports once and adds only new days on a second import', () => {
    const first = parseHabitPixel(exported(), now);
    let store = applyTaskCommand(
      emptyTaskStore(),
      { type: 'taskImport', tasks: first.habits },
      now,
    );
    expect(store.tasks).toHaveLength(3);
    // A day marked in Side Buddy since is kept as it is.
    store.tasks[1]!.log = { ...store.tasks[1]!.log, '2026-11-21': 2 };
    const data = exported();
    (data.checkIns as Record<string, unknown>)[8] = {
      habitId: 'a',
      createdAt: at('2026-11-24'),
      deleted: false,
    };
    const again = parseHabitPixel(data, now);
    store = applyTaskCommand(store, { type: 'taskImport', tasks: again.habits }, now);
    expect(store.tasks).toHaveLength(3);
    expect(store.tasks[1]!.log).toEqual({ '2026-11-20': 2, '2026-11-21': 2, '2026-11-24': 1 });
  });
});
