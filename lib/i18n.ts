import { useSyncExternalStore } from 'react';
import { messages } from './locales';

export type Language = 'en' | 'uk' | 'pl';
const key = 'nested-language';
const listeners = new Set<() => void>();
export function readLanguage(): Language {
  const value = typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  return value === 'uk' || value === 'pl' ? value : 'en';
}
/** Cached so `t()` does not hit localStorage on every call; refreshed by sync(). */
let cached: Language = readLanguage();
export function currentLanguage(): Language {
  return cached;
}
function sync() {
  cached = readLanguage();
  if (typeof document !== 'undefined') document.documentElement.lang = cached;
  for (const listener of listeners) listener();
}
if (typeof document !== 'undefined') document.documentElement.lang = cached;
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === key || e.key === null) sync();
  });
export function setLanguage(language: Language) {
  localStorage.setItem(key, language);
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
