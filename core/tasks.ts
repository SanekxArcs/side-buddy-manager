import { z } from 'zod';

/**
 * Tasks and habits. Kept in their own storage key, outside the tree state: the tree is copied
 * whole into undo history and snapshots, and tasks must not ride along with every tab change.
 * Days are local calendar days written as YYYY-MM-DD; times of day as HH:MM.
 */
export const TASKS_KEY = 'sideBuddyTasks';
export const TASK_LIMIT = 5000;
export const HABIT_RANGES = [30, 60, 90, 180, 365] as const;
export type HabitRange = (typeof HABIT_RANGES)[number];
/** A day logged with this value was skipped on purpose: it neither counts nor breaks a streak. */
export const SKIPPED = -1;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const repeatSchema = z.object({
  unit: z.enum(['day', 'week', 'month']),
  every: z.number().int().min(1).max(365),
});
const linkSchema = z.object({ url: z.string().min(1).max(4000), title: z.string().max(500) });
/** What the editor may set; the reducer owns ids, timestamps and reminder bookkeeping. */
const fields = {
  title: z.string().trim().min(1).max(500),
  notes: z.string().max(5000),
  /** The folder, workspace or tab the task belongs to. A missing entry reads as "no project". */
  nodeId: z.string().min(1).max(128),
  /** 1 low · 2 normal · 3 high · 4 urgent. */
  priority: z.number().int().min(1).max(4),
  due: day,
  dueTime: clock,
  /** Tasks: minutes before the deadline to remind. */
  remind: z
    .number()
    .int()
    .min(0)
    .max(60 * 24 * 30),
  /** Habits: the time of day to ask whether it is done. */
  remindAt: clock,
  repeat: repeatSchema,
  /**
   * Tasks: a reminder of its own, apart from the deadline. With `day` it rings once on that
   * day; without, every day or on the listed weekdays (0 Monday … 6 Sunday) until done.
   */
  alarm: z.object({
    time: clock,
    day: day.optional(),
    days: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
  }),
  links: z.array(linkSchema).max(50),
  /** An emoji, or `img:<id>` for an uploaded picture. */
  icon: z.string().min(1).max(64),
  color: z.enum(['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange']),
  /** Habits: scheduled weekdays, 0 Monday … 6 Sunday. Unset means every day. */
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  /** Habits: how many times a week, on any days; replaces `days`. */
  weekly: z.number().int().min(1).max(7),
  /** Habits: the amount that completes a day (8 glasses); 1 when unset. */
  goal: z.number().int().min(1).max(100000),
  unit: z.string().trim().min(1).max(24),
};
export const taskInputSchema = z.object({
  kind: z.enum(['task', 'habit']).default('task'),
  title: fields.title,
  notes: fields.notes.optional(),
  nodeId: fields.nodeId.optional(),
  priority: fields.priority.optional(),
  due: fields.due.optional(),
  dueTime: fields.dueTime.optional(),
  remind: fields.remind.optional(),
  remindAt: fields.remindAt.optional(),
  repeat: fields.repeat.optional(),
  alarm: fields.alarm.optional(),
  links: fields.links.optional(),
  icon: fields.icon.optional(),
  color: fields.color.optional(),
  days: fields.days.optional(),
  weekly: fields.weekly.optional(),
  goal: fields.goal.optional(),
  unit: fields.unit.optional(),
});
/** An edit: a field left out is kept, `null` clears it. */
export const taskPatchSchema = z.object({
  title: fields.title.optional(),
  notes: fields.notes.nullable().optional(),
  nodeId: fields.nodeId.nullable().optional(),
  priority: fields.priority.nullable().optional(),
  due: fields.due.nullable().optional(),
  dueTime: fields.dueTime.nullable().optional(),
  remind: fields.remind.nullable().optional(),
  remindAt: fields.remindAt.nullable().optional(),
  repeat: fields.repeat.nullable().optional(),
  alarm: fields.alarm.nullable().optional(),
  links: fields.links.nullable().optional(),
  icon: fields.icon.nullable().optional(),
  color: fields.color.nullable().optional(),
  days: fields.days.nullable().optional(),
  weekly: fields.weekly.nullable().optional(),
  goal: fields.goal.nullable().optional(),
  unit: fields.unit.nullable().optional(),
});
export const taskSchema = taskInputSchema.extend({
  id: z.string().min(1).max(64),
  kind: z.enum(['task', 'habit']),
  createdAt: z.number(),
  updatedAt: z.number(),
  doneAt: z.number().optional(),
  /** Repeating tasks: how many times it was completed. */
  doneCount: z.number().int().min(0).optional(),
  /** Habits: day → amount done, or SKIPPED. */
  log: z.record(day, z.number().int().min(-1).max(100000)).optional(),
  /** When the reminder settings last changed; a reminder time before it never fires. */
  remindSetAt: z.number().optional(),
  /** The reminder already shown, so it is not shown twice. */
  notified: z.string().max(64).optional(),
  snoozeUntil: z.number().optional(),
});
export type Task = z.infer<typeof taskSchema>;
export type TaskInput = z.input<typeof taskInputSchema>;
export type TaskPatch = z.infer<typeof taskPatchSchema>;
export const taskStoreSchema = z.object({
  version: z.literal(1),
  tasks: z.array(taskSchema).max(TASK_LIMIT),
});
export type TaskStore = z.infer<typeof taskStoreSchema>;
export const emptyTaskStore = (): TaskStore => ({ version: 1, tasks: [] });
/** Reads whatever is stored; damaged entries are dropped one by one instead of losing all. */
export function parseTaskStore(raw: unknown): TaskStore {
  const whole = taskStoreSchema.safeParse(raw);
  if (whole.success) return whole.data;
  const list = (raw as { tasks?: unknown } | undefined)?.tasks;
  if (!Array.isArray(list)) return emptyTaskStore();
  const tasks: Task[] = [];
  for (const item of list.slice(0, TASK_LIMIT)) {
    const one = taskSchema.safeParse(item);
    if (one.success) tasks.push(one.data);
  }
  return { version: 1, tasks };
}

export const taskCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('taskCreate'), task: taskInputSchema }),
  z.object({ type: z.literal('taskEdit'), id: z.string(), patch: taskPatchSchema }),
  z.object({ type: z.literal('taskDone'), id: z.string(), done: z.boolean() }),
  z.object({ type: z.literal('taskDelete'), id: z.string() }),
  /** Puts back a task exactly as it was (undo of a delete or of a completion). */
  z.object({ type: z.literal('taskPut'), task: taskSchema }),
  z.object({ type: z.literal('taskClearDone') }),
  z.object({
    type: z.literal('habitLog'),
    id: z.string(),
    day,
    /** The amount for that day; 0 clears it, SKIPPED marks a skip. */
    value: z.number().int().min(-1).max(100000),
  }),
  z.object({
    type: z.literal('taskSnooze'),
    id: z.string(),
    minutes: z.number().int().min(1).max(10080),
  }),
  /** The worker marks reminders it has shown. */
  z.object({
    type: z.literal('taskNotified'),
    marks: z.array(z.object({ id: z.string(), key: z.string().max(64) })).max(TASK_LIMIT),
  }),
]);
export type TaskCommand = z.input<typeof taskCommandSchema>;
export const isTaskCommand = (type: string) => type.startsWith('task') || type === 'habitLog';

// ---------- days ----------

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (date: Date | number) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** Local midnight of a day key. */
export function dayDate(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}
export function addDays(key: string, amount: number) {
  const d = dayDate(key);
  d.setDate(d.getDate() + amount);
  return dayKey(d);
}
/** Whole days from `from` to `to`; daylight-saving shifts do not change the count. */
export const dayDiff = (from: string, to: string) =>
  Math.round((dayDate(to).getTime() - dayDate(from).getTime()) / 86400000);
/** 0 Monday … 6 Sunday. */
export const weekday = (key: string) => (dayDate(key).getDay() + 6) % 7;
export const weekStart = (key: string) => addDays(key, -weekday(key));
export function timeOn(key: string, time: string) {
  const d = dayDate(key);
  const [h, m] = time.split(':').map(Number);
  d.setHours(h!, m!, 0, 0);
  return d.getTime();
}

// ---------- tasks ----------

/** A deadline without a time lasts until the end of its day. */
export function dueAt(task: Pick<Task, 'due' | 'dueTime'>): number | undefined {
  if (!task.due) return undefined;
  return task.dueTime
    ? timeOn(task.due, task.dueTime)
    : dayDate(addDays(task.due, 1)).getTime() - 1;
}
export type DueState = 'none' | 'overdue' | 'today' | 'soon' | 'later';
/** How close the deadline is: `soon` is within three days. */
export function dueState(task: Pick<Task, 'due' | 'dueTime'>, now: number): DueState {
  const at = dueAt(task);
  if (at === undefined || !task.due) return 'none';
  if (at < now) return 'overdue';
  const days = dayDiff(dayKey(now), task.due);
  return days <= 0 ? 'today' : days <= 3 ? 'soon' : 'later';
}
export type TaskGroup = 'overdue' | 'today' | 'upcoming' | 'undated' | 'done';
export const TASK_GROUPS: TaskGroup[] = ['overdue', 'today', 'upcoming', 'undated', 'done'];
export function taskGroup(task: Task, now: number): TaskGroup {
  if (task.doneAt) return 'done';
  const state = dueState(task, now);
  return state === 'none'
    ? 'undated'
    : state === 'overdue'
      ? 'overdue'
      : state === 'today'
        ? 'today'
        : 'upcoming';
}
/** Earliest deadline first, then higher priority, then older first; done tasks newest first. */
export function compareTasks(a: Task, b: Task) {
  if (a.doneAt || b.doneAt) return (b.doneAt ?? 0) - (a.doneAt ?? 0);
  const due = (dueAt(a) ?? Infinity) - (dueAt(b) ?? Infinity);
  if (due) return due;
  return (b.priority ?? 0) - (a.priority ?? 0) || a.createdAt - b.createdAt;
}
export function groupTasks(tasks: Task[], now: number): Record<TaskGroup, Task[]> {
  const groups: Record<TaskGroup, Task[]> = {
    overdue: [],
    today: [],
    upcoming: [],
    undated: [],
    done: [],
  };
  for (const task of tasks) if (task.kind === 'task') groups[taskGroup(task, now)].push(task);
  for (const list of Object.values(groups)) list.sort(compareTasks);
  return groups;
}
/** The next deadline of a repeating task: stepped from the old one until it lies after today. */
export function nextDue(
  due: string | undefined,
  repeat: NonNullable<Task['repeat']>,
  today: string,
) {
  let next = due ?? today;
  const step = () => {
    if (repeat.unit === 'month') {
      const d = dayDate(next);
      const target = d.getMonth() + repeat.every;
      const wanted = dayDate(due ?? today).getDate();
      // The 31st repeats on the last day of shorter months, not on the 1st–3rd of the next.
      const last = new Date(d.getFullYear(), target + 1, 0).getDate();
      next = dayKey(new Date(d.getFullYear(), target, Math.min(wanted, last)));
    } else next = addDays(next, repeat.every * (repeat.unit === 'week' ? 7 : 1));
  };
  step();
  for (let guard = 0; next <= today && guard < 5000; guard++) step();
  return next;
}
/** Open tasks per tree entry, and how many of them are overdue; for badges on folders. */
export function taskCounts(tasks: Task[], now: number) {
  const counts = new Map<string, { open: number; overdue: number }>();
  for (const task of tasks) {
    if (task.kind !== 'task' || task.doneAt || !task.nodeId) continue;
    const entry = counts.get(task.nodeId) ?? { open: 0, overdue: 0 };
    entry.open++;
    if (dueState(task, now) === 'overdue') entry.overdue++;
    counts.set(task.nodeId, entry);
  }
  return counts;
}

// ---------- habits ----------

export const habitGoal = (task: Pick<Task, 'goal'>) => task.goal ?? 1;
/** Whether the habit is expected on that day. A times-a-week habit can be done any day. */
export const scheduledOn = (task: Pick<Task, 'days' | 'weekly'>, key: string) =>
  task.weekly ? true : !task.days?.length || task.days.includes(weekday(key));
export type CellState = 'done' | 'partial' | 'missed' | 'skipped' | 'off' | 'future' | 'before';
export interface HabitCell {
  day: string;
  state: CellState;
  value: number;
  /** 0–4, how full the day is; a yes/no habit is 0 or 4. */
  level: number;
}
/** The first day the habit can be judged: its creation day, or an earlier back-filled day. */
export function habitStart(task: Pick<Task, 'createdAt' | 'log'>) {
  let first = dayKey(task.createdAt);
  for (const key of Object.keys(task.log ?? {})) if (key < first) first = key;
  return first;
}
export function habitCell(task: Task, key: string, today: string): HabitCell {
  const value = task.log?.[key] ?? 0;
  const goal = habitGoal(task);
  const cell = (state: CellState, level = 0): HabitCell => ({ day: key, state, value, level });
  if (key > today) return cell('future');
  if (value === SKIPPED) return cell('skipped');
  if (value >= goal) return cell('done', 4);
  if (value > 0) return cell('partial', Math.max(1, Math.min(3, Math.ceil((value / goal) * 3))));
  if (key < habitStart(task)) return cell('before');
  if (!scheduledOn(task, key) || task.weekly) return cell('off');
  return cell(key === today ? 'off' : 'missed');
}
/**
 * Whole weeks, Monday first, covering the last `range` days and ending with this week; the
 * grid draws one column per week.
 */
export function habitWeeks(task: Task, range: number, today: string): HabitCell[][] {
  const first = weekStart(addDays(today, -(range - 1)));
  const last = addDays(weekStart(today), 6);
  const weeks: HabitCell[][] = [];
  for (let key = first; key <= last; key = addDays(key, 7))
    weeks.push(Array.from({ length: 7 }, (_, i) => habitCell(task, addDays(key, i), today)));
  return weeks;
}
const doneOn = (task: Task, key: string) => (task.log?.[key] ?? 0) >= habitGoal(task);
/** Completed days in the week that starts on `monday`. */
const weekDone = (task: Task, monday: string) =>
  Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((key) => doneOn(task, key)).length;
export interface HabitStats {
  /** Consecutive scheduled days done, or consecutive weeks that met the weekly target. */
  streak: number;
  streakUnit: 'day' | 'week';
  /** Share of scheduled days done within the range, 0–100; skipped days are left out. */
  rate: number;
  doneToday: boolean;
  /** Times a week habits: completed days this week. */
  weekDone: number;
  total: number;
  /** The longest run so far, in the streak's unit. */
  best: number;
  /** Days done within the range, and how many were expected. */
  done: number;
  expected: number;
}
export function habitStats(task: Task, range: number, today: string): HabitStats {
  const start = habitStart(task);
  let streak = 0;
  if (task.weekly) {
    // This week counts once it meets the target; until then it does not break the run.
    let monday = weekStart(today);
    if (weekDone(task, monday) >= task.weekly) streak++;
    for (let guard = 0; guard < 520; guard++) {
      monday = addDays(monday, -7);
      if (addDays(monday, 6) < start || weekDone(task, monday) < task.weekly) break;
      streak++;
    }
  } else {
    for (
      let key = today, guard = 0;
      key >= start && guard < 3660;
      key = addDays(key, -1), guard++
    ) {
      if (!scheduledOn(task, key) || task.log?.[key] === SKIPPED) continue;
      if (doneOn(task, key)) streak++;
      else if (key !== today) break;
    }
  }
  let scheduled = 0,
    done = 0;
  const from = addDays(today, -(range - 1));
  for (let key = from < start ? start : from; key <= today; key = addDays(key, 1)) {
    if (task.log?.[key] === SKIPPED) continue;
    if (doneOn(task, key)) {
      done++;
      scheduled++;
    } else if (!task.weekly && scheduledOn(task, key) && key !== today) scheduled++;
  }
  if (task.weekly) {
    // Expected completions: the weekly target for every week the range touches.
    const weeks = Math.max(1, Math.ceil((dayDiff(from < start ? start : from, today) + 1) / 7));
    scheduled = Math.max(done, weeks * task.weekly);
  }
  let best = 0,
    run = 0;
  if (task.weekly) {
    const thisWeek = weekStart(today);
    for (
      let monday = weekStart(start), guard = 0;
      monday <= thisWeek && guard < 520;
      monday = addDays(monday, 7), guard++
    ) {
      if (weekDone(task, monday) >= task.weekly) best = Math.max(best, ++run);
      else if (monday !== thisWeek) run = 0;
    }
  } else {
    for (let key = start, guard = 0; key <= today && guard < 3660; key = addDays(key, 1), guard++) {
      if (!scheduledOn(task, key) || task.log?.[key] === SKIPPED) continue;
      if (doneOn(task, key)) best = Math.max(best, ++run);
      else if (key !== today) run = 0;
    }
  }
  return {
    best: Math.max(best, streak),
    done,
    expected: scheduled,
    streak,
    streakUnit: task.weekly ? 'week' : 'day',
    rate: scheduled ? Math.round((done / scheduled) * 100) : 0,
    doneToday: doneOn(task, today),
    weekDone: weekDone(task, weekStart(today)),
    total: Object.values(task.log ?? {}).filter((v) => v >= habitGoal(task)).length,
  };
}
/** Habits still waiting for a mark today. */
export const habitPending = (task: Task, today: string) =>
  task.kind === 'habit' &&
  scheduledOn(task, today) &&
  !doneOn(task, today) &&
  task.log?.[today] !== SKIPPED &&
  !(task.weekly && weekDone(task, weekStart(today)) >= task.weekly);

// ---------- reminders ----------

export interface Reminder {
  id: string;
  at: number;
  /** Identifies this occurrence, stored in `notified` once shown. */
  key: string;
}
/** A deadline without a time reminds as if it were due at this hour. */
export const DEFAULT_DUE_TIME = '09:00';
/** The reminder that is due or still ahead for one task, if any. */
export function nextReminder(task: Task, now: number): Reminder | undefined {
  const setAt = task.remindSetAt ?? task.createdAt;
  if (task.kind === 'task') {
    if (task.doneAt) return undefined;
    if (task.alarm) {
      const { time, day: on, days } = task.alarm;
      const today = dayKey(now);
      if (on) {
        const key = `on|${on}|${time}`;
        if (task.snoozeUntil) return { id: task.id, at: task.snoozeUntil, key };
        if (task.notified === key) return undefined;
        const at = timeOn(on, time);
        return at < setAt ? undefined : { id: task.id, at, key };
      }
      if (task.snoozeUntil) return { id: task.id, at: task.snoozeUntil, key: `every|${today}` };
      for (let i = 0; i < 8; i++) {
        const key = addDays(today, i);
        if (days && !days.includes(weekday(key))) continue;
        const at = timeOn(key, time);
        const mark = `every|${key}`;
        if (at < setAt || (task.notified?.startsWith('every|') && task.notified >= mark)) continue;
        return { id: task.id, at, key: mark };
      }
      return undefined;
    }
    if (task.remind === undefined || !task.due) return undefined;
    const key = `${task.due}|${task.dueTime ?? ''}|${task.remind}`;
    if (task.snoozeUntil) return { id: task.id, at: task.snoozeUntil, key };
    if (task.notified === key) return undefined;
    const at = timeOn(task.due, task.dueTime ?? DEFAULT_DUE_TIME) - task.remind * 60000;
    // A reminder set for a moment already gone would fire at once; it stays silent instead.
    return at < setAt ? undefined : { id: task.id, at, key };
  }
  if (!task.remindAt) return undefined;
  const today = dayKey(now);
  if (task.snoozeUntil) return { id: task.id, at: task.snoozeUntil, key: today };
  for (let i = 0; i < 8; i++) {
    const key = addDays(today, i);
    const at = timeOn(key, task.remindAt);
    if (at < setAt || (task.notified ?? '') >= key || !habitPending(task, key)) continue;
    return { id: task.id, at, key };
  }
  return undefined;
}
export function reminders(store: TaskStore, now: number) {
  const all = store.tasks.flatMap((task) => nextReminder(task, now) ?? []);
  return {
    due: all.filter((r) => r.at <= now),
    next: all
      .filter((r) => r.at > now)
      .reduce<
        number | undefined
      >((min, r) => (min === undefined || r.at < min ? r.at : min), undefined),
  };
}

// ---------- reducer ----------

const REMINDER_FIELDS = [
  'due',
  'dueTime',
  'remind',
  'alarm',
  'remindAt',
  'days',
  'weekly',
] as const;
function find(store: TaskStore, id: string) {
  const task = store.tasks.find((t) => t.id === id);
  if (!task) throw Error('This task no longer exists.');
  return task;
}
/** Applies one command and returns the new store; the input is not changed. */
export function applyTaskCommand(
  current: TaskStore,
  raw: TaskCommand,
  now: number,
  newId: () => string = () => crypto.randomUUID(),
): TaskStore {
  const command = taskCommandSchema.parse(raw);
  const store: TaskStore = structuredClone(current);
  const today = dayKey(now);
  switch (command.type) {
    case 'taskCreate': {
      if (store.tasks.length >= TASK_LIMIT)
        throw Error('Too many tasks. Delete finished ones first.');
      store.tasks.push({
        ...command.task,
        id: newId(),
        createdAt: now,
        updatedAt: now,
        remindSetAt: now,
      });
      return store;
    }
    case 'taskPut': {
      const index = store.tasks.findIndex((t) => t.id === command.task.id);
      if (index >= 0) store.tasks[index] = command.task;
      else if (store.tasks.length >= TASK_LIMIT)
        throw Error('Too many tasks. Delete finished ones first.');
      else store.tasks.push(command.task);
      return store;
    }
    case 'taskEdit': {
      const task = find(store, command.id) as Record<string, unknown> & Task;
      let reminderChanged = false;
      for (const [key, value] of Object.entries(command.patch)) {
        if (value === undefined) continue;
        if (
          (REMINDER_FIELDS as readonly string[]).includes(key) &&
          JSON.stringify(task[key] ?? null) !== JSON.stringify(value)
        )
          reminderChanged = true;
        if (value === null) delete task[key];
        else task[key] = value;
      }
      // One schedule at a time: weekdays and times-a-week exclude each other.
      if (command.patch.weekly) delete task.days;
      else if (command.patch.days) delete task.weekly;
      if (!task.due) delete task.dueTime;
      if (reminderChanged) {
        task.remindSetAt = now;
        delete task.notified;
        delete task.snoozeUntil;
      }
      task.updatedAt = now;
      return store;
    }
    case 'taskDone': {
      const task = find(store, command.id);
      if (task.kind !== 'task') throw Error('Habits are marked per day.');
      delete task.snoozeUntil;
      if (command.done && task.repeat) {
        // A repeating task moves to its next deadline instead of closing.
        task.due = nextDue(task.due, task.repeat, today);
        task.doneCount = (task.doneCount ?? 0) + 1;
        task.remindSetAt = now;
        delete task.notified;
      } else if (command.done) task.doneAt = now;
      else delete task.doneAt;
      task.updatedAt = now;
      return store;
    }
    case 'taskDelete':
      find(store, command.id);
      store.tasks = store.tasks.filter((t) => t.id !== command.id);
      return store;
    case 'taskClearDone':
      store.tasks = store.tasks.filter((t) => !t.doneAt);
      return store;
    case 'habitLog': {
      const task = find(store, command.id);
      if (task.kind !== 'habit') throw Error('Only habits are marked per day.');
      if (command.day > today) throw Error('A day ahead cannot be marked yet.');
      const log = { ...task.log };
      if (command.value === 0) delete log[command.day];
      else log[command.day] = command.value;
      task.log = log;
      if (command.day === today) delete task.snoozeUntil;
      task.updatedAt = now;
      return store;
    }
    case 'taskSnooze': {
      const task = find(store, command.id);
      task.snoozeUntil = now + command.minutes * 60000;
      delete task.notified;
      return store;
    }
    case 'taskNotified': {
      for (const mark of command.marks) {
        const task = store.tasks.find((t) => t.id === mark.id);
        if (!task) continue;
        task.notified = mark.key;
        delete task.snoozeUntil;
      }
      return store;
    }
  }
}
