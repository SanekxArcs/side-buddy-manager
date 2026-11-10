import { messages } from './locales';

/**
 * React-free translation core, shared by the panel (through lib/i18n.ts) and the service worker.
 * The panel drives the active language from localStorage; the worker, which has no localStorage,
 * loads it from chrome.storage.local (lib/worker-language.ts).
 */
export type Language = 'en' | 'uk' | 'pl';
export const LANGUAGE_KEY = 'nested-language';
export const isLanguage = (value: unknown): value is Language =>
  value === 'en' || value === 'uk' || value === 'pl';

let active: Language = 'en';
export function currentLanguage(): Language {
  return active;
}
/** Sets the language t() uses. The panel calls it on every localStorage sync, the worker on storage changes. */
export function setActiveLanguage(language: Language) {
  active = language;
}

/** Translate only explicit interface messages; never pass user titles through this function. */
export function t(source: string, values: unknown[] = []): string {
  const language = currentLanguage();
  const normalized = source.trim();
  const entry = Object.hasOwn(messages, normalized) ? messages[normalized] : undefined;
  let result =
    language === 'en' || !entry
      ? source
      : // A replacer function keeps `$&`/`$1` in translations literal.
        source.replace(normalized, () => entry[language === 'uk' ? 0 : 1]);
  result = result.replace(/\{(\d+)\}/g, (_, index: string) =>
    String(values[Number(index)] ?? `{${index}}`),
  );
  return result;
}
export function errorText(error: string): string {
  const source = error.replace(/^(?:[A-Z][A-Za-z]*)?Error: /, '');
  if (Object.hasOwn(messages, source)) return t(source);
  for (const key of Object.keys(messages).filter((key) => key.includes('{0}'))) {
    // Short generic templates such as "Close {0}" would rewrite unrelated error text.
    if (key.replace(/\{\d+\}/g, '').replace(/[^A-Za-z]/g, '').length < 12) continue;
    const pattern = key
      .split(/\{\d+\}/)
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('(.+?)');
    const match = source.match(new RegExp('^' + pattern + '$'));
    if (match) return t(key, match.slice(1));
  }
  return source;
}
export const errorOf = (e: unknown) => errorText(e instanceof Error ? e.message : String(e));
