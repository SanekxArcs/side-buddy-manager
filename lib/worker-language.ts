import { isLanguage, LANGUAGE_KEY, setActiveLanguage, type Language } from './i18n-core';

/**
 * Service-worker side of the language choice. The panel keeps localStorage as its synchronous
 * source and mirrors the choice to chrome.storage.local; the worker reads it from there.
 */
let ready: Promise<void> = Promise.resolve();
let started = false;

/** Resolves once the worker has applied the stored language; immediate outside the worker. */
export function languageReady(): Promise<void> {
  return ready;
}

/** Loads the stored language and follows later changes; `onChange` runs after each change. */
export function startWorkerLanguage(onChange?: (language: Language) => void): Promise<void> {
  if (started) return ready;
  started = true;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !(LANGUAGE_KEY in changes)) return;
    const value = changes[LANGUAGE_KEY]!.newValue;
    const language = isLanguage(value) ? value : 'en';
    setActiveLanguage(language);
    onChange?.(language);
  });
  ready = chrome.storage.local
    .get(LANGUAGE_KEY)
    .then((data) => {
      const value = data[LANGUAGE_KEY];
      setActiveLanguage(isLanguage(value) ? value : 'en');
    })
    .catch((e) => console.error('Language:', e));
  return ready;
}
