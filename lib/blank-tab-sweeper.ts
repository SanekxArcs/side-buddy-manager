import { agentChromeGroups } from '../core/agent-groups';
import { blankTabsToClose } from '../core/blank-tabs';
import type { State } from '../core/model';
import { transientTabs } from '../core/transient-tabs';

/**
 * Worker side of Close blank tabs: after each tree refresh, closes background about:blank
 * pages and extra New Tab pages. Closing them triggers the usual refresh, which drops them
 * from the tree.
 */
/** Tabs seen this soon after the worker starts during startup recovery count as restored. */
const RESTORE_SETTLE = 5000;

export function createBlankTabSweeper() {
  const blankSince = new Map<number, number>();
  let recheck: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let last: State | undefined;
  const bootAt = Date.now();
  /** Tabs Chrome restored at startup; they are left alone while the tree rebinds them. */
  const restored = new Set<number>();
  const sweep = async (state: State) => {
    last = state;
    if (state.closeBlankTabs === false) {
      blankSince.clear();
      return;
    }
    if (running) return;
    running = true;
    try {
      const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
      const allowed = new Set(windows.filter((w) => !w.incognito).map((w) => w.id));
      let tabs = (await chrome.tabs.query({})).filter(
        (t) => t.id != null && !transientTabs.has(t.id) && allowed.has(t.windowId),
      );
      // An agent opens an empty tab and fills it when it gets to it.
      const agents = agentChromeGroups(state, await chrome.tabGroups.query({}));
      tabs = tabs.filter((t) => !agents.has(t.groupId));
      const now = Date.now();
      if (now < (state.recoveryUntil ?? 0)) {
        if (now < bootAt + RESTORE_SETTLE) for (const t of tabs) restored.add(t.id!);
        tabs = tabs.filter((t) => !restored.has(t.id!));
      } else restored.clear();
      const { close, recheckIn } = blankTabsToClose(tabs, blankSince, now);
      clearTimeout(recheck);
      if (recheckIn !== undefined) recheck = setTimeout(() => last && void run(last), recheckIn);
      for (const id of close) await chrome.tabs.remove(id).catch(() => {});
    } finally {
      running = false;
    }
  };
  const run = (state: State) => sweep(state).catch((e) => console.error('Blank tabs:', e));
  return run;
}
