import { readLanguage, t } from '../i18n';

/** Localized snapshot size. Kept apart from snapshots.ts so the service worker does not bundle the translations. */
export function snapshotSize(bytes: number) {
  const number = (value: number) =>
    new Intl.NumberFormat(readLanguage(), {
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
      useGrouping: false,
    }).format(value);
  return bytes < 1024
    ? t('{0} B', [bytes])
    : bytes < 1024 * 1024
      ? t('{0} KB', [number(bytes / 1024)])
      : t('{0} MB', [number(bytes / 1024 / 1024)]);
}
