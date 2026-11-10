import { useSyncExternalStore } from 'react';
import { currentLanguage, isLanguage, LANGUAGE_KEY, setActiveLanguage, type Language } from './i18n-core';

export { currentLanguage, errorOf, errorText, t, type Language } from './i18n-core';

const key = LANGUAGE_KEY;
const listeners = new Set<() => void>();
export function readLanguage(): Language {
  const value = typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  return value === 'uk' || value === 'pl' ? value : 'en';
}
/** The worker has no localStorage, so the choice is mirrored to chrome.storage.local for it. */
function storageArea(): chrome.storage.StorageArea | undefined {
  return typeof chrome === 'undefined' ? undefined : chrome.storage?.local;
}
function persist(language: Language) {
  void storageArea()
    ?.set({ [key]: language })
    .catch(() => {});
}
/** Existing users chose a language before it was mirrored: copy it once when storage lacks it. */
export async function migrateLanguage() {
  const area = storageArea();
  if (!area) return;
  const stored = (await area.get(key))[key];
  if (!isLanguage(stored)) await area.set({ [key]: readLanguage() });
}
/** Cached so `t()` does not hit localStorage on every call; refreshed by sync(). */
setActiveLanguage(readLanguage());
function sync() {
  setActiveLanguage(readLanguage());
  if (typeof document !== 'undefined') document.documentElement.lang = currentLanguage();
  for (const listener of listeners) listener();
}
if (typeof document !== 'undefined') document.documentElement.lang = currentLanguage();
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === key || e.key === null) sync();
  });
  void migrateLanguage().catch(() => {});
}
export function setLanguage(language: Language) {
  localStorage.setItem(key, language);
  persist(language);
  sync();
}
export function useLanguage() {
  const language = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    readLanguage,
    () => 'en' as Language,
  );
  return [language, setLanguage] as const;
}
