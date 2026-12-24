import type { KeyboardEvent } from 'react';

/** Left and right arrows, Home and End move between the tabs of a tablist, as its role promises. */
export function arrowTabs(event: KeyboardEvent<HTMLElement>) {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  const edge = event.key === 'Home' || event.key === 'End';
  if (!step && !edge) return;
  const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
  const at = tabs.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  event.preventDefault();
  const next = edge
    ? tabs[event.key === 'Home' ? 0 : tabs.length - 1]!
    : tabs[(at + step + tabs.length) % tabs.length]!;
  next.focus();
  next.click();
}
