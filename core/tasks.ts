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

export const HABIT_BAR = ['streak', 'rate', 'total', 'best', 'last'] as const;
export type HabitBarItem = (typeof HABIT_BAR)[number];
/** What a habit's info bar shows when it was never chosen. */
export const DEFAULT_BAR: HabitBarItem[] = ['streak', 'rate'];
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
  /** A named colour of the panel, or `#rrggbb` picked freely. */
  color: z.union([
    z.enum(['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange']),
    z.string().regex(/^#[0-9a-f]{6}$/i),
  ]),
  /** Habits: scheduled weekdays, 0 Monday … 6 Sunday. Unset means every day. */
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  /** Habits: how many times a week, on any days; replaces `days`. */
  weekly: z.number().int().min(1).max(7),
  /** Times-a-week habits: the weekday each week begins on, 0 Monday … 6 Sunday; Monday when unset. */
  weekFrom: z.number().int().min(0).max(6),
  /** Habits: the amount that completes a day (8 glasses); 1 when unset. */
  goal: z.number().int().min(1).max(100000),
  unit: z.string().trim().min(1).max(24),
  /** Habits: times a month, on any days; replaces `days` and `weekly`. */
  monthly: z.number().int().min(1).max(31),
  /** Habits: every this many days, counted from the first day. */
  interval: z.number().int().min(2).max(365),
  /** Habits: how much one tick adds towards the goal. */
  step: z.number().int().min(1).max(100000),
  /** Habits: show what is left of the goal instead of what is done. */
  countdown: z.boolean(),
  /** Habits: named parts of a day; the goal is doing all of them. */
  steps: z.array(z.string().trim().min(1).max(100)).min(2).max(20),
  /** Habits: a free label used to group and filter, e.g. Health. */
  category: z.string().trim().min(1).max(40),
  timeOfDay: z
    .array(z.enum(['morning', 'afternoon', 'evening']))
    .min(1)
    .max(3),
  /** Habits: the first day it counts, and the last; days outside are neither expected nor missed. */
  start: day,
  end: day,
  /** Habits: the text of the reminder instead of "Did you do it today?". */
  remindText: z.string().trim().min(1).max(200),
  /** Habits: the numbers its info bar shows. */
  bar: z.array(z.enum(HABIT_BAR)).max(HABIT_BAR.length),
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
  weekFrom: fields.weekFrom.optional(),
  goal: fields.goal.optional(),
  unit: fields.unit.optional(),
  monthly: fields.monthly.optional(),
  interval: fields.interval.optional(),
  step: fields.step.optional(),
  countdown: fields.countdown.optional(),
  steps: fields.steps.optional(),
  category: fields.category.optional(),
  timeOfDay: fields.timeOfDay.optional(),
  start: fields.start.optional(),
  end: fields.end.optional(),
  remindText: fields.remindText.optional(),
  bar: fields.bar.optional(),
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
  weekFrom: fields.weekFrom.nullable().optional(),
  goal: fields.goal.nullable().optional(),
  unit: fields.unit.nullable().optional(),
  monthly: fields.monthly.nullable().optional(),
  interval: fields.interval.nullable().optional(),
  step: fields.step.nullable().optional(),
  countdown: fields.countdown.nullable().optional(),
  steps: fields.steps.nullable().optional(),
  category: fields.category.nullable().optional(),
  timeOfDay: fields.timeOfDay.nullable().optional(),
  start: fields.start.nullable().optional(),
  end: fields.end.nullable().optional(),
  remindText: fields.remindText.nullable().optional(),
  bar: fields.bar.nullable().optional(),
});
export const taskSchema = taskInputSchema.extend({
  id: z.string().min(1).max(64),
  kind: z.enum(['task', 'habit']),
  createdAt: z.number(),
  updatedAt: z.number(),
  doneAt: z.number().optional(),
  /** Repeating tasks: how many times it was completed. */
  doneCount: z.number().int().min(0).optional(),
  /** Monthly tasks: the day of the month to return to, while `due` sits in a shorter month. */
  dueDay: z.number().int().min(29).max(31).optional(),
  /** Habits: day → amount done, or SKIPPED. */
  log: z.record(day, z.number().int().min(-1).max(100000)).optional(),
  /** When the reminder settings last changed; a reminder time before it never fires. */
  remindSetAt: z.number().optional(),
  /** The reminder already shown, so it is not shown twice. */
  notified: z.string().max(64).optional(),
  snoozeUntil: z.number().optional(),
  /**
   * Kept for Habit Wall, which syncs with Side Buddy: a habit to quit, the days it slipped and
   * a timer length. Side Buddy doesn't show habits to quit.
   */
  quit: z.boolean().optional(),
  slips: z.array(day).max(5000).optional(),
  minutes: z.number().int().min(1).max(1440).optional(),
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
  /** Deletes finished tasks: the ones named, or all of them. */
  z.object({ type: z.literal('taskClearDone'), ids: z.array(z.string()).optional() }),
  /**
   * Adds habits brought from another app. A habit whose id is already stored keeps its own
   * settings and gains the logged days it did not have yet.
   */
  z.object({ type: z.literal('taskImport'), tasks: z.array(taskSchema).max(TASK_LIMIT) }),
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
/** The day of the month a monthly task aims for; `dueDay` counts only while `due` is cut short. */
function wantedDay(task: Task, today: string) {
  const d = dayDate(task.due ?? today);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return d.getDate() === last ? Math.max(last, task.dueDay ?? 0) : d.getDate();
}
/**
 * The next deadline of a repeating task: stepped from the old one until it lies after today.
 * Months aim for day `wanted`, by default the day of the old deadline.
 */
export function nextDue(
  due: string | undefined,
  repeat: NonNullable<Task['repeat']>,
  today: string,
  wanted = dayDate(due ?? today).getDate(),
) {
  let next = due ?? today;
  const step = () => {
    if (repeat.unit === 'month') {
      const d = dayDate(next);
      const target = d.getMonth() + repeat.every;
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

type HabitShape = Pick<
  Task,
  'days' | 'weekly' | 'weekFrom' | 'monthly' | 'interval' | 'start' | 'end' | 'createdAt' | 'log'
>;
/** The amount that completes a day: every named step, or the goal, or one. */
export const habitGoal = (task: Pick<Task, 'goal' | 'steps'>) =>
  task.steps?.length ?? task.goal ?? 1;
/** How much one tick adds; a step-by-step habit ticks one step at a time. */
export const habitStep = (task: Pick<Task, 'step' | 'steps'>) =>
  task.steps ? 1 : (task.step ?? 1);
/** What a tick on that day writes: the next amount, or back to nothing once the goal is met. */
export function habitNext(task: Pick<Task, 'goal' | 'steps' | 'step'>, value: number) {
  const goal = habitGoal(task);
  const current = Math.max(0, value);
  return current >= goal ? 0 : Math.min(goal, current + habitStep(task));
}
/** The first day the habit is judged: its start, else its creation day or an earlier back-filled day. */
export function habitStart(task: Pick<Task, 'createdAt' | 'log' | 'start'>) {
  if (task.start) return task.start;
  let first = dayKey(task.createdAt);
  for (const key of Object.keys(task.log ?? {})) if (key < first) first = key;
  return first;
}
/** A habit counted per week or per month instead of per day. */
export type HabitPeriod = 'week' | 'month';
export const habitPeriod = (task: Pick<Task, 'weekly' | 'monthly'>): HabitPeriod | undefined =>
  task.monthly ? 'month' : task.weekly ? 'week' : undefined;
export const periodTarget = (task: Pick<Task, 'weekly' | 'monthly'>) =>
  task.monthly ?? task.weekly ?? 0;
/**
 * The first day of the week or month that holds `key`. A week begins on `from` (0 Monday …
 * 6 Sunday), so a habit can run Thursday to Wednesday instead of Monday to Sunday.
 */
export const periodStart = (key: string, unit: HabitPeriod, from = 0) =>
  unit === 'week' ? addDays(key, -((weekday(key) - from + 7) % 7)) : key.slice(0, 8) + '01';
/** The period of a habit that holds `key`, on the weekday its weeks begin. */
export const habitPeriodStart = (task: Pick<Task, 'weekFrom'>, key: string, unit: HabitPeriod) =>
  periodStart(key, unit, task.weekFrom ?? 0);
/** The last day of a period that starts on `start`. */
export const periodEnd = (start: string, unit: HabitPeriod) =>
  addDays(periodAfter(start, unit), -1);
const periodAfter = (start: string, unit: HabitPeriod) =>
  unit === 'week' ? addDays(start, 7) : periodStart(addDays(start, 31), 'month');
const periodBefore = (start: string, unit: HabitPeriod) =>
  unit === 'week' ? addDays(start, -7) : periodStart(addDays(start, -1), 'month');
/** Whether the habit is expected on that day. A times-a-week or -month habit can be done any day. */
export function scheduledOn(task: HabitShape, key: string) {
  if (key < habitStart(task) || (task.end && key > task.end)) return false;
  if (task.weekly || task.monthly) return true;
  if (task.interval)
    return dayDiff(task.start ?? dayKey(task.createdAt), key) % task.interval === 0;
  return !task.days?.length || task.days.includes(weekday(key));
}
/** The next days the habit is expected, from `from` on; for the editor's preview. */
export function nextScheduled(task: HabitShape, from: string, count = 5) {
  const days: string[] = [];
  for (
    let key = from, guard = 0;
    days.length < count && guard < 800;
    key = addDays(key, 1), guard++
  )
    if (scheduledOn(task, key)) days.push(key);
  return days;
}
/**
 * `due`: expected today or on a day still ahead. `covered`: a day of a week or month whose
 * target is already met, so nothing more is asked of it. `rest`: a day its weekdays or
 * interval leave out. `extra`: done on such a day anyway.
 */
export type CellState =
  | 'done'
  | 'partial'
  | 'missed'
  | 'skipped'
  | 'off'
  | 'future'
  | 'before'
  | 'due'
  | 'covered'
  | 'rest'
  | 'extra';
export interface HabitCell {
  day: string;
  state: CellState;
  value: number;
  /** 0–4, how full the day is; a yes/no habit is 0 or 4. */
  level: number;
}
/** A day within the habit's dates that its weekdays or interval leave out. */
function restDay(task: HabitShape, key: string) {
  if (task.weekly || task.monthly) return false;
  if (key < habitStart(task) || (task.end && key > task.end)) return false;
  return !scheduledOn(task, key);
}
export function habitCell(task: Task, key: string, today: string): HabitCell {
  const value = task.log?.[key] ?? 0;
  const goal = habitGoal(task);
  const cell = (state: CellState, level = 0): HabitCell => ({ day: key, state, value, level });
  if (key <= today) {
    if (value === SKIPPED) return cell('skipped');
    if (value >= goal) return cell(restDay(task, key) ? 'extra' : 'done', 4);
    if (value > 0) return cell('partial', Math.max(1, Math.min(3, Math.ceil((value / goal) * 3))));
    if (key < habitStart(task)) return cell('before');
  }
  if (restDay(task, key)) return cell('rest');
  if (!scheduledOn(task, key)) return cell(key > today ? 'future' : 'off');
  const unit = habitPeriod(task);
  if (unit) {
    // A week or month is judged as a whole: once its target is met every other day is covered;
    // a past one that fell short is missed; the current one is open until it ends.
    const start = habitPeriodStart(task, key, unit);
    // Days of a later week or month are not asked for yet.
    if (key > today && start > habitPeriodStart(task, today, unit)) return cell('future');
    if (periodDone(task, start, unit) >= periodTarget(task)) return cell('covered');
    if (periodEnd(start, unit) < today) return cell('missed');
    return cell(key >= today ? 'due' : 'off');
  }
  return cell(key >= today ? 'due' : 'missed');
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
/** Completed days in the week or month that starts on `start`. */
function periodDone(task: Task, start: string, unit: HabitPeriod) {
  let done = 0;
  for (let key = start, end = periodAfter(start, unit); key < end; key = addDays(key, 1))
    if (doneOn(task, key)) done++;
  return done;
}
export interface HabitStats {
  /** Consecutive scheduled days done, or consecutive weeks or months that met their target. */
  streak: number;
  streakUnit: 'day' | HabitPeriod;
  /** Share of scheduled days done within the range, 0–100; skipped days are left out. */
  rate: number;
  doneToday: boolean;
  /** Times-a-week and -month habits: completed days in the current week or month. */
  weekDone: number;
  total: number;
  /** The longest run so far, in the streak's unit. */
  best: number;
  /** Days done within the range, and how many were expected. */
  done: number;
  expected: number;
  /** The last day it was done, if ever. */
  last?: string;
  /** Times-a-week and -month habits: the last day of the current week or month. */
  periodEnd?: string;
  /** The next day it is expected and not yet done, today included; none once the habit ends. */
  next?: string;
}
export function habitStats(task: Task, range: number, today: string): HabitStats {
  const start = habitStart(task);
  // An ended habit is judged up to its last day.
  const until = task.end && task.end < today ? task.end : today;
  const unit = habitPeriod(task);
  const target = periodTarget(task);
  let streak = 0;
  if (unit) {
    // The current period counts once it meets the target; until then it does not break the run.
    let at = habitPeriodStart(task, until, unit);
    if (periodDone(task, at, unit) >= target) streak++;
    for (let guard = 0; guard < 520; guard++) {
      at = periodBefore(at, unit);
      if (periodAfter(at, unit) <= start || periodDone(task, at, unit) < target) break;
      streak++;
    }
  } else {
    for (
      let key = until, guard = 0;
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
  const first = from < start ? start : from;
  for (let key = first; key <= until; key = addDays(key, 1)) {
    if (task.log?.[key] === SKIPPED) continue;
    if (doneOn(task, key)) {
      done++;
      scheduled++;
    } else if (!unit && scheduledOn(task, key) && key !== today) scheduled++;
  }
  if (unit) {
    // Expected completions: the target for every period the range touches.
    let periods = 0;
    for (
      let at = habitPeriodStart(task, first, unit);
      at <= until && periods < 600;
      at = periodAfter(at, unit)
    )
      periods++;
    scheduled = Math.max(1, periods) * target;
    done = 0;
    for (
      let at = habitPeriodStart(task, first, unit), n = 0;
      at <= until && n < 600;
      at = periodAfter(at, unit), n++
    )
      done += Math.min(target, periodDone(task, at, unit));
  }
  let best = 0,
    run = 0;
  if (unit) {
    const current = habitPeriodStart(task, until, unit);
    for (
      let at = habitPeriodStart(task, start, unit), guard = 0;
      at <= current && guard < 600;
      at = periodAfter(at, unit), guard++
    ) {
      if (periodDone(task, at, unit) >= target) best = Math.max(best, ++run);
      else if (at !== current) run = 0;
    }
  } else {
    for (let key = start, guard = 0; key <= until && guard < 3660; key = addDays(key, 1), guard++) {
      if (!scheduledOn(task, key) || task.log?.[key] === SKIPPED) continue;
      if (doneOn(task, key)) best = Math.max(best, ++run);
      else if (key !== today) run = 0;
    }
  }
  const goal = habitGoal(task);
  // A week or month already met asks again from the next one; a day done asks from tomorrow.
  const ask = unit
    ? periodDone(task, habitPeriodStart(task, today, unit), unit) >= target
      ? periodAfter(habitPeriodStart(task, today, unit), unit)
      : today
    : doneOn(task, today) || task.log?.[today] === SKIPPED
      ? addDays(today, 1)
      : today;
  const upcoming = nextScheduled(task, ask, 1)[0];
  let last: string | undefined;
  for (const [key, value] of Object.entries(task.log ?? {}))
    if (value >= goal && key <= today && (!last || key > last)) last = key;
  return {
    best: Math.max(best, streak),
    done,
    expected: scheduled,
    streak,
    streakUnit: unit ?? 'day',
    rate: scheduled ? Math.round((done / scheduled) * 100) : 0,
    doneToday: doneOn(task, today),
    weekDone: unit ? periodDone(task, habitPeriodStart(task, today, unit), unit) : 0,
    total: Object.values(task.log ?? {}).filter((v) => v >= goal).length,
    ...(last ? { last } : {}),
    ...(unit ? { periodEnd: periodEnd(habitPeriodStart(task, today, unit), unit) } : {}),
    ...(upcoming ? { next: upcoming } : {}),
  };
}
/** Habits still waiting for a mark on that day. */
export function habitPending(task: Task, today: string) {
  if (task.kind !== 'habit' || task.quit || !scheduledOn(task, today) || doneOn(task, today))
    return false;
  if (task.log?.[today] === SKIPPED) return false;
  const unit = habitPeriod(task);
  return !(
    unit && periodDone(task, habitPeriodStart(task, today, unit), unit) >= periodTarget(task)
  );
}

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
  if (task.quit) return undefined;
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
  'weekFrom',
  'monthly',
  'interval',
  'start',
  'end',
] as const;
/** A habit follows one schedule at a time; setting one clears the others. */
const SCHEDULES = ['days', 'weekly', 'monthly', 'interval'] as const;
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
        const changed = JSON.stringify(task[key] ?? null) !== JSON.stringify(value);
        if (changed && (REMINDER_FIELDS as readonly string[]).includes(key)) reminderChanged = true;
        // A new deadline or repeat sets its own day of the month.
        if (changed && (key === 'due' || key === 'repeat')) delete task.dueDay;
        if (value === null) delete task[key];
        else task[key] = value;
      }
      // One schedule at a time: weekdays, times a week or a month, or every few days.
      const chosen = SCHEDULES.find((key) => command.patch[key]);
      if (chosen) for (const key of SCHEDULES) if (key !== chosen) delete task[key];
      // The day a week begins only matters to a times-a-week habit.
      if (!task.weekly) delete task.weekFrom;
      // Named steps set the goal themselves.
      if (task.steps) {
        delete task.goal;
        delete task.step;
      }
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
        const wanted = wantedDay(task, today);
        task.due = nextDue(task.due, task.repeat, today, wanted);
        if (task.repeat.unit === 'month' && dayDate(task.due).getDate() < wanted)
          task.dueDay = wanted;
        else delete task.dueDay;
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
      store.tasks = store.tasks.filter(
        (t) => !t.doneAt || (command.ids && !command.ids.includes(t.id)),
      );
      return store;
    case 'taskImport': {
      const added = command.tasks.filter((t) => !store.tasks.some((s) => s.id === t.id));
      if (store.tasks.length + added.length > TASK_LIMIT)
        throw Error('Too many tasks. Delete finished ones first.');
      for (const incoming of command.tasks) {
        const task = store.tasks.find((t) => t.id === incoming.id);
        if (!task || task.kind !== 'habit') continue;
        const log = { ...task.log };
        let changed = false;
        for (const [key, value] of Object.entries(incoming.log ?? {}))
          if (log[key] === undefined && key <= today) {
            log[key] = value;
            changed = true;
          }
        if (changed) {
          task.log = log;
          task.updatedAt = now;
        }
      }
      store.tasks.push(...added.map((t) => ({ ...t, remindSetAt: now })));
      return store;
    }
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
