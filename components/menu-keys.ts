import { useRef, type KeyboardEvent } from 'react';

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

/**
 * Popovers opened by a right click have no trigger, so closing one from the keyboard would drop
 * the focus. Spread on the content: it goes back to what had the focus before.
 */
export function useMenuFocus() {
  const opener = useRef<HTMLElement | null>(null);
  const keys = useRef(false);
  return {
    onOpenAutoFocus: () => {
      opener.current = document.activeElement as HTMLElement | null;
      keys.current = false;
    },
    onKeyDownCapture: () => {
      keys.current = true;
    },
    onPointerDownCapture: () => {
      keys.current = false;
    },
    // A click elsewhere takes the focus with it.
    onInteractOutside: () => {
      keys.current = false;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      if (keys.current) opener.current?.focus({ preventScroll: true });
    },
  };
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
