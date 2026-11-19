import { preferencesSchema, type BackupPreferences } from '../core/full-backup-format';
import { validDay } from '../core/activity';
import { applyTheme, readTheme, readAccent, preferredTheme, isDarkTheme } from './theme';
import { readLanguage, setLanguage } from './i18n';
import { featureRequest } from '../shared/features';
import { readMenuPosition, writeMenuPosition } from './menu-position';

export function readBackupPreferences(): BackupPreferences {
  let archiveExpanded = {};
  try {
    archiveExpanded = JSON.parse(localStorage.getItem('nested-archive-expanded') ?? '{}');
  } catch {
    /* Use the default for damaged preferences. */
  }
  const day = localStorage.getItem('nested-tracker-day');
  return preferencesSchema.parse({
    theme: readTheme(),
    darkTheme: preferredTheme(true),
    lightTheme: preferredTheme(false),
    ...(readAccent() === 'theme' ? {} : { accent: readAccent() }),
    language: readLanguage(),
    ...(readMenuPosition() === 'top' ? { menuPosition: 'top' } : {}),
    workspace: localStorage.getItem('nested-workspace'),
    trackerDay: day && validDay(day) ? day : null,
    archiveExpanded,
  });
}
export function applyBackupPreferences(raw: BackupPreferences) {
  const prefs = preferencesSchema.parse(raw);
  localStorage.setItem('nested-theme', prefs.theme);
  localStorage.setItem(
    'nested-dark-theme',
    prefs.darkTheme ?? (isDarkTheme(prefs.theme) ? prefs.theme : 'dark'),
  );
  localStorage.setItem(
    'nested-light-theme',
    prefs.lightTheme ?? (!isDarkTheme(prefs.theme) ? prefs.theme : 'light'),
  );
  if (prefs.accent) localStorage.setItem('nested-accent', prefs.accent);
  else localStorage.removeItem('nested-accent');
  writeMenuPosition(prefs.menuPosition ?? 'bottom');
  localStorage.setItem('nested-archive-expanded', JSON.stringify(prefs.archiveExpanded));
  for (const [key, value] of [
    ['nested-workspace', prefs.workspace],
    ['nested-tracker-day', prefs.trackerDay],
  ])
    if (value === null) localStorage.removeItem(key!);
    else localStorage.setItem(key!, value!);
  localStorage.removeItem('nested-focus-token');
  setLanguage(prefs.language);
  applyTheme(prefs.theme);
  window.dispatchEvent(new StorageEvent('storage', { key: null }));
}
export async function hydrateBackupPreferences() {
  // Wait for interrupted-restore recovery before reading its preference marker.
  // A stalled old worker must still reach the panel's existing upgrade/reload UI.
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      featureRequest({ type: 'read' }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Backup preferences unavailable.')), 1500);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
  const stored = await chrome.storage.local.get('nestedPendingPreferences');
  const marker = stored.nestedPendingPreferences as
    | { id: string; preferences: BackupPreferences }
    | undefined;
  if (!marker) return;
  applyBackupPreferences(marker.preferences);
  if (location.pathname === '/sidepanel.html')
    await featureRequest({ type: 'fullBackupPreferencesApplied', id: marker.id });
}
