import { useEffect, useState } from 'react';
import {
  themes,
  isDarkTheme,
  isAccent,
  accentHex,
  accentColor,
  type Theme,
  type Accent,
} from '../core/themes';
export { themes, accents, isDarkTheme, type Theme, type Accent } from '../core/themes';
export function readTheme(): Theme {
  const value = localStorage.getItem('nested-theme');
  return themes.find((t) => t.id === value)?.id ?? 'dark';
}
export function readAccent(): Accent {
  const value = localStorage.getItem('nested-accent');
  return isAccent(value) ? value : 'theme';
}
export function preferredTheme(dark: boolean): Theme {
  const current = readTheme();
  if (isDarkTheme(current) === dark) return current;
  const value = localStorage.getItem(dark ? 'nested-dark-theme' : 'nested-light-theme');
  return (
    themes.find((item) => item.id === value && isDarkTheme(item.id) === dark)?.id ??
    (dark ? 'dark' : 'light')
  );
}
/** The chosen accent overrides the theme's own primary colours; `theme` restores them. */
function applyAccent(accent: Accent, dark: boolean) {
  const style = document.documentElement.style,
    hex = accentHex(accent);
  const values: Record<string, string> = hex
    ? {
        '--primary': accentColor(hex, dark),
        '--primary-foreground': dark
          ? `oklch(from ${hex} 0.22 calc(c * 0.5) h)`
          : `oklch(from ${hex} 0.98 0.015 h)`,
        '--ring': 'var(--primary)',
        '--accent': 'color-mix(in oklch, var(--primary) 18%, var(--background))',
        '--accent-foreground': 'color-mix(in oklch, var(--primary) 35%, var(--foreground))',
      }
    : {};
  for (const name of [
    '--primary',
    '--primary-foreground',
    '--ring',
    '--accent',
    '--accent-foreground',
  ])
    if (values[name]) style.setProperty(name, values[name]);
    else style.removeProperty(name);
  if (accent === 'theme') delete document.documentElement.dataset.accent;
  else document.documentElement.dataset.accent = accent;
}
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle('dark', isDarkTheme(theme));
  document.documentElement.style.colorScheme = isDarkTheme(theme) ? 'dark' : 'light';
  applyAccent(readAccent(), isDarkTheme(theme));
}
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === 'nested-theme' || event.key === 'nested-accent' || event.key === null) {
        const next = readTheme();
        applyTheme(next);
        setTheme(next);
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const change = (next: Theme) => {
    const current = readTheme();
    localStorage.setItem(
      isDarkTheme(current) ? 'nested-dark-theme' : 'nested-light-theme',
      current,
    );
    localStorage.setItem(isDarkTheme(next) ? 'nested-dark-theme' : 'nested-light-theme', next);
    localStorage.setItem('nested-theme', next);
    applyTheme(next);
    setTheme(next);
  };
  const toggle = () => change(preferredTheme(!isDarkTheme(readTheme())));
  return [theme, change, toggle] as const;
}
/** Accent colour, kept apart from the theme so it survives theme switches. */
export function useAccent() {
  const [accent, setAccent] = useState<Accent>(readAccent);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === 'nested-accent' || event.key === null) setAccent(readAccent());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const change = (next: Accent) => {
    if (next === 'theme') localStorage.removeItem('nested-accent');
    else localStorage.setItem('nested-accent', next);
    applyTheme(readTheme());
    setAccent(next);
  };
  return [accent, change] as const;
}
