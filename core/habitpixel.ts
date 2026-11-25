import { dayKey, taskSchema, type Task } from './tasks';

/**
 * Reads a HabitPixel export (`habitpixel-export-*.json`) into Side Buddy habits with their
 * history. Each imported habit keeps the HabitPixel id behind a prefix, so importing the same
 * export again adds only the days that are new instead of duplicating the habits.
 */
export const HABITPIXEL_PREFIX = 'hp-';

interface PixelHabit {
  uid?: unknown;
  type?: unknown;
  order?: unknown;
  name?: unknown;
  description?: unknown;
  completionsPerDay?: unknown;
  incrementStep?: unknown;
  allowOverCompletions?: unknown;
  streakGoal?: unknown;
  color?: unknown;
  icon?: unknown;
  categories?: unknown;
  reminders?: unknown;
  createdAt?: unknown;
  deleted?: unknown;
  permanentlyDeleted?: unknown;
  weeklyCompletionPerInterval?: unknown;
  weeklySpecificDays?: unknown;
  monthlyCompletionPerInterval?: unknown;
  monthlySpecificDays?: unknown;
}
interface PixelCheckIn {
  habitId?: unknown;
  createdAt?: unknown;
  deleted?: unknown;
}
interface PixelCategory {
  uid?: unknown;
  name?: unknown;
  deleted?: unknown;
}

export interface HabitPixelImport {
  habits: Task[];
  /** Category names used by the imported habits, in first-use order. */
  categories: string[];
  /** Habits left out: deleted in HabitPixel, or "bad habits" Side Buddy cannot track. */
  skipped: { deleted: number; negative: number; invalid: number };
}

/** HabitPixel's own icon names; emoji icons come as `emoji:<char>`. */
const ICONS: Record<string, string> = {
  Goal: '🎯',
  Achievement: '🏆',
  Award: '🏅',
  Supplements: '💊',
  Medicine: '💊',
  Fitness: '🤸',
  Dumbbell: '🏋️',
  Weightlifting: '🏋️',
  Running: '🏃',
  Walking: '🚶',
  Cycling: '🚴',
  Swimming: '🏊',
  Yoga: '🧘',
  Mindfulness: '🧘',
  Meditation: '🧘',
  Hygiene: '🪥',
  'Heart Health': '❤️',
  Health: '❤️',
  Sleep: '😴',
  Water: '💧',
  Meal: '🍽️',
  Nutrition: '🥗',
  Tasks: '✅',
  Checklist: '📋',
  Coding: '💻',
  Messaging: '💬',
  Social: '👥',
  Study: '📚',
  Reading: '📖',
  Book: '📖',
  Writing: '✍️',
  Music: '🎵',
  Art: '🎨',
  Inspiration: '🎨',
  Finances: '💰',
  Money: '💰',
  Launch: '🚀',
  Gaming: '🎮',
  Clean: '🧹',
  Cleaning: '🧹',
  Phone: '📱',
  Language: '🗣️',
};

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';
const int = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : undefined;
/** HabitPixel weekdays are 0 Sunday … 6 Saturday; Side Buddy's are 0 Monday … 6 Sunday. */
const weekdays = (value: unknown) =>
  Array.isArray(value)
    ? [
        ...new Set(
          value
            .filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)
            .map((d) => (d + 6) % 7),
        ),
      ].sort((a, b) => a - b)
    : [];
function icon(value: unknown) {
  const name = text(value, 64);
  if (name.startsWith('emoji:')) return name.slice(6).trim() || undefined;
  return ICONS[name];
}
/** The earliest time among cron reminders such as `0 30 7 * * 1,2,3`. */
function reminderTime(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  const times = value.flatMap((cron) => {
    if (typeof cron !== 'string') return [];
    const parts = cron.trim().split(/\s+/);
    // Six fields start with seconds, five with minutes.
    const [minute, hour] = parts.length >= 6 ? [parts[1], parts[2]] : [parts[0], parts[1]];
    const m = Number(minute),
      h = Number(hour);
    if (!Number.isInteger(m) || !Number.isInteger(h) || m < 0 || m > 59 || h < 0 || h > 23)
      return [];
    return [`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`];
  });
  return times.sort()[0];
}
/** Whether the data looks like a HabitPixel export. */
export function isHabitPixelExport(raw: unknown): boolean {
  const data = raw as { habits?: unknown; checkIns?: unknown } | null;
  return (
    !!data &&
    typeof data === 'object' &&
    !!data.habits &&
    typeof data.habits === 'object' &&
    !!data.checkIns &&
    typeof data.checkIns === 'object'
  );
}
const values = <T>(raw: unknown): T[] =>
  raw && typeof raw === 'object' ? (Object.values(raw) as T[]) : [];

export function parseHabitPixel(raw: unknown, now: number): HabitPixelImport {
  if (!isHabitPixelExport(raw)) throw Error('This is not a HabitPixel export.');
  const data = raw as Record<string, unknown>;
  const today = dayKey(now);
  const categoryNames = new Map<string, string>();
  for (const c of values<PixelCategory>(data.categories)) {
    const name = text(c.name, 40);
    if (typeof c.uid === 'string' && name && c.deleted !== true) categoryNames.set(c.uid, name);
  }
  const checkIns = new Map<string, Map<string, number>>();
  for (const c of values<PixelCheckIn>(data.checkIns)) {
    if (c.deleted === true || typeof c.habitId !== 'string' || typeof c.createdAt !== 'number')
      continue;
    const day = dayKey(c.createdAt);
    if (day > today) continue;
    const days = checkIns.get(c.habitId) ?? new Map<string, number>();
    days.set(day, (days.get(day) ?? 0) + 1);
    checkIns.set(c.habitId, days);
  }
  const result: HabitPixelImport = {
    habits: [],
    categories: [],
    skipped: { deleted: 0, negative: 0, invalid: 0 },
  };
  const habits = values<PixelHabit>(data.habits).sort(
    (a, b) => (int(a.order, -1e9, 1e9) ?? 1e9) - (int(b.order, -1e9, 1e9) ?? 1e9),
  );
  for (const h of habits) {
    if (h.deleted === true || h.permanentlyDeleted === true) {
      result.skipped.deleted++;
      continue;
    }
    if (h.type === 'negative') {
      result.skipped.negative++;
      continue;
    }
    const title = text(h.name, 500);
    if (typeof h.uid !== 'string' || !title) {
      result.skipped.invalid++;
      continue;
    }
    const goal = int(h.completionsPerDay, 1, 100000) ?? 1;
    const step = int(h.incrementStep, 1, 100000) ?? 1;
    const notes = text(h.description, 5000);
    const color =
      typeof h.color === 'string' && /^#[0-9a-f]{6}$/i.test(h.color)
        ? h.color.toLowerCase()
        : undefined;
    const category = Array.isArray(h.categories)
      ? h.categories
          .map((id) =>
            typeof id !== 'string'
              ? ''
              : (categoryNames.get(id) ??
                // Built-in categories may be named by a plain word instead of an id.
                (/^[a-z][a-z ]{0,39}$/i.test(id) ? id[0]!.toUpperCase() + id.slice(1) : '')),
          )
          .find(Boolean)
      : undefined;
    const schedule: Partial<Task> = {};
    if (h.streakGoal === 'weekly') {
      const days = weekdays(h.weeklySpecificDays);
      const times = int(h.weeklyCompletionPerInterval, 1, 7) ?? 1;
      if (days.length && days.length <= times) schedule.days = days;
      else schedule.weekly = times;
    } else if (h.streakGoal === 'monthly') {
      const listed = Array.isArray(h.monthlySpecificDays) ? h.monthlySpecificDays.length : 0;
      schedule.monthly = Math.max(
        int(h.monthlyCompletionPerInterval, 1, 31) ?? 1,
        Math.min(listed, 31),
      );
    }
    const overGoal = h.allowOverCompletions === true;
    const log: Record<string, number> = {};
    for (const [day, count] of checkIns.get(h.uid) ?? [])
      log[day] = Math.min(overGoal ? 100000 : goal, count * step);
    const createdAt = typeof h.createdAt === 'number' ? h.createdAt : now;
    const remindAt = reminderTime(h.reminders);
    const habitIcon = icon(h.icon);
    const task = taskSchema.safeParse({
      id: HABITPIXEL_PREFIX + h.uid.slice(0, 60),
      kind: 'habit',
      title,
      ...(notes ? { notes } : {}),
      ...(habitIcon ? { icon: habitIcon } : {}),
      ...(color ? { color } : {}),
      ...(category ? { category } : {}),
      ...(goal > 1 ? { goal } : {}),
      ...(goal > 1 && step > 1 ? { step } : {}),
      ...schedule,
      ...(remindAt ? { remindAt } : {}),
      ...(Object.keys(log).length ? { log } : {}),
      createdAt,
      updatedAt: now,
      // Reminders count from the import on, so old ones do not all ring at once.
      remindSetAt: now,
    });
    if (!task.success) {
      result.skipped.invalid++;
      continue;
    }
    result.habits.push(task.data);
    if (category && !result.categories.includes(category)) result.categories.push(category);
  }
  return result;
}
