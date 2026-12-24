import { useEffect, useState } from 'react';
import { request } from './panel-request';

/**
 * A panel view opened in its own tab (`sidepanel.html#hash`). While that tab exists the
 * panel's ⤢ button turns into "close it", so the copy never has to be hunted down by hand.
 */
const pageUrl = (hash: string) => chrome.runtime.getURL('/sidepanel.html') + '#' + hash;

async function findTabs(hash: string) {
  const url = pageUrl(hash);
  const tabs = await chrome.tabs.query({});
  return tabs.filter((tab) => tab.id !== undefined && (tab.url === url || tab.pendingUrl === url));
}

export function useFullTab(hash: string) {
  const [tabId, setTabId] = useState<number>();
  // The full tab itself has nothing to open or close.
  const inside = location.hash === '#' + hash;
  useEffect(() => {
    if (inside) return;
    let alive = true;
    const refresh = () =>
      void findTabs(hash)
        .then((tabs) => alive && setTabId(tabs[0]?.id))
        .catch(() => {});
    refresh();
    const onUpdated = (_: number, info: chrome.tabs.OnUpdatedInfo) => {
      if (info.url || info.status) refresh();
    };
    chrome.tabs.onCreated.addListener(refresh);
    chrome.tabs.onRemoved.addListener(refresh);
    chrome.tabs.onUpdated.addListener(onUpdated);
    return () => {
      alive = false;
      chrome.tabs.onCreated.removeListener(refresh);
      chrome.tabs.onRemoved.removeListener(refresh);
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
  }, [hash, inside]);
  const open = async () => {
    const tab = await chrome.tabs.create({ url: pageUrl(hash) });
    setTabId(tab.id);
  };
  /** Goes to the tab when it exists, wherever it is, and opens it otherwise. */
  const show = async () => {
    const tab = (await findTabs(hash))[0];
    if (!tab) return open();
    await chrome.tabs.update(tab.id!, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  };
  /** Closes the tab through the tab manager, so it is not kept as a saved link. */
  const close = async () => {
    const ids = (await findTabs(hash)).map((tab) => tab.id!);
    setTabId(undefined);
    let bindings: { nodeId: string; tabId: number }[] = [];
    try {
      const state = await request({ type: 'read' });
      if (typeof state !== 'string') bindings = state.bindings;
    } catch {
      /* plain close below */
    }
    for (const id of ids) {
      const node = bindings.find((b) => b.tabId === id)?.nodeId;
      try {
        if (node) await request({ type: 'closeRemove', id: node });
        else await chrome.tabs.remove(id);
      } catch {
        await chrome.tabs.remove(id).catch(() => {});
      }
    }
  };
  return { inside, isOpen: tabId !== undefined, open, show, close };
}
