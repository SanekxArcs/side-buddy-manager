import { useEffect, useState } from 'react';
import { control, type MediaAction, type MediaState } from './media-script';

export type { MediaAction, MediaState };

/** Site access the page controls need; asked for only when Media controls is turned on. */
export const MEDIA_ORIGINS = ['http://*/*', 'https://*/*'];
const SETTING = 'mediaControls';
/** Tabs that played sound since they opened, as tab ID → site; kept for the session. */
export const MEDIA_TABS = 'mediaTabs';

const host = (url?: string) => {
  try {
    return new URL(url ?? '').host;
  } catch {
    return '';
  }
};
/**
 * Background side: remembers tabs that played sound so a paused player keeps its controls.
 * A tab leaves the list when it closes or moves to another site.
 */
const HOOK_ID = 'nested-media-session';
/**
 * Keeps the page-start media-key hook registered exactly while Media controls is on and
 * site access is granted.
 */
async function syncMediaHook() {
  const stored = await chrome.storage.local.get(SETTING);
  const on =
    stored[SETTING] === true && (await chrome.permissions.contains({ origins: MEDIA_ORIGINS }));
  const registered = await chrome.scripting.getRegisteredContentScripts({ ids: [HOOK_ID] });
  if (on && !registered.length)
    await chrome.scripting.registerContentScripts([
      {
        id: HOOK_ID,
        matches: MEDIA_ORIGINS,
        js: ['media-session.js'],
        runAt: 'document_start',
        world: 'MAIN',
        allFrames: true,
        persistAcrossSessions: true,
      },
    ]);
  else if (!on && registered.length)
    await chrome.scripting.unregisterContentScripts({ ids: [HOOK_ID] });
}

export function trackMediaTabs() {
  const sync = () => void syncMediaHook().catch((e) => console.error('Media controls:', e));
  sync();
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && SETTING in changes) sync();
  });
  chrome.permissions.onAdded.addListener(sync);
  chrome.permissions.onRemoved.addListener(sync);
  let queue = Promise.resolve();
  const edit = (change: (tabs: Record<string, string>) => boolean) => {
    queue = queue
      .then(async () => {
        const tabs = ((await chrome.storage.session.get(MEDIA_TABS))[MEDIA_TABS] ?? {}) as Record<
          string,
          string
        >;
        if (change(tabs)) await chrome.storage.session.set({ [MEDIA_TABS]: tabs });
      })
      .catch(() => {});
  };
  chrome.tabs.onUpdated.addListener((id, info, tab) => {
    if (info.audible && !tab.incognito)
      edit((tabs) => {
        if (tabs[id] === host(tab.url)) return false;
        tabs[id] = host(tab.url);
        return true;
      });
    else if (info.url)
      edit((tabs) => {
        if (!(id in tabs) || tabs[id] === host(info.url)) return false;
        delete tabs[id];
        return true;
      });
  });
  chrome.tabs.onRemoved.addListener((id) =>
    edit((tabs) => {
      if (!(id in tabs)) return false;
      delete tabs[id];
      return true;
    }),
  );
  chrome.tabs.onReplaced.addListener((added, removed) =>
    edit((tabs) => {
      if (!(removed in tabs)) return false;
      tabs[added] = tabs[removed]!;
      delete tabs[removed];
      return true;
    }),
  );
}

/** Finds the frame that holds the player (playing first) and runs the action there. */
export async function mediaAction(
  tabId: number,
  action: MediaAction,
  value?: number,
): Promise<MediaState | undefined> {
  const probes = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    world: 'MAIN',
    func: control,
    // Chrome rejects `undefined` in args ("Value is unserializable"); send null.
    args: ['probe', null],
  });
  const states = probes.filter((p) => (p.result as MediaState | undefined)?.found);
  const frame =
    states.find((p) => !(p.result as MediaState).paused) ??
    states.find((p) => p.frameId === 0) ??
    states[0];
  if (!frame) return undefined;
  if (action === 'probe') return frame.result as MediaState;
  const [run] = await chrome.scripting.executeScript({
    target: { tabId, frameIds: [frame.frameId] },
    world: 'MAIN',
    func: control,
    args: [action, value ?? null],
  });
  return run?.result as MediaState | undefined;
}

const hasAccess = () => chrome.permissions.contains({ origins: MEDIA_ORIGINS }).catch(() => false);

/** Media controls are on when the setting is on and Chrome granted site access. */
export function useMediaControls() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    const read = async () => {
      const stored = await chrome.storage.local.get(SETTING).catch(() => ({}));
      const wanted = (stored as Record<string, unknown>)[SETTING] === true;
      const granted = wanted && (await hasAccess());
      if (live) setOn(wanted && granted);
    };
    void read();
    const changed = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && SETTING in changes) void read();
    };
    chrome.storage.onChanged.addListener(changed);
    chrome.permissions.onRemoved.addListener(read);
    return () => {
      live = false;
      chrome.storage.onChanged.removeListener(changed);
      chrome.permissions.onRemoved.removeListener(read);
    };
  }, []);
  return on;
}

/** Turning on asks for site access first, inside the click, as Chrome requires. */
export async function setMediaControls(on: boolean) {
  if (on && !(await chrome.permissions.request({ origins: MEDIA_ORIGINS }))) return false;
  await chrome.storage.local.set({ [SETTING]: on });
  return on;
}

/** Tabs that played sound this session; a paused player stays listed so it can resume. */
export function useMediaTabs() {
  const [ids, setIds] = useState<Set<number>>(new Set());
  useEffect(() => {
    let live = true;
    const read = () =>
      chrome.storage.session
        .get(MEDIA_TABS)
        .then((v) => {
          if (live) setIds(new Set(Object.keys(v[MEDIA_TABS] ?? {}).map(Number)));
        })
        .catch(() => {});
    void read();
    const changed = (changes: Record<string, unknown>, area: string) => {
      if (area === 'session' && MEDIA_TABS in changes) void read();
    };
    chrome.storage.onChanged.addListener(changed);
    return () => {
      live = false;
      chrome.storage.onChanged.removeListener(changed);
    };
  }, []);
  return ids;
}

const PANEL_SETTING = 'mediaPanel';

/** Whether the sound list stays open under the header instead of behind the speaker. */
export function useMediaPanel() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    const read = () =>
      chrome.storage.local
        .get(PANEL_SETTING)
        .then((v) => live && setOn(v[PANEL_SETTING] === true))
        .catch(() => {});
    void read();
    const changed = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && PANEL_SETTING in changes) void read();
    };
    chrome.storage.onChanged.addListener(changed);
    return () => {
      live = false;
      chrome.storage.onChanged.removeListener(changed);
    };
  }, []);
  return on;
}

export const setMediaPanel = (on: boolean) => chrome.storage.local.set({ [PANEL_SETTING]: on });
