import type { KeyboardEvent } from 'react';

/** Arrow keys, Home and End walk the enabled `.menu-action` items of the menu they are pressed in. */
export function menuKeys(event: KeyboardEvent<HTMLElement>) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>('.menu-action:not([disabled])'),
  ];
  if (!items.length) return;
  event.preventDefault();
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? items.length - 1
        : event.key === 'ArrowDown'
          ? (at + 1) % items.length
          : (Math.max(at, 0) - 1 + items.length) % items.length;
  items[next]?.focus();
}

/** A menu of choices opens on the one in force. */
export function focusChecked(event: Event) {
  const menu = event.currentTarget as HTMLElement | null;
  const item =
    menu?.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ??
    menu?.querySelector<HTMLElement>('.menu-action');
  if (!item) return;
  event.preventDefault();
  item.focus();
}
