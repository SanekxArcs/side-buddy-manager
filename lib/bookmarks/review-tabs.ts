import { useSyncExternalStore } from 'react';
import { request } from '../panel-request';

/**
 * Tabs opened from Site check to look at a bookmark. They are remembered per bookmark
 * (in session storage, so switching views keeps them) and closed once the bookmark is
 * dealt with, so a cleanup session doesn't leave a pile of tabs behind.
 */
const KEY = 'nestedSiteCheckTabs';
type Opened = Record<string, number[]>;

let snapshot: Opened = {};
const listeners = new Set<() => void>();
let started = false;

const emit = (next: Opened) => {
  snapshot = next;
  for (const l of listeners) l();
};
const save = (next: Opened) => {
  emit(next);
  void chrome.storage.session.set({ [KEY]: next });
};

function start() {
  if (started) return;
  started = true;
  void chrome.storage.session.get(KEY).then((v) => emit((v[KEY] as Opened | undefined) ?? {}));
  chrome.tabs.onRemoved.addListener((tabId) => {
    if (!Object.values(snapshot).some((ids) => ids.includes(tabId))) return;
    const next: Opened = {};
    for (const [id, ids] of Object.entries(snapshot)) {
      const left = ids.filter((t) => t !== tabId);
      if (left.length) next[id] = left;
    }
    save(next);
  });
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useReviewTabs() {
  return useSyncExternalStore(subscribe, () => snapshot);
}

/** Opens (or switches to) a page for this bookmark and remembers the tab. */
export async function openForReview(bookmarkId: string, url: string) {
  start();
  for (const id of snapshot[bookmarkId] ?? []) {
    const tab = await chrome.tabs.get(id).catch(() => undefined);
    if (tab?.url === url || tab?.pendingUrl === url) {
      await chrome.tabs.update(id, { active: true });
      if (tab.windowId !== undefined) await chrome.windows.update(tab.windowId, { focused: true });
      return;
    }
  }
  const tab = await chrome.tabs.create({ url, active: true });
  if (tab.id !== undefined) save({ ...snapshot, [bookmarkId]: [...(snapshot[bookmarkId] ?? []), tab.id] });
}

/**
 * Closes the review tabs of these bookmarks. Through the tab manager when it knows the tab,
 * so the tab is removed from the tree instead of becoming a saved link.
 */
export async function closeReviewTabs(bookmarkIds: string[]) {
  start();
  const tabIds = bookmarkIds.flatMap((id) => snapshot[id] ?? []);
  if (!tabIds.length) return;
  const next = { ...snapshot };
  for (const id of bookmarkIds) delete next[id];
  save(next);
  let bindings: { nodeId: string; tabId: number }[] = [];
  try {
    const state = await request({ type: 'read' });
    if (typeof state !== 'string') bindings = state.bindings;
  } catch {
    /* the tab manager is optional here; plain close below */
  }
  for (const tabId of tabIds) {
    const node = bindings.find((b) => b.tabId === tabId)?.nodeId;
    try {
      if (node) await request({ type: 'closeRemove', id: node });
      else await chrome.tabs.remove(tabId);
    } catch {
      await chrome.tabs.remove(tabId).catch(() => {});
    }
  }
}
