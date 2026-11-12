import { currentLanguage, t } from '../../lib/i18n';
import { dayDate, dayDiff, dayKey, type Task } from '../../core/tasks';

const capital = (text: string) =>
  text.charAt(0).toLocaleUpperCase(currentLanguage()) + text.slice(1);
/** "12 Nov", with the year when it is not this year. */
export function dateLabel(day: string, now: number) {
  const date = dayDate(day);
  return new Intl.DateTimeFormat(currentLanguage(), {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }),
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
export function weekdayLabels(style: 'short' | 'narrow' = 'short') {
  const format = new Intl.DateTimeFormat(currentLanguage(), { weekday: style });
  // 1 January 2024 was a Monday.
  return Array.from({ length: 7 }, (_, i) => capital(format.format(new Date(2024, 0, 1 + i))));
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
export const remindLabel = (minutes: number) =>
  minutes === 0
    ? t('At the deadline')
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
