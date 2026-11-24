/**
 * Close blank tabs nobody is using: background about:blank pages, and every New Tab page in
 * a window except one. The tab you are looking at always stays.
 */

/** Chrome's New Tab page in its different spellings. */
const NEW_TAB_PAGES = new Set([
  'chrome://newtab/',
  'chrome://new-tab-page/',
  'chrome-search://local-ntp/local-ntp.html',
  'about:newtab',
  'edge://newtab/',
]);
const ABOUT_BLANK = 'about:blank';
/** A New Tab page opened a moment ago may be about to get an address typed in. */
export const NEW_TAB_GRACE = 2000;
/** about:blank often comes first while a page or popup loads; give it time. */
export const ABOUT_BLANK_GRACE = 5000;

export interface BlankTabCandidate {
  id?: number;
  windowId: number;
  url?: string;
  pendingUrl?: string;
  title?: string;
  active: boolean;
  pinned: boolean;
  audible?: boolean;
  status?: string;
  openerTabId?: number;
  lastAccessed?: number;
}

function kind(t: BlankTabCandidate): 'newTab' | 'blank' | undefined {
  // A tab on its way to a real address is not blank.
  if (t.pendingUrl && t.pendingUrl !== t.url) return undefined;
  const url = t.url ?? '';
  if (NEW_TAB_PAGES.has(url)) return 'newTab';
  // A page a script wrote into about:blank gets its own title; that one is in use.
  if (url === ABOUT_BLANK && (!t.title || t.title === ABOUT_BLANK)) return 'blank';
  return undefined;
}

/**
 * The tabs to close now, and when to look again for a tab still inside its grace period.
 * `blankSince` remembers when each tab was first seen blank and is updated in place.
 */
export function blankTabsToClose(
  tabs: BlankTabCandidate[],
  blankSince: Map<number, number>,
  now: number,
): { close: number[]; recheckIn?: number } {
  const live = new Set<number>();
  const close: number[] = [];
  let recheckIn: number | undefined;
  const newTabs = new Map<number, BlankTabCandidate[]>();
  const old = (t: BlankTabCandidate, grace: number) => {
    const since = blankSince.get(t.id!)!;
    const left = since + grace - now;
    if (left <= 0) return true;
    recheckIn = Math.min(recheckIn ?? Infinity, left + 100);
    return false;
  };
  for (const t of tabs) if (t.id != null) live.add(t.id);
  for (const t of tabs) {
    if (t.id == null) continue;
    const k = kind(t);
    if (!k) {
      blankSince.delete(t.id);
      continue;
    }
    if (!blankSince.has(t.id)) blankSince.set(t.id, now);
    if (t.pinned || t.audible || t.status === 'loading') continue;
    if (k === 'newTab') {
      const list = newTabs.get(t.windowId) ?? [];
      list.push(t);
      newTabs.set(t.windowId, list);
      continue;
    }
    // A popup its page still holds on to may be written into later.
    if (t.active || (t.openerTabId != null && live.has(t.openerTabId))) continue;
    if (old(t, ABOUT_BLANK_GRACE)) close.push(t.id);
  }
  for (const list of newTabs.values()) {
    if (list.length < 2) continue;
    // Keep the one on screen, otherwise the one used last.
    const keep =
      list.find((t) => t.active) ??
      list.reduce((a, b) => {
        const diff = (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0);
        return diff > 0 || (diff === 0 && b.id! > a.id!) ? b : a;
      });
    for (const t of list) if (t !== keep && !t.active && old(t, NEW_TAB_GRACE)) close.push(t.id!);
  }
  for (const id of blankSince.keys()) if (!live.has(id)) blankSince.delete(id);
  return { close, recheckIn };
}
