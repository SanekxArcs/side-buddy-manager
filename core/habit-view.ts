import { z } from 'zod';
import { habitPending, habitStats, scheduledOn, type Task } from './tasks';

/**
 * How the Habits view looks, plus the categories and parts of the day habits are sorted into.
 * One object in chrome.storage.local, so every open panel follows a change at once and a full
 * backup carries it. Every field has a default, so a value written by an older version, or a
 * damaged one, still reads.
 */
export const HABIT_VIEW_KEY = 'habitView';
export const HABIT_LAYOUTS = ['tile', 'grid', 'list'] as const;
export type HabitLayout = (typeof HABIT_LAYOUTS)[number];
export const HABIT_SORTS = ['created', 'name', 'streak', 'pending'] as const;
export type HabitSort = (typeof HABIT_SORTS)[number];
export const HABIT_FILTERS = ['all', 'today', 'pending', 'now'] as const;
export type HabitFilter = (typeof HABIT_FILTERS)[number];
export const HABIT_GROUPS = ['none', 'timeOfDay', 'category'] as const;
export type HabitGroup = (typeof HABIT_GROUPS)[number];
export const DAY_PARTS = ['morning', 'afternoon', 'evening'] as const;
export type DayPart = (typeof DAY_PARTS)[number];
export const CATEGORY_LIMIT = 50;

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const flag = (on: boolean) => z.boolean().catch(on);
const categorySchema = z.object({
  name: z.string().trim().min(1).max(40),
  /** An emoji shown before the name. */
  icon: z.string().max(16).optional(),
});
export type HabitCategory = z.infer<typeof categorySchema>;
export const DEFAULT_CATEGORIES: HabitCategory[] = [
  { name: 'Health', icon: '❤️' },
  { name: 'Fitness', icon: '🏋️' },
  { name: 'Study', icon: '📚' },
  { name: 'Mindfulness', icon: '🧘' },
  { name: 'Finance', icon: '💰' },
];
export const habitViewSchema = z.object({
  /** tile: one habit per row with its full grid · grid: cards side by side · list: rows, no grid. */
  layout: z.enum(HABIT_LAYOUTS).catch('tile'),
  /** The look of the button that ticks a day. */
  check: z.enum(['circle', 'square', 'classic']).catch('circle'),
  /** The tick button before the name instead of after it, for the left hand. */
  checkLeft: flag(false),
  dayLabels: flag(true),
  monthLabels: flag(true),
  /** Days before the habit began drawn as faint squares; off leaves them blank. */
  beforeStart: flag(true),
  /** The habit's numbers and icons in a strip tinted with its colour, instead of a plain line. */
  infoBar: flag(true),
  /** Cards washed in the habit's colour, with tinted empty squares, instead of plain dark ones. */
  tintCards: flag(true),
  showSchedule: flag(true),
  showReminder: flag(true),
  showTimeOfDay: flag(true),
  showCategory: flag(true),
  /** Streak, best and done beside a grid that leaves room for them. */
  sideStats: flag(true),
  /** Controls shown above the habits. */
  showSearch: flag(false),
  showSort: flag(false),
  showFilter: flag(false),
  showCategories: flag(true),
  /** A row of the last days: the tick buttons then mark the day picked there. */
  dayPicker: flag(false),
  /** A ring with how many of today's habits are done. */
  progressRing: flag(true),
  sort: z.enum(HABIT_SORTS).catch('created'),
  filter: z.enum(HABIT_FILTERS).catch('all'),
  group: z.enum(HABIT_GROUPS).catch('none'),
  categories: z.array(categorySchema).max(CATEGORY_LIMIT).catch(DEFAULT_CATEGORIES),
  /** When each part of the day begins; the evening runs on past midnight to the morning. */
  dayParts: z
    .object({ morning: clock, afternoon: clock, evening: clock })
    .refine((p) => p.morning < p.afternoon && p.afternoon < p.evening)
    .catch({ morning: '05:00', afternoon: '12:00', evening: '18:00' }),
});
export type HabitView = z.infer<typeof habitViewSchema>;
export const defaultHabitView = (): HabitView => habitViewSchema.parse({});
export function parseHabitView(raw: unknown): HabitView {
  return habitViewSchema.parse(raw && typeof raw === 'object' ? raw : {});
}

/** The part of the day a moment falls into. */
export function dayPartAt(parts: HabitView['dayParts'], now: number): DayPart {
  const d = new Date(now);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return time >= parts.evening || time < parts.morning
    ? 'evening'
    : time >= parts.afternoon
      ? 'afternoon'
      : 'morning';
}

export interface HabitQuery {
  sort: HabitSort;
  filter: HabitFilter;
  /** Only habits of this category; `''` for those without one. Unset shows all. */
  category?: string;
  text?: string;
  /** The current part of the day, for the `now` filter. */
  part?: DayPart;
}
/** The habits to show, in the chosen order. */
export function arrangeHabits(habits: Task[], query: HabitQuery, today: string, range = 90) {
  const words = (query.text ?? '').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const shown = habits.filter((habit) => {
    if (habit.kind !== 'habit') return false;
    if (query.filter === 'today' && !scheduledOn(habit, today)) return false;
    if (query.filter === 'pending' && !habitPending(habit, today)) return false;
    // A habit without a part of the day belongs to every part.
    if (
      query.filter === 'now' &&
      query.part &&
      habit.timeOfDay &&
      !habit.timeOfDay.includes(query.part)
    )
      return false;
    if (query.category !== undefined && (habit.category ?? '') !== query.category) return false;
    const text = `${habit.title} ${habit.notes ?? ''} ${habit.category ?? ''}`.toLocaleLowerCase();
    return words.every((word) => text.includes(word));
  });
  const byAge = (a: Task, b: Task) => a.createdAt - b.createdAt;
  switch (query.sort) {
    case 'name':
      return shown.sort((a, b) => a.title.localeCompare(b.title) || byAge(a, b));
    case 'streak': {
      const streak = new Map(shown.map((h) => [h.id, habitStats(h, range, today).streak]));
      return shown.sort((a, b) => streak.get(b.id)! - streak.get(a.id)! || byAge(a, b));
    }
    case 'pending':
      // Waiting for a mark first; the rest keep their age order.
      return shown.sort(
        (a, b) => Number(habitPending(b, today)) - Number(habitPending(a, today)) || byAge(a, b),
      );
    default:
      return shown.sort(byAge);
  }
}

/** Habits split into sections, in the order of the parts of the day or of the category list. */
export function groupHabits(
  habits: Task[],
  group: HabitGroup,
  categories: HabitCategory[],
): { key: string; habits: Task[] }[] {
  if (group === 'none') return [{ key: '', habits }];
  const keys =
    group === 'timeOfDay'
      ? [...DAY_PARTS, '']
      : [
          ...categories.map((c) => c.name),
          // Categories used by a habit but since removed from the list still get a section.
          ...new Set(
            habits.flatMap((h) =>
              h.category && !categories.some((c) => c.name === h.category) ? h.category : [],
            ),
          ),
          '',
        ];
  const sections = keys.map((key) => ({
    key,
    habits: habits.filter((habit) =>
      group === 'timeOfDay'
        ? key
          ? habit.timeOfDay?.includes(key as DayPart)
          : !habit.timeOfDay?.length
        : (habit.category ?? '') === key,
    ),
  }));
  return sections.filter((section) => section.habits.length);
}

/** Today's scheduled habits and how many of them are finished, for the progress ring. */
export function todayProgress(habits: Task[], today: string) {
  let total = 0,
    done = 0;
  for (const habit of habits) {
    if (habit.kind !== 'habit' || !scheduledOn(habit, today)) continue;
    // A skipped day asks nothing more today.
    if (habit.log?.[today] === -1) continue;
    total++;
    if (!habitPending(habit, today)) done++;
  }
  return { done, total };
}
