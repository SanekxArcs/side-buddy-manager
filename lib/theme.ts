import { useEffect, useState } from 'react';
export const themes = [
  { id: 'dark', name: 'Dark', background: '#0e1311', accent: '#79c498' },
  { id: 'light', name: 'White', background: '#fbfdfc', accent: '#206040' },
  { id: 'amoled', name: 'AMOLED', background: '#000000', accent: '#b5f0ce' },
  { id: 'black', name: 'Black', background: '#181818', accent: '#dddddd' },
  { id: 'blue', name: 'Blue', background: '#101b30', accent: '#88b7ff' },
  { id: 'red', name: 'Red', background: '#251416', accent: '#ff9b9b' },
  { id: 'beige', name: 'Beige', background: '#f4ecdf', accent: '#886143' },
] as const;
export type Theme = (typeof themes)[number]['id'];
export const isDarkTheme = (theme: Theme) => theme !== 'light' && theme !== 'beige';
export function readTheme(): Theme {
  const value = localStorage.getItem('nested-theme');
  return themes.find((t) => t.id === value)?.id ?? 'dark';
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
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle('dark', isDarkTheme(theme));
  document.documentElement.style.colorScheme = isDarkTheme(theme) ? 'dark' : 'light';
}
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === 'nested-theme' || event.key === null) {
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
