import { useCallback, useEffect, useRef, useState } from 'react';
import type { PanelState } from '../core/model';
import { request } from './panel-request';

/**
 * Follow Chrome's active tab: when the panel opens, a tab activates or a normal window
 * gains focus, reveal that tab in the tree. Also reports the focused window so rows can
 * highlight only the active tab of the window the user is looking at.
 */
export function useFollowActive(onState: (state: PanelState) => void) {
  const lastLocated = useRef('');
  const lastFocusedWindow = useRef<number | undefined>(undefined);
  const locateGeneration = useRef(0);
  const [focusedWindowId, setFocusedWindowId] = useState<number>();
  const locateActive = useCallback(
    async (force = false, windowHint?: number) => {
      const generation = ++locateGeneration.current;
      const preferred = windowHint ?? lastFocusedWindow.current;
      const window =
        preferred === undefined
          ? await chrome.windows.getLastFocused({ windowTypes: ['normal'] })
          : await chrome.windows
              .get(preferred)
              .catch(() => chrome.windows.getLastFocused({ windowTypes: ['normal'] }));
      if (
        !window.focused ||
        window.incognito ||
        window.type !== 'normal' ||
        window.id === undefined
      )
        return;
      lastFocusedWindow.current = window.id;
      setFocusedWindowId(window.id);
      const [tab] = await chrome.tabs.query({ active: true, windowId: window.id });
      if (!tab?.id || tab.incognito || (tab.url ?? '').startsWith(chrome.runtime.getURL('/')))
        return;
      const key = `${window.id}:${tab.id}`;
      if (!force && lastLocated.current === key) return;
      const fresh = (await request({ type: 'read' })) as PanelState;
      if (generation !== locateGeneration.current) return;
      const binding = fresh.bindings.find((b) => b.tabId === tab.id);
      if (!binding) return;
      const revealed = await request({ type: 'reveal', id: binding.nodeId, follow: true });
      if (generation !== locateGeneration.current) return;
      lastLocated.current = key;
      if (typeof revealed !== 'string') onState(revealed);
    },
    [onState],
  );
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = (force = false, windowHint?: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => void locateActive(force, windowHint).catch(() => {}), 80);
    };
    const activated = (info: { windowId: number }) => schedule(false, info.windowId);
    const focused = (id: number) => {
      if (id !== chrome.windows.WINDOW_ID_NONE) schedule(true, id);
    };
    const visible = () => {
      if (document.visibilityState === 'visible') schedule(true);
    };
    chrome.tabs.onActivated.addListener(activated);
    chrome.windows.onFocusChanged.addListener(focused);
    document.addEventListener('visibilitychange', visible);
    schedule(true);
    return () => {
      clearTimeout(timer);
      locateGeneration.current++;
      chrome.tabs.onActivated.removeListener(activated);
      chrome.windows.onFocusChanged.removeListener(focused);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [locateActive]);
  return { focusedWindowId, locateActive };
}
