import { useEffect, useState } from 'react';
import {
  emptyWorkdayStore,
  parseWorkdayStore,
  readWorkdaySettings,
  WORKDAY_KEY,
  WORKDAY_SETTINGS_KEY,
  type WorkdayCommand,
  type WorkdaySettings,
  type WorkdayStore,
} from '../core/workday';
import { readAway, WORKDAY_AWAY_KEY } from '../core/workday-service';
import { featureRequest } from '../shared/features';

/** A value kept in local storage that follows changes made in other views. */
function useStored<T>(key: string, read: (raw: unknown) => T, initial: T) {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    let live = true;
    const load = () =>
      chrome.storage.local
        .get(key)
        .then((v) => live && setValue(read(v[key])))
        .catch(() => {});
    void load();
    const changed = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && key in changes) void load();
    };
    chrome.storage.onChanged.addListener(changed);
    return () => {
      live = false;
      chrome.storage.onChanged.removeListener(changed);
    };
  }, [key]);
  return value;
}

const EMPTY = emptyWorkdayStore();
const DEFAULTS = readWorkdaySettings(undefined);

/** The stored work days, re-read whenever the background worker writes them. */
export const useWorkdayStore = (): WorkdayStore => useStored(WORKDAY_KEY, parseWorkdayStore, EMPTY);
export const useWorkdaySettings = (): WorkdaySettings =>
  useStored(WORKDAY_SETTINGS_KEY, readWorkdaySettings, DEFAULTS);
/** Time away from the computer that waits for a decision, if any. */
export const useWorkdayAway = () => useStored(WORKDAY_AWAY_KEY, readAway, undefined);
export const dismissWorkdayAway = () => chrome.storage.local.remove(WORKDAY_AWAY_KEY);

type Patch = {
  [K in keyof WorkdaySettings]?: WorkdaySettings[K] extends unknown[]
    ? WorkdaySettings[K]
    : WorkdaySettings[K] extends object
      ? Partial<WorkdaySettings[K]>
      : WorkdaySettings[K];
};
/** Changes some settings; the worker notices and reschedules its reminders. */
export async function setWorkdaySettings(patch: Patch) {
  const stored = (await chrome.storage.local.get(WORKDAY_SETTINGS_KEY))[WORKDAY_SETTINGS_KEY];
  const current = readWorkdaySettings(stored);
  const next: Record<string, unknown> = { ...current };
  for (const [key, value] of Object.entries(patch))
    next[key] =
      value && typeof value === 'object' && !Array.isArray(value)
        ? { ...(current[key as keyof WorkdaySettings] as object), ...value }
        : value;
  await chrome.storage.local.set({ [WORKDAY_SETTINGS_KEY]: readWorkdaySettings(next) });
}
/** Every change goes through the background worker, the store's only writer. */
export const workdayRequest = (command: WorkdayCommand) => featureRequest<WorkdayStore>(command);

/** The current time, refreshed every second while `live`, else every half minute. */
export function useClock(live: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), live ? 1000 : 30000);
    return () => clearInterval(timer);
  }, [live]);
  return now;
}
