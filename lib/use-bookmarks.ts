import { useEffect, useState, useSyncExternalStore } from 'react';
import { BookmarkStore } from './bookmark-store';
const store = new BookmarkStore(() => chrome);
export function useBookmarks() {
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return { ...snapshot, toggle: store.toggle };
}

/**
 * Whether Chrome granted bookmark access: undefined until known. Lighter than useBookmarks()
 * because it does not load the bookmark tree; the menu bar only needs the yes or no.
 */
export function useBookmarkAccess() {
  const [granted, setGranted] = useState<boolean>();
  useEffect(() => {
    let live = true;
    const read = () =>
      void chrome.permissions
        .contains({ permissions: ['bookmarks'] })
        .then((value) => live && setGranted(value))
        .catch(() => live && setGranted(false));
    read();
    chrome.permissions.onAdded.addListener(read);
    chrome.permissions.onRemoved.addListener(read);
    return () => {
      live = false;
      chrome.permissions.onAdded.removeListener(read);
      chrome.permissions.onRemoved.removeListener(read);
    };
  }, []);
  return granted;
}
