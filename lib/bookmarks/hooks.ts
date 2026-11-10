import { useCallback, useEffect, useRef, useState } from 'react';
import type { Browser } from 'wxt/browser';
import { toast } from '../../components/bookmarks/toaster';
import { errorOf } from '../i18n';
import { activeBookmarkableTab, loadIndex, type BookmarkIndex } from './bookmarks';

/** Bookmark index that refreshes itself whenever bookmarks change anywhere. */
export function useBookmarkIndex() {
  const [index, setIndex] = useState<BookmarkIndex | null>(null);
  const [error, setError] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const reload = useCallback(async () => {
    try {
      const next = await loadIndex();
      setIndex(next);
      setError(undefined);
      return next;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      throw e;
    }
  }, []);

  useEffect(() => {
    void reload().catch(e => toast.error(errorOf(e)));
    const schedule = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void reload().catch(e => toast.error(errorOf(e))), 120);
    };
    const events = [
      browser.bookmarks.onCreated,
      browser.bookmarks.onRemoved,
      browser.bookmarks.onChanged,
      browser.bookmarks.onMoved,
      browser.bookmarks.onChildrenReordered,
      browser.bookmarks.onImportEnded,
    ] as { addListener(fn: () => void): void; removeListener(fn: () => void): void }[];
    events.forEach((e) => e.addListener(schedule));
    return () => {
      clearTimeout(timer.current);
      events.forEach((e) => e.removeListener(schedule));
    };
  }, [reload]);

  return { index, error, reload };
}

export function useActiveTab() {
  const [tab, setTab] = useState<Browser.tabs.Tab | null | undefined>(undefined);
  useEffect(() => {
    const read = () => { void activeBookmarkableTab().then((t) => setTab(t ?? null)).catch(() => setTab(null)); };
    read();
    browser.tabs.onActivated.addListener(read);
    browser.tabs.onUpdated.addListener(read);
    browser.tabs.onRemoved.addListener(read);
    return () => { browser.tabs.onActivated.removeListener(read); browser.tabs.onUpdated.removeListener(read); browser.tabs.onRemoved.removeListener(read); };
  }, []);
  return tab;
}

/** Aborts the in-flight request when a new one starts or the component unmounts. */
export function useAbortable() {
  const ref = useRef<AbortController | null>(null);
  useEffect(() => () => ref.current?.abort(), []);
  return useCallback(() => {
    ref.current?.abort();
    ref.current = new AbortController();
    return ref.current.signal;
  }, []);
}

/** Open tabs by URL, so a bookmark can show it is open and switch to it instead of duplicating. */
export function useOpenTabs() {
  const [tabs, setTabs] = useState<Map<string, { tabId: number; windowId: number }>>(new Map());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const read = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void browser.tabs.query({}).then((list) => {
          const next = new Map<string, { tabId: number; windowId: number }>();
          for (const tab of list) if (tab.url && tab.id !== undefined && !next.has(tab.url)) next.set(tab.url, { tabId: tab.id, windowId: tab.windowId });
          setTabs(next);
        });
      }, 150);
    };
    read();
    const events = [browser.tabs.onCreated, browser.tabs.onRemoved, browser.tabs.onUpdated, browser.tabs.onReplaced] as unknown as { addListener(fn: () => void): void; removeListener(fn: () => void): void }[];
    events.forEach((e) => e.addListener(read));
    return () => {
      clearTimeout(timer);
      events.forEach((e) => e.removeListener(read));
    };
  }, []);
  return tabs;
}
