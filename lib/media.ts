import { useEffect, useState } from 'react';
import { control, type MediaAction, type MediaState } from './media-script';
import { VOLUME_MODES, type VolumeMode } from './volume-scale';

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

/** A switch kept in local storage that follows changes from other views. */
function useStoredFlag(key: string, fallback: boolean) {
  const [on, setOn] = useState(fallback);
  useEffect(() => {
    let live = true;
    const read = () =>
      chrome.storage.local
        .get(key)
        .then((v) => live && setOn(typeof v[key] === 'boolean' ? v[key] : fallback))
        .catch(() => {});
    void read();
    const changed = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && key in changes) void read();
    };
    chrome.storage.onChanged.addListener(changed);
    return () => {
      live = false;
      chrome.storage.onChanged.removeListener(changed);
    };
  }, [key, fallback]);
  return on;
}

const PANEL_SETTING = 'mediaPanel';
const SNAP_SETTING = 'volumeSnap';
const TENTHS_SETTING = 'volumeTenths';
const MODE_SETTING = 'volumeMode';
/** Unreleased switch from before the three modes: true meant Custom. */
const LEGACY_FINE_SETTING = 'volumeFine';

/** Whether the sound list stays open under the header instead of behind the speaker. */
export const useMediaPanel = () => useStoredFlag(PANEL_SETTING, false);
export const setMediaPanel = (on: boolean) => chrome.storage.local.set({ [PANEL_SETTING]: on });

/** Whether the volume bar stops only at marks (on by default). */
export const useVolumeSnap = () => useStoredFlag(SNAP_SETTING, true);

/** Snapping to marks and 0.1 % steps exclude each other: turning one on turns the other off. */
function setExclusive(key: string, other: string, on: boolean) {
  const values: Record<string, boolean> = { [key]: on };
  if (on) values[other] = false;
  return chrome.storage.local.set(values);
}
export const setVolumeSnap = (on: boolean) => setExclusive(SNAP_SETTING, TENTHS_SETTING, on);

/** Whether the volume bar and its keys move in 0.1 % steps (off by default). */
export const useVolumeTenths = () => useStoredFlag(TENTHS_SETTING, false);
export const setVolumeTenths = (on: boolean) => setExclusive(TENTHS_SETTING, SNAP_SETTING, on);

/** How the volume bar maps to the page volume: Linear (default), Custom or Perceptual. */
export function useVolumeMode(): VolumeMode {
  const [mode, setMode] = useState<VolumeMode>('linear');
  useEffect(() => {
    let live = true;
    const read = () =>
      chrome.storage.local
        .get([MODE_SETTING, LEGACY_FINE_SETTING])
        .then((v) => {
          if (!live) return;
          const stored = v[MODE_SETTING];
          setMode(
            VOLUME_MODES.includes(stored as VolumeMode)
              ? (stored as VolumeMode)
              : v[LEGACY_FINE_SETTING] === true
                ? 'fine'
                : 'linear',
          );
        })
        .catch(() => {});
    void read();
    const changed = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && (MODE_SETTING in changes || LEGACY_FINE_SETTING in changes)) void read();
    };
    chrome.storage.onChanged.addListener(changed);
    return () => {
      live = false;
      chrome.storage.onChanged.removeListener(changed);
    };
  }, []);
  return mode;
}
export const setVolumeMode = (mode: VolumeMode) =>
  chrome.storage.local.set({ [MODE_SETTING]: mode }).then(() =>
    chrome.storage.local.remove(LEGACY_FINE_SETTING),
  );
