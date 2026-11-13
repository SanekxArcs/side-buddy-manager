import { readLanguage, t } from '../i18n';

/** One way to say when something happened: relative within a day, then a short date. */
export function relativeTime(at: number, now = Date.now()) {
  const minutes = Math.round((now - at) / 60000);
  if (minutes < 1) return t('just now');
  if (minutes < 60) return t('{0} min ago', [minutes]);
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t('{0} h ago', [hours]);
  return new Date(at).toLocaleString(readLanguage(), {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** The full date and time, for a tooltip under a relative time. */
export const exactTime = (at: number) =>
  new Date(at).toLocaleString(readLanguage(), { dateStyle: 'medium', timeStyle: 'short' });
