import { useEffect, useRef, useState } from 'react';
import { bookmarkItems, type SearchItem } from '../core/search';
export function useBookmarks() {
  const [enabled, setEnabled] = useState(false);
  const [items, setItems] = useState<SearchItem[]>([]);
  const [error, setError] = useState('');
  const generation = useRef(0);
  useEffect(() => {
    const check = () => {
      void chrome.permissions
        .contains({ permissions: ['bookmarks'] })
        .then(setEnabled)
        .catch((e) => setError(String(e)));
    };
    check();
    chrome.permissions.onAdded.addListener(check);
    chrome.permissions.onRemoved.addListener(check);
    return () => {
      chrome.permissions.onAdded.removeListener(check);
      chrome.permissions.onRemoved.removeListener(check);
    };
  }, []);
  useEffect(() => {
    if (!enabled) {
      setItems([]);
      return;
    }
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      const version = ++generation.current;
      try {
        const roots = await chrome.bookmarks.getTree();
        if (active && version === generation.current) {
          setItems(bookmarkItems(roots));
          setError('');
        }
      } catch (e) {
        if (active) setError(String(e));
      }
    };
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void load(), 120);
    };
    void load();
    const events = [
      chrome.bookmarks.onCreated,
      chrome.bookmarks.onRemoved,
      chrome.bookmarks.onChanged,
      chrome.bookmarks.onMoved,
      chrome.bookmarks.onChildrenReordered,
      chrome.bookmarks.onImportEnded,
    ];
    events.forEach((e) => e.addListener(refresh));
    return () => {
      active = false;
      clearTimeout(timer);
      events.forEach((e) => e.removeListener(refresh));
    };
  }, [enabled]);
  const toggle = async () => {
    try {
      if (enabled) {
        await chrome.permissions.remove({ permissions: ['bookmarks'] });
        setEnabled(false);
      } else {
        const allowed = await chrome.permissions.request({ permissions: ['bookmarks'] });
        setEnabled(allowed);
        if (!allowed) setError('Bookmark access was not granted.');
      }
    } catch (e) {
      setError(String(e));
    }
  };
  return { enabled, items, error, toggle };
}
