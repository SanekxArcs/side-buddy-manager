import { currentLanguage, t } from '../../lib/i18n';
import { COLOR_HEX } from '../../core/model';
import { DEFAULT_CATEGORIES } from '../../core/habit-view';
import { dayDate, dayDiff, dayKey, type Task } from '../../core/tasks';

/** A task's colour as CSS: a panel colour by name, or the hex picked freely. */
export const taskColor = (color?: Task['color']) =>
  !color ? undefined : color.startsWith('#') ? color : COLOR_HEX[color as keyof typeof COLOR_HEX];
/** The built-in categories are named in the interface language; ones you add keep your name. */
export const categoryLabel = (name: string) =>
  DEFAULT_CATEGORIES.some((c) => c.name === name) ? t(name) : name;

export const capital = (text: string) =>
  text.charAt(0).toLocaleUpperCase(currentLanguage()) + text.slice(1);
/** "12 Nov", with the year only when the date is more than half a year away. */
export function dateLabel(day: string, now: number) {
  const date = dayDate(day);
  return new Intl.DateTimeFormat(currentLanguage(), {
    day: 'numeric',
    month: 'short',
    ...(Math.abs(dayDiff(dayKey(now), day)) <= 183 ? {} : { year: 'numeric' }),
  }).format(date);
}
/** "Tomorrow", "In 3 days", "2 days ago" within a week; a date beyond that. */
export function dueLabel(task: Pick<Task, 'due' | 'dueTime'>, now: number) {
  if (!task.due) return '';
  const days = dayDiff(dayKey(now), task.due);
  const day =
    Math.abs(days) <= 6
      ? capital(
          new Intl.RelativeTimeFormat(currentLanguage(), { numeric: 'auto' }).format(days, 'day'),
        )
      : dateLabel(task.due, now);
  return task.dueTime ? `${day} · ${task.dueTime}` : day;
}
export const monthLabel = (day: string) =>
  capital(new Intl.DateTimeFormat(currentLanguage(), { month: 'short' }).format(dayDate(day)));
/** Short weekday names, Monday first. */
export function weekdayLabels(style: 'long' | 'short' | 'narrow' = 'short') {
  const format = new Intl.DateTimeFormat(currentLanguage(), { weekday: style });
  // 1 January 2024 was a Monday.
  return Array.from({ length: 7 }, (_, i) => capital(format.format(new Date(2024, 0, 1 + i))));
}
/** "Today", "Tomorrow", a weekday within the next week, a date beyond it. */
export function dayName(day: string, now: number) {
  const days = dayDiff(dayKey(now), day);
  if (days === 0) return t('Today');
  if (days === 1) return t('Tomorrow');
  if (days > 1 && days < 7) return weekdayLabels('short')[(dayDate(day).getDay() + 6) % 7]!;
  return dateLabel(day, now);
}
export const fullDate = (day: string) =>
  capital(
    new Intl.DateTimeFormat(currentLanguage(), {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(dayDate(day)),
  );
/** "At the deadline", "2 h before": for reminder offsets the editor has no fixed name for. */
const REMIND_NAMES: Record<number, () => string> = {
  0: () => t('At the deadline'),
  10: () => t('10 minutes before'),
  60: () => t('1 hour before'),
  1440: () => t('1 day before'),
  2880: () => t('2 days before'),
  10080: () => t('1 week before'),
};
/** The editor's wording for the offsets it offers, a short form for any other. */
export const remindLabel = (minutes: number) =>
  REMIND_NAMES[minutes]
    ? REMIND_NAMES[minutes]()
    : minutes % 1440 === 0
      ? t('{0} d before', [minutes / 1440])
      : minutes % 60 === 0
        ? t('{0} h before', [minutes / 60])
        : t('{0} min before', [minutes]);
/** "12 Nov · 09:00", "Every day · 09:00" or "Mon, Wed · 09:00" for a custom reminder. */
export function alarmLabel(alarm: NonNullable<Task['alarm']>, now: number) {
  const names = weekdayLabels('short');
  const when = alarm.day
    ? dateLabel(alarm.day, now)
    : alarm.days && alarm.days.length < 7
      ? alarm.days.map((d) => names[d]).join(', ')
      : t('Every day');
  return `${when} · ${alarm.time}`;
}
export function repeatLabel(repeat: NonNullable<Task['repeat']>) {
  if (repeat.every === 1)
    return repeat.unit === 'day'
      ? t('Every day')
      : repeat.unit === 'week'
        ? t('Every week')
        : t('Every month');
  return repeat.unit === 'day'
    ? t('Every {0} days', [repeat.every])
    : repeat.unit === 'week'
      ? t('Every {0} weeks', [repeat.every])
      : t('Every {0} months', [repeat.every]);
}
/** "Every day", "Mon, Wed", "3× a week", "5× a month" or "Every 3 days". */
export function scheduleLabel(
  task: Pick<Task, 'days' | 'weekly' | 'monthly' | 'interval'>,
): string {
  if (task.monthly) return t('{0}× a month', [task.monthly]);
  if (task.weekly) return t('{0}× a week', [task.weekly]);
  if (task.interval) return t('Every {0} days', [task.interval]);
  if (task.days?.length && task.days.length < 7) {
    const days = [...task.days].sort().join();
    if (days === '0,1,2,3,4') return t('Weekdays');
    if (days === '5,6') return t('Weekends');
    const names = weekdayLabels('short');
    return task.days.map((d) => names[d]).join(', ');
  }
  return t('Every day');
}
