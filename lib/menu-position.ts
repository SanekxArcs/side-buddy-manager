import { useEffect, useState } from 'react';

/** Where the panel's main menu (views, search, theme, settings) sits. */
export type MenuPosition = 'top' | 'bottom';
const KEY = 'nested-menu-position';

export function readMenuPosition(): MenuPosition {
  try {
    return localStorage.getItem(KEY) === 'top' ? 'top' : 'bottom';
  } catch {
    return 'bottom';
  }
}

export function writeMenuPosition(position: MenuPosition) {
  try {
    if (position === 'top') localStorage.setItem(KEY, 'top');
    else localStorage.removeItem(KEY);
  } catch {
    /* Storage unavailable: the choice lasts for this page only. */
  }
}

/** The menu position, kept in step across the panel and its settings. */
export function useMenuPosition() {
  const [position, setPosition] = useState<MenuPosition>(readMenuPosition);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) setPosition(readMenuPosition());
    };
    const local = () => setPosition(readMenuPosition());
    window.addEventListener('storage', sync);
    window.addEventListener('nested-menu-position', local);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('nested-menu-position', local);
    };
  }, []);
  const change = (next: MenuPosition) => {
    writeMenuPosition(next);
    setPosition(next);
    // The storage event only reaches other pages; this one hears it here.
    window.dispatchEvent(new Event('nested-menu-position'));
  };
  return [position, change] as const;
}
