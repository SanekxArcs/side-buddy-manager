import { describe, expect, it, vi } from 'vitest';
import {
  addDays,
  applyTaskCommand,
  dayDiff,
  dayKey,
  dueState,
  emptyTaskStore,
  groupTasks,
  habitCell,
  habitGoal,
  habitNext,
  habitPending,
  habitStats,
  habitWeeks,
  nextDue,
  nextReminder,
  nextScheduled,
  periodStart,
  parseTaskStore,
  reminders,
  scheduledOn,
  SKIPPED,
  taskCounts,
  TASKS_KEY,
  timeOn,
  weekday,
  weekStart,
  type Task,
  type TaskCommand,
  type TaskStore,
} from '../core/tasks';
import {
  arrangeHabits,
  dayPartAt,
  defaultHabitView,
  groupHabits,
  parseHabitView,
  todayProgress,
} from '../core/habit-view';
import {
  ICON_KEY,
  readSnooze,
  TASK_ALARM,
  TASKS_ENABLED,
  TASKS_SNOOZE,
  TaskService,
} from '../core/task-service';
import { HABIT_WALL_SYNC } from '../core/habit-wall-sync';

/** Thursday 12 November 2026, 10:00 local time. */
const NOW = new Date(2026, 10, 12, 10, 0).getTime();
const TODAY = '2026-11-12';
function run(commands: TaskCommand[], store = emptyTaskStore(), now = NOW) {
  let n = store.tasks.length;
  for (const command of commands) store = applyTaskCommand(store, command, now, () => `t${++n}`);
  return store;
}
const habit = (extra: Partial<Task> = {}): Task => ({
  id: 'h',
  kind: 'habit',
  title: 'Water',
  createdAt: new Date(2026, 10, 2, 8).getTime(),
  updatedAt: 0,
  ...extra,
});

describe('days', () => {
  it('counts calendar days across a daylight-saving change', () => {
    expect(dayKey(NOW)).toBe(TODAY);
    expect(weekday(TODAY)).toBe(3);
    expect(weekStart(TODAY)).toBe('2026-11-09');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(dayDiff('2026-10-24', '2026-10-26')).toBe(2);
    expect(dayDiff('2026-12-31', '2027-01-01')).toBe(1);
  });
});

describe('tasks', () => {
  it('sorts deadlines into overdue, today, soon and later', () => {
    expect(dueState({}, NOW)).toBe('none');
    expect(dueState({ due: TODAY }, NOW)).toBe('today');
    expect(dueState({ due: TODAY, dueTime: '09:00' }, NOW)).toBe('overdue');
    expect(dueState({ due: '2026-11-11' }, NOW)).toBe('overdue');
    expect(dueState({ due: '2026-11-15' }, NOW)).toBe('soon');
    expect(dueState({ due: '2026-11-16' }, NOW)).toBe('later');
  });
  it('creates, edits, completes and deletes', () => {
    let store = run([
      {
        type: 'taskCreate',
        task: { title: '  Report  ', due: TODAY, dueTime: '18:00', nodeId: 'f' },
      },
      { type: 'taskCreate', task: { title: 'Later', priority: 4 } },
    ]);
    expect(store.tasks.map((t) => t.title)).toEqual(['Report', 'Later']);
    expect(store.tasks[0]!.kind).toBe('task');
    expect(taskCounts(store.tasks, NOW).get('f')).toEqual({ open: 1, overdue: 0 });
    // Clearing the deadline drops its time too; null clears, a missing field stays.
    store = run([{ type: 'taskEdit', id: 't1', patch: { due: null, notes: 'n' } }], store);
    expect(store.tasks[0]).toMatchObject({ title: 'Report', notes: 'n', nodeId: 'f' });
    expect(store.tasks[0]!.due).toBeUndefined();
    expect(store.tasks[0]!.dueTime).toBeUndefined();
    store = run([{ type: 'taskDone', id: 't1', done: true }], store);
    const groups = groupTasks(store.tasks, NOW);
    expect(groups.done.map((t) => t.id)).toEqual(['t1']);
    expect(groups.undated.map((t) => t.id)).toEqual(['t2']);
    // Only the finished tasks on screen go; open ones stay even when named.
    expect(run([{ type: 'taskClearDone', ids: ['t2', 'other'] }], store).tasks).toHaveLength(2);
    store = run(
      [
        { type: 'taskClearDone', ids: ['t1'] },
        { type: 'taskDelete', id: 't2' },
      ],
      store,
    );
    expect(store.tasks).toEqual([]);
    expect(() => run([{ type: 'taskDelete', id: 'gone' }])).toThrow('This task no longer exists.');
    expect(() => run([{ type: 'taskCreate', task: { title: '   ' } }])).toThrow();
  });
  it('does not change the store it was given', () => {
    const store = run([{ type: 'taskCreate', task: { title: 'A' } }]);
    const copy = structuredClone(store);
    run([{ type: 'taskDone', id: 't1', done: true }], store);
    expect(store).toEqual(copy);
  });
  it('moves a repeating task to its next deadline instead of closing it', () => {
    let store = run([
      {
        type: 'taskCreate',
        task: { title: 'Rent', due: '2026-11-01', repeat: { unit: 'week', every: 1 }, remind: 0 },
      },
    ]);
    store = run([{ type: 'taskDone', id: 't1', done: true }], store);
    expect(store.tasks[0]).toMatchObject({ due: '2026-11-15', doneCount: 1 });
    expect(store.tasks[0]!.doneAt).toBeUndefined();
    expect(nextDue('2026-01-31', { unit: 'month', every: 1 }, '2026-01-31')).toBe('2026-02-28');
    expect(nextDue(undefined, { unit: 'day', every: 3 }, TODAY)).toBe('2026-11-15');
  });
  /** Completes the task on its deadline, `times` in a row, and lists the deadlines. */
  const complete = (store: TaskStore, times: number) =>
    Array.from({ length: times }, () => {
      const at = timeOn(store.tasks[0]!.due!, '10:00');
      store = run([{ type: 'taskDone', id: 't1', done: true }], store, at);
      return store.tasks[0]!.due;
    });
  const monthly = (due: string, every = 1) =>
    run([{ type: 'taskCreate', task: { title: 'Rent', due, repeat: { unit: 'month', every } } }]);
  it('returns a monthly task to its day after a shorter month', () => {
    expect(complete(monthly('2026-01-31'), 5)).toEqual([
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
      '2026-06-30',
    ]);
    expect(complete(monthly('2026-01-30'), 3)).toEqual(['2026-02-28', '2026-03-30', '2026-04-30']);
    expect(complete(monthly('2026-01-29'), 3)).toEqual(['2026-02-28', '2026-03-29', '2026-04-29']);
    // The last day of a short month is not taken for the end of every month.
    expect(complete(monthly('2026-02-28'), 2)).toEqual(['2026-03-28', '2026-04-28']);
    expect(complete(monthly('2028-02-29', 12), 4)).toEqual([
      '2029-02-28',
      '2030-02-28',
      '2031-02-28',
      '2032-02-29',
    ]);
    // Completed late, past several deadlines.
    const late = run(
      [{ type: 'taskDone', id: 't1', done: true }],
      monthly('2026-01-31'),
      timeOn('2026-04-02', '10:00'),
    );
    expect(late.tasks[0]).toMatchObject({ due: '2026-04-30', dueDay: 31 });
    expect(complete(late, 1)).toEqual(['2026-05-31']);
  });
  it('forgets the day of a monthly task only when its deadline or repeat changes', () => {
    const store = run(
      [{ type: 'taskDone', id: 't1', done: true }],
      monthly('2026-01-31'),
      timeOn('2026-01-31', '10:00'),
    );
    expect(store.tasks[0]).toMatchObject({ due: '2026-02-28', dueDay: 31 });
    const month = { unit: 'month', every: 1 } as const;
    const edit = (patch: Extract<TaskCommand, { type: 'taskEdit' }>['patch']) =>
      run([{ type: 'taskEdit', id: 't1', patch }], store);
    // The editor always sends the deadline and the repeat, changed or not.
    const renamed = edit({ title: 'New rent', due: '2026-02-28', repeat: month });
    expect(renamed.tasks[0]).toMatchObject({ title: 'New rent', dueDay: 31 });
    expect(complete(renamed, 1)).toEqual(['2026-03-31']);
    const moved = edit({ due: '2026-04-30', repeat: month });
    expect(moved.tasks[0]).not.toHaveProperty('dueDay');
    expect(complete(moved, 1)).toEqual(['2026-05-30']);
    expect(edit({ repeat: { unit: 'month', every: 2 } }).tasks[0]).not.toHaveProperty('dueDay');
    expect(edit({ repeat: null }).tasks[0]).not.toHaveProperty('dueDay');
  });
  it('undoes a completion together with the day of a monthly task', () => {
    const first = monthly('2026-01-31');
    const done = (store: TaskStore) =>
      run(
        [{ type: 'taskDone', id: 't1', done: true }],
        store,
        timeOn(store.tasks[0]!.due!, '10:00'),
      );
    const february = done(first);
    const march = done(february);
    expect(march.tasks[0]).not.toHaveProperty('dueDay');
    const undo = (to: TaskStore, from: TaskStore) =>
      run([{ type: 'taskPut', task: to.tasks[0]! }], from);
    expect(undo(first, february)).toEqual(first);
    expect(undo(february, march).tasks[0]).toMatchObject({ due: '2026-02-28', dueDay: 31 });
    expect(complete(undo(february, march), 1)).toEqual(['2026-03-31']);
  });
});

describe('habits', () => {
  it('marks days and refuses days ahead', () => {
    let store = run([{ type: 'taskCreate', task: { kind: 'habit', title: 'Read' } }]);
    store = run([{ type: 'habitLog', id: 't1', day: TODAY, value: 1 }], store);
    expect(store.tasks[0]!.log).toEqual({ [TODAY]: 1 });
    store = run([{ type: 'habitLog', id: 't1', day: TODAY, value: 0 }], store);
    expect(store.tasks[0]!.log).toEqual({});
    expect(() => run([{ type: 'habitLog', id: 't1', day: '2026-11-13', value: 1 }], store)).toThrow(
      'A day ahead cannot be marked yet.',
    );
    expect(() => run([{ type: 'taskDone', id: 't1', done: true }], store)).toThrow(
      'Habits are marked per day.',
    );
  });
  it('keeps a streak through skipped and unscheduled days', () => {
    const h = habit({
      log: { '2026-11-09': 1, '2026-11-10': SKIPPED, '2026-11-11': 1, '2026-11-06': 1 },
      days: [0, 1, 2, 3, 4],
    });
    const stats = habitStats(h, 30, TODAY);
    // Today is not done yet and does not break the run; the weekend is not scheduled.
    expect(stats).toMatchObject({ streak: 3, streakUnit: 'day', doneToday: false, total: 3 });
    expect(stats).toMatchObject({ best: 3, done: 3 });
    // A longer run from before stays the record after it breaks.
    const broken = habit({
      log: { '2026-11-02': 1, '2026-11-03': 1, '2026-11-04': 1, '2026-11-05': 1, '2026-11-11': 1 },
    });
    expect(habitStats(broken, 30, TODAY)).toMatchObject({ streak: 1, best: 4 });
    expect(habitPending(h, TODAY)).toBe(true);
    expect(habitCell(h, '2026-11-05', TODAY).state).toBe('missed');
    expect(habitCell(h, '2026-11-07', TODAY).state).toBe('rest');
    expect(habitCell(h, '2026-11-10', TODAY).state).toBe('skipped');
    expect(habitCell(h, '2026-11-01', TODAY).state).toBe('before');
    // Days still ahead show whether they are expected: Friday is, Saturday is not.
    expect(habitCell(h, '2026-11-13', TODAY).state).toBe('due');
    // Days the schedule leaves out are marked as such, ahead too; done on one anyway is extra.
    expect(habitCell(h, '2026-11-14', TODAY).state).toBe('rest');
    expect(habitCell({ ...h, log: { '2026-11-07': 1 } }, '2026-11-07', TODAY).state).toBe('extra');
    expect(habitCell(h, TODAY, TODAY).state).toBe('due');
  });
  it('fills a day by amount and counts weekly targets', () => {
    const glasses = habit({ goal: 8, log: { [TODAY]: 3, '2026-11-11': 8 } });
    expect(habitCell(glasses, TODAY, TODAY)).toMatchObject({
      state: 'partial',
      level: 2,
      value: 3,
    });
    expect(habitCell(glasses, '2026-11-11', TODAY)).toMatchObject({ state: 'done', level: 4 });
    const gym = habit({
      weekly: 2,
      log: { '2026-11-03': 1, '2026-11-05': 1, '2026-11-09': 1, '2026-11-11': 1 },
    });
    expect(habitStats(gym, 30, TODAY)).toMatchObject({
      streak: 2,
      streakUnit: 'week',
      weekDone: 2,
    });
    expect(habitPending(gym, TODAY)).toBe(false);
    // A week over its target does not cover for a week that missed it.
    const run = habit({
      start: '2026-11-02',
      weekly: 2,
      log: { '2026-11-02': 1, '2026-11-03': 1, '2026-11-04': 1, '2026-11-05': 1 },
    });
    expect(habitStats(run, 30, TODAY)).toMatchObject({ done: 2, expected: 4, rate: 50 });
  });
  it('draws whole weeks, Monday first, ending with this week', () => {
    const weeks = habitWeeks(habit(), 30, TODAY);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.at(-1)![0]!.day).toBe('2026-11-09');
    expect(weeks.at(-1)![6]!.day).toBe('2026-11-15');
    expect(weeks[0]![0]!.day).toBe(weekStart(addDays(TODAY, -29)));
    expect(habitWeeks(habit(), 365, TODAY).length).toBeGreaterThanOrEqual(52);
  });
  it('runs a weekly habit from the weekday its weeks start on', () => {
    // Weeks run Thursday to Wednesday; today is Thursday 12 November.
    const once = habit({ weekly: 1, weekFrom: 3, start: '2026-10-29', log: { '2026-11-04': 1 } });
    expect(periodStart('2026-11-11', 'week', 3)).toBe('2026-11-05');
    expect(periodStart(TODAY, 'week', 3)).toBe(TODAY);
    // Done on Wednesday 4 Nov covers 29 Oct – 4 Nov; nothing between 5 and 11 Nov breaks the run.
    expect(habitStats(once, 30, TODAY)).toMatchObject({
      streak: 0,
      best: 1,
      weekDone: 0,
      periodEnd: '2026-11-18',
      next: TODAY,
    });
    expect(habitCell(once, '2026-11-02', TODAY).state).toBe('covered');
    expect(habitCell(once, '2026-11-08', TODAY).state).toBe('missed');
    expect(habitCell(once, TODAY, TODAY).state).toBe('due');
    expect(habitCell(once, '2026-11-15', TODAY).state).toBe('due');
    expect(habitPending(once, TODAY)).toBe(true);
    // Done today: the week to Wednesday is covered and it asks again from next Thursday.
    const done = { ...once, log: { ...once.log, [TODAY]: 1 } };
    expect(habitStats(done, 30, TODAY)).toMatchObject({ weekDone: 1, next: '2026-11-19' });
    expect(habitCell(done, '2026-11-15', TODAY).state).toBe('covered');
    expect(habitPending(done, '2026-11-17')).toBe(false);
    // A Monday week ends on Sunday, so next Monday is a later week and not asked for yet.
    const monday = habit({ weekly: 1, start: '2026-11-09' });
    expect(habitCell(monday, '2026-11-15', TODAY).state).toBe('due');
    expect(habitCell(monday, '2026-11-16', TODAY).state).toBe('future');
    // Leaving times-a-week drops the start day too.
    const store = run([
      { type: 'taskCreate', task: { kind: 'habit', title: 'Call', weekly: 1, weekFrom: 3 } },
      { type: 'taskEdit', id: 't1', patch: { days: [0, 2] } },
    ]);
    expect(store.tasks[0]).not.toHaveProperty('weekFrom');
    expect(store.tasks[0]).not.toHaveProperty('weekly');
  });
  it('counts monthly targets and every-few-days schedules', () => {
    const budget = habit({
      monthly: 2,
      log: { '2026-10-05': 1, '2026-10-20': 1, '2026-11-03': 1, '2026-11-10': 1 },
    });
    expect(habitStats(budget, 60, TODAY)).toMatchObject({
      streak: 2,
      streakUnit: 'month',
      weekDone: 2,
    });
    expect(habitPending(budget, TODAY)).toBe(false);
    const plants = habit({ interval: 3, start: '2026-11-02' });
    expect(scheduledOn(plants, '2026-11-11')).toBe(true);
    expect(scheduledOn(plants, TODAY)).toBe(false);
    expect(nextScheduled(plants, TODAY, 3)).toEqual(['2026-11-14', '2026-11-17', '2026-11-20']);
  });
  it('asks nothing before the start date or after the end date', () => {
    const course = habit({ start: '2026-11-10', end: '2026-11-20', log: { '2026-11-11': 1 } });
    expect(scheduledOn(course, '2026-11-09')).toBe(false);
    expect(scheduledOn(course, '2026-11-21')).toBe(false);
    expect(habitCell(course, '2026-11-09', TODAY).state).toBe('before');
    expect(nextScheduled(course, '2026-11-19', 5)).toEqual(['2026-11-19', '2026-11-20']);
    // An ended habit is judged up to its last day.
    const ended = habit({ end: '2026-11-10', log: { '2026-11-09': 1, '2026-11-10': 1 } });
    expect(habitStats(ended, 30, TODAY)).toMatchObject({ streak: 2, last: '2026-11-10' });
    expect(habitPending(ended, TODAY)).toBe(false);
  });
  it('ticks by step, through named steps, and starts over once the goal is met', () => {
    const routine = habit({ steps: ['Stretch', 'Run', 'Shower'], log: { [TODAY]: 2 } });
    expect(habitGoal(routine)).toBe(3);
    expect(habitNext(routine, 2)).toBe(3);
    expect(habitNext(routine, 3)).toBe(0);
    expect(habitCell(routine, TODAY, TODAY).state).toBe('partial');
    const water = { goal: 10, step: 4 };
    expect(habitNext(water, 0)).toBe(4);
    expect(habitNext(water, 8)).toBe(10);
    expect(habitNext(water, 10)).toBe(0);
    expect(habitNext(water, SKIPPED)).toBe(4);
    expect(habitNext({}, 0)).toBe(1);
  });
  it('keeps one schedule and one kind of goal at a time', () => {
    let store = run([
      { type: 'taskCreate', task: { kind: 'habit', title: 'Gym', days: [0, 2], goal: 3, step: 2 } },
    ]);
    store = run([{ type: 'taskEdit', id: 't1', patch: { monthly: 5 } }], store);
    expect(store.tasks[0]).toMatchObject({ monthly: 5 });
    expect(store.tasks[0]!.days).toBeUndefined();
    store = run([{ type: 'taskEdit', id: 't1', patch: { interval: 4 } }], store);
    expect(store.tasks[0]!.monthly).toBeUndefined();
    store = run([{ type: 'taskEdit', id: 't1', patch: { steps: ['a', 'b'] } }], store);
    expect(store.tasks[0]).toMatchObject({ steps: ['a', 'b'], interval: 4 });
    expect(store.tasks[0]!.goal).toBeUndefined();
    expect(store.tasks[0]!.step).toBeUndefined();
    store = run(
      [
        {
          type: 'taskEdit',
          id: 't1',
          patch: { category: 'Health', timeOfDay: ['morning'], color: '#12ab34', bar: [] },
        },
      ],
      store,
    );
    expect(store.tasks[0]).toMatchObject({ category: 'Health', color: '#12ab34', bar: [] });
    expect(() =>
      run([{ type: 'taskEdit', id: 't1', patch: { color: 'not-a-colour' as never } }], store),
    ).toThrow();
  });
});

describe('habit view', () => {
  const read = habit({
    id: 'read',
    title: 'Read',
    createdAt: 1,
    category: 'Study',
    timeOfDay: ['evening'],
  });
  const run1 = habit({
    id: 'run',
    title: 'Run',
    createdAt: 2,
    category: 'Fitness',
    timeOfDay: ['morning'],
    log: { '2026-11-10': 1, '2026-11-11': 1, [TODAY]: 1 },
  });
  const tea = habit({ id: 'tea', title: 'Apple tea', createdAt: 3, days: [0] });
  const all = [run1, tea, read];
  it('reads damaged settings with defaults', () => {
    expect(parseHabitView(undefined)).toEqual(defaultHabitView());
    const view = parseHabitView({
      layout: 'grid',
      check: 'oval',
      dayParts: { morning: '13:00', afternoon: '12:00', evening: '18:00' },
    });
    expect(view.layout).toBe('grid');
    expect(view.check).toBe('circle');
    expect(view.dayParts).toEqual({ morning: '05:00', afternoon: '12:00', evening: '18:00' });
    expect(view.categories.length).toBeGreaterThan(0);
  });
  it('finds the part of the day, with the evening running past midnight', () => {
    const parts = defaultHabitView().dayParts;
    const at = (h: number) => new Date(2026, 10, 12, h, 30).getTime();
    expect(dayPartAt(parts, at(7))).toBe('morning');
    expect(dayPartAt(parts, at(12))).toBe('afternoon');
    expect(dayPartAt(parts, at(20))).toBe('evening');
    expect(dayPartAt(parts, at(2))).toBe('evening');
  });
  it('filters, searches and sorts habits', () => {
    const ids = (habits: Task[]) => habits.map((h) => h.id);
    expect(ids(arrangeHabits(all, { sort: 'created', filter: 'all' }, TODAY))).toEqual([
      'read',
      'run',
      'tea',
    ]);
    expect(ids(arrangeHabits(all, { sort: 'name', filter: 'all' }, TODAY))).toEqual([
      'tea',
      'read',
      'run',
    ]);
    expect(ids(arrangeHabits(all, { sort: 'streak', filter: 'all' }, TODAY))[0]).toBe('run');
    // Thursday: the Monday-only tea is not due, and the run is already done.
    expect(ids(arrangeHabits(all, { sort: 'created', filter: 'today' }, TODAY))).toEqual([
      'read',
      'run',
    ]);
    expect(ids(arrangeHabits(all, { sort: 'created', filter: 'pending' }, TODAY))).toEqual([
      'read',
    ]);
    // A habit without a part of the day shows in every part.
    expect(
      ids(arrangeHabits(all, { sort: 'created', filter: 'now', part: 'morning' }, TODAY)),
    ).toEqual(['run', 'tea']);
    expect(
      ids(arrangeHabits(all, { sort: 'created', filter: 'all', text: 'STUDY' }, TODAY)),
    ).toEqual(['read']);
    expect(
      ids(arrangeHabits(all, { sort: 'created', filter: 'all', category: '' }, TODAY)),
    ).toEqual(['tea']);
  });
  it('groups habits by part of the day or category, in list order', () => {
    const byPart = groupHabits(all, 'timeOfDay', []);
    expect(byPart.map((s) => [s.key, s.habits.map((h) => h.id)])).toEqual([
      ['morning', ['run']],
      ['evening', ['read']],
      ['', ['tea']],
    ]);
    const byCategory = groupHabits(all, 'category', [{ name: 'Fitness' }]);
    expect(byCategory.map((s) => s.key)).toEqual(['Fitness', 'Study', '']);
    expect(groupHabits(all, 'none', [])).toEqual([{ key: '', habits: all }]);
  });
  it('counts today’s habits for the progress ring', () => {
    expect(todayProgress(all, TODAY)).toEqual({ done: 1, total: 2 });
  });
});

describe('reminders', () => {
  it('reminds before the deadline, once', () => {
    let store = run([
      { type: 'taskCreate', task: { title: 'Call', due: TODAY, dueTime: '12:00', remind: 60 } },
    ]);
    const at = new Date(2026, 10, 12, 11, 0).getTime();
    expect(reminders(store, NOW)).toEqual({ due: [], next: at });
    const { due } = reminders(store, at);
    expect(due).toHaveLength(1);
    store = run([{ type: 'taskNotified', marks: [{ id: 't1', key: due[0]!.key }] }], store, at);
    expect(reminders(store, at + 1)).toEqual({ due: [], next: undefined });
    // Snoozing brings it back; a new deadline arms it again.
    store = run([{ type: 'taskSnooze', id: 't1', minutes: 60 }], store, at);
    expect(reminders(store, at).next).toBe(at + 3600000);
    store = run([{ type: 'taskEdit', id: 't1', patch: { due: '2026-11-13' } }], store, at);
    expect(reminders(store, at).next).toBe(new Date(2026, 10, 13, 11, 0).getTime());
  });
  it('stays silent for a reminder time that has already passed', () => {
    const store = run([
      { type: 'taskCreate', task: { title: 'Late', due: TODAY, dueTime: '10:30', remind: 60 } },
    ]);
    expect(nextReminder(store.tasks[0]!, NOW)).toBeUndefined();
  });
  it('rings a custom reminder once on its day, without a deadline', () => {
    let store = run([
      { type: 'taskCreate', task: { title: 'Call', alarm: { day: '2026-11-13', time: '08:00' } } },
    ]);
    const at = new Date(2026, 10, 13, 8, 0).getTime();
    expect(reminders(store, NOW)).toEqual({ due: [], next: at });
    const { due } = reminders(store, at);
    expect(due).toHaveLength(1);
    store = run([{ type: 'taskNotified', marks: [{ id: 't1', key: due[0]!.key }] }], store, at);
    expect(reminders(store, at + 1)).toEqual({ due: [], next: undefined });
    // A day already gone stays silent.
    const late = run([
      { type: 'taskCreate', task: { title: 'Late', alarm: { day: TODAY, time: '09:00' } } },
    ]);
    expect(nextReminder(late.tasks[0]!, NOW)).toBeUndefined();
  });
  it('repeats a custom reminder every day or on chosen weekdays until the task is done', () => {
    let store = run([{ type: 'taskCreate', task: { title: 'Pills', alarm: { time: '18:00' } } }]);
    const at = new Date(2026, 10, 12, 18, 0).getTime();
    expect(reminders(store, NOW).next).toBe(at);
    const { due } = reminders(store, at);
    store = run([{ type: 'taskNotified', marks: [{ id: 't1', key: due[0]!.key }] }], store, at);
    expect(reminders(store, at + 1)).toEqual({ due: [], next: at + 86400000 });
    // Snoozed, it comes back the same day and then moves on to tomorrow.
    store = run([{ type: 'taskSnooze', id: 't1', minutes: 60 }], store, at);
    expect(reminders(store, at).next).toBe(at + 3600000);
    store = run([{ type: 'taskDone', id: 't1', done: true }], store, at);
    expect(reminders(store, at).next).toBeUndefined();
    // 12 November 2026 is a Thursday; Mondays only waits for the 16th.
    const weekly = run([
      { type: 'taskCreate', task: { title: 'Report', alarm: { time: '09:00', days: [0] } } },
    ]);
    expect(reminders(weekly, NOW).next).toBe(new Date(2026, 10, 16, 9, 0).getTime());
    // Turning the reminder off clears it.
    const off = run([{ type: 'taskEdit', id: 't1', patch: { alarm: null } }], weekly);
    expect(reminders(off, NOW).next).toBeUndefined();
  });
  it('asks about a habit at its time until the day is marked', () => {
    let store = run([
      { type: 'taskCreate', task: { kind: 'habit', title: 'Run', remindAt: '19:00' } },
    ]);
    expect(reminders(store, NOW).next).toBe(new Date(2026, 10, 12, 19, 0).getTime());
    store = run([{ type: 'habitLog', id: 't1', day: TODAY, value: 1 }], store);
    expect(reminders(store, NOW).next).toBe(new Date(2026, 10, 13, 19, 0).getTime());
  });
});

describe('stored tasks', () => {
  it('drops damaged entries one by one', () => {
    const good = run([{ type: 'taskCreate', task: { title: 'Keep' } }]).tasks[0]!;
    expect(parseTaskStore({ version: 1, tasks: [good, { id: 5 }, null] }).tasks).toEqual([good]);
    expect(parseTaskStore('nonsense')).toEqual(emptyTaskStore());
    expect(parseTaskStore(undefined)).toEqual(emptyTaskStore());
  });
});

describe('TaskService', () => {
  function setup(stored: Record<string, unknown> = { [TASKS_ENABLED]: true }, allowed = true) {
    let now = NOW;
    const alarms = { create: vi.fn(async () => {}), clear: vi.fn(async () => true) };
    const notifications = { create: vi.fn(async () => ''), clear: vi.fn(async () => true) };
    const api = {
      storage: {
        local: {
          get: async (keys: string | null) =>
            keys === null ? { ...stored } : keys in stored ? { [keys]: stored[keys] } : {},
          set: async (next: Record<string, unknown>) =>
            void Object.assign(stored, structuredClone(next)),
          remove: async (keys: string[]) => keys.forEach((k) => delete stored[k]),
        },
      },
      alarms,
      permissions: { contains: async () => allowed },
      notifications,
    };
    const service = new TaskService(api as never, () => now);
    const tasks = () => (stored[TASKS_KEY] as TaskStore).tasks;
    return { service, stored, alarms, notifications, tasks, at: (value: number) => (now = value) };
  }
  const reminder = { title: 'Call', due: TODAY, dueTime: '12:00', remind: 60 };
  const eleven = new Date(2026, 10, 12, 11, 0).getTime();

  it('sets one alarm for the next reminder and shows it once', async () => {
    const x = setup();
    await x.service.command({ type: 'taskCreate', task: reminder });
    expect(x.alarms.create).toHaveBeenLastCalledWith(TASK_ALARM, { when: eleven });
    x.at(eleven + 1000);
    await x.service.tick();
    await x.service.tick();
    expect(x.notifications.create).toHaveBeenCalledTimes(1);
    expect(x.alarms.clear).toHaveBeenLastCalledWith(TASK_ALARM);
  });
  it('marks a reminder shown even when notifications are not allowed', async () => {
    const x = setup({ [TASKS_ENABLED]: true }, false);
    await x.service.command({ type: 'taskCreate', task: reminder });
    x.at(eleven);
    await x.service.tick();
    expect(x.notifications.create).not.toHaveBeenCalled();
    expect(x.tasks()[0]!.notified).toBeTruthy();
  });
  it('leaves reminders to Habit Wall when asked, but still marks them shown', async () => {
    const x = setup();
    await x.service.command({ type: 'taskCreate', task: reminder });
    // Set after the command, so its sync does not try to reach Habit Wall.
    x.stored[HABIT_WALL_SYNC] = { enabled: true, code: 'ABCDE-23456', muteReminders: true };
    x.at(eleven);
    await x.service.tick();
    expect(x.notifications.create).not.toHaveBeenCalled();
    expect(x.tasks()[0]!.notified).toBeTruthy();
  });
  it('still reminds when sync is off, even with reminders left to Habit Wall', async () => {
    const x = setup();
    await x.service.command({ type: 'taskCreate', task: reminder });
    x.stored[HABIT_WALL_SYNC] = { enabled: false, code: 'ABCDE-23456', muteReminders: true };
    x.at(eleven);
    await x.service.tick();
    expect(x.notifications.create).toHaveBeenCalledTimes(1);
  });
  it('schedules nothing while the feature is off', async () => {
    const x = setup({});
    await x.service.command({ type: 'taskCreate', task: reminder });
    expect(x.alarms.create).not.toHaveBeenCalled();
    x.at(eleven);
    await x.service.tick();
    expect(x.notifications.create).not.toHaveBeenCalled();
    expect(x.tasks()[0]!.notified).toBeUndefined();
  });
  it('handles the notification buttons', async () => {
    const x = setup();
    await x.service.command({ type: 'taskCreate', task: reminder });
    await x.service.command({ type: 'taskCreate', task: { kind: 'habit', title: 'Run' } });
    const [task, run] = x.tasks();
    await x.service.button('task:' + task!.id, 1);
    expect(x.tasks()[0]!.snoozeUntil).toBe(NOW + 3600000);
    await x.service.button('task:' + task!.id, 0);
    expect(x.tasks()[0]!.doneAt).toBe(NOW);
    await x.service.button('task:' + run!.id, 0);
    expect(x.tasks()[1]!.log).toEqual({ [TODAY]: 1 });
    await x.service.button('other', 0);
    expect(x.notifications.clear).toHaveBeenCalledTimes(3);
  });
  it('snoozes for the chosen length and names it on the button', async () => {
    const x = setup({ [TASKS_ENABLED]: true, [TASKS_SNOOZE]: 180 });
    await x.service.command({ type: 'taskCreate', task: reminder });
    x.at(eleven);
    await x.service.tick();
    const shown = x.notifications.create.mock.calls[0] as unknown as [
      string,
      { buttons: { title: string }[] },
    ];
    expect(shown[1].buttons[1]!.title).toBe('Snooze 3 hours');
    await x.service.button('task:' + x.tasks()[0]!.id, 1);
    expect(x.tasks()[0]!.snoozeUntil).toBe(eleven + 3 * 3600000);
  });
  it('until tomorrow, puts a task off by a day and lets a habit wait for its next day', async () => {
    const x = setup({ [TASKS_ENABLED]: true, [TASKS_SNOOZE]: 1440 });
    await x.service.command({ type: 'taskCreate', task: reminder });
    await x.service.command({
      type: 'taskCreate',
      task: { kind: 'habit', title: 'Run', remindAt: '10:30' },
    });
    x.at(eleven);
    await x.service.tick();
    const [task, run] = x.tasks();
    expect(run!.notified).toBe(TODAY);
    await x.service.button('task:' + task!.id, 1);
    await x.service.button('task:' + run!.id, 1);
    expect(x.tasks()[0]!.snoozeUntil).toBe(eleven + 86400000);
    expect(x.tasks()[1]!.snoozeUntil).toBeUndefined();
    // The habit rings again only at its own time tomorrow.
    expect(nextReminder(x.tasks()[1]!, eleven)!.at).toBe(timeOn(addDays(TODAY, 1), '10:30'));
    expect(x.notifications.clear).toHaveBeenCalledTimes(2);
  });
  it('reads an unknown snooze length as one hour', () => {
    expect(readSnooze(undefined)).toBe(60);
    expect(readSnooze(7)).toBe(60);
    expect(readSnooze(1440)).toBe(1440);
  });
  it('removes pictures no task uses, but not fresh uploads', async () => {
    const x = setup({
      [TASKS_ENABLED]: true,
      [ICON_KEY + 'used']: { data: 'a', at: 0 },
      [ICON_KEY + 'old']: { data: 'b', at: 0 },
      [ICON_KEY + 'fresh']: { data: 'c', at: NOW - 1000 },
    });
    await x.service.command({ type: 'taskCreate', task: { title: 'A', icon: 'img:used' } });
    await x.service.command({ type: 'taskCreate', task: { title: 'B' } });
    await x.service.command({ type: 'taskDelete', id: x.tasks()[1]!.id });
    expect(
      Object.keys(x.stored)
        .filter((k) => k.startsWith(ICON_KEY))
        .sort(),
    ).toEqual([ICON_KEY + 'fresh', ICON_KEY + 'used']);
  });
  it('runs commands one after another', async () => {
    const x = setup();
    await Promise.all(
      ['A', 'B', 'C', 'D'].map((title) =>
        x.service.command({ type: 'taskCreate', task: { title } }),
      ),
    );
    expect(x.tasks().map((t) => t.title)).toEqual(['A', 'B', 'C', 'D']);
  });
});
