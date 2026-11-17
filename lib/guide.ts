import { useSyncExternalStore } from 'react';

/** The illustrated guides: one for the idea of the extension and one per panel view. */
export type GuideId = 'start' | 'tabs' | 'bookmarks' | 'tracker' | 'tasks';

/** Set once the welcome card was dismissed or the first guide was opened. */
const WELCOME_KEY = 'nested-guide-welcome';

let open: GuideId | undefined;
const listeners = new Set<() => void>();
const emit = () => {
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Opens a guide from anywhere in the panel; the dialog itself lives in TabPanel. */
export function openGuide(id: GuideId) {
  open = id;
  dismissWelcome();
  emit();
}
export function closeGuide() {
  open = undefined;
  emit();
}
export function useOpenGuide() {
  return useSyncExternalStore(
    subscribe,
    () => open,
    () => undefined,
  );
}

function welcomePending() {
  try {
    return localStorage.getItem(WELCOME_KEY) !== '1';
  } catch {
    return false;
  }
}
export function dismissWelcome() {
  try {
    localStorage.setItem(WELCOME_KEY, '1');
  } catch {
    /* convenience only */
  }
  emit();
}
/** True until the newcomer card was dismissed or a guide was opened. */
export function useGuideWelcome() {
  return useSyncExternalStore(subscribe, welcomePending, () => false);
}
