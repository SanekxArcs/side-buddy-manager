import { useSyncExternalStore } from 'react';
import { BookmarkStore } from './bookmark-store';
const store = new BookmarkStore(() => chrome);
export function useBookmarks() {
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return { ...snapshot, toggle: store.toggle };
}
