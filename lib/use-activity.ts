import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { featureRequest } from '../shared/features';
import {
  localDay,
  type ActivityHop,
  type ActivityInterval,
  type ActivityPage,
  type AmbientInterval,
  type ActivityRule,
  type ActivitySummary,
  type TrackerSettings,
} from '../core/activity';
export interface TrackerView {
  settings: TrackerSettings;
  rules: ActivityRule[];
  status: string;
  current: ActivityPage | null;
  days: string[];
  rows: ActivityInterval[];
  /** Older builds and empty days return none. */
  hops?: ActivityHop[];
  ambient?: AmbientInterval[];
  summary?: ActivitySummary;
  summaryStale?: boolean;
}
type Snapshot = { data?: TrackerView; error: string };
type Entry = {
  snapshot: Snapshot;
  listeners: Set<() => void>;
  timer?: ReturnType<typeof setInterval>;
  generation: number;
  inflight?: Promise<void>;
};
const EMPTY: Snapshot = { error: '' };
/**
 * The background announces every capture and tracker change, so polling only keeps the
 * clock of the open visit moving; reads extend that visit without querying Chrome.
 */
const POLL_MS = 20000;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** One poll timer and one in-flight read per day, shared by every mounted subscriber. */
const entries = new Map<string, Entry>();
function publish(entry: Entry, patch: Partial<Snapshot>) {
  entry.snapshot = { ...entry.snapshot, ...patch };
  for (const listener of entry.listeners) listener();
}
/** Poll ticks join an in-flight read; `force` (after a mutation) always fetches fresh data. */
function refreshDay(day: string, force = false): Promise<void> {
  const entry = entries.get(day);
  if (!entry) return Promise.resolve();
  if (entry.inflight && !force) return entry.inflight;
  const token = ++entry.generation;
  const request = featureRequest<TrackerView>({ type: 'trackerRead', day })
    .then((value) => {
      if (token === entry.generation && entries.get(day) === entry)
        publish(entry, { data: value, error: '' });
    })
    .catch((e) => {
      if (token === entry.generation && entries.get(day) === entry)
        publish(entry, { error: message(e) });
    })
    .finally(() => {
      if (entry.inflight === request) entry.inflight = undefined;
    });
  entry.inflight = request;
  return request;
}
const onTrackerChanged = (m: { type?: string }) => {
  if (m?.type === 'trackerChanged') for (const key of entries.keys()) void refreshDay(key, true);
};
function subscribeDay(day: string, listener: () => void) {
  let entry = entries.get(day);
  if (!entry) {
    entry = { snapshot: EMPTY, listeners: new Set(), generation: 0 };
    entries.set(day, entry);
  }
  const current = entry;
  current.listeners.add(listener);
  if (current.listeners.size === 1) {
    if (entries.size === 1 && typeof chrome !== 'undefined' && chrome.runtime?.onMessage)
      chrome.runtime.onMessage.addListener(onTrackerChanged);
    void refreshDay(day);
    current.timer = setInterval(() => void refreshDay(day), POLL_MS);
  }
  return () => {
    current.listeners.delete(listener);
    if (!current.listeners.size) {
      clearInterval(current.timer);
      current.generation++;
      if (entries.get(day) === current) entries.delete(day);
      if (!entries.size && typeof chrome !== 'undefined' && chrome.runtime?.onMessage)
        chrome.runtime.onMessage.removeListener(onTrackerChanged);
    }
  };
}
const readDay = (day: string) => entries.get(day)?.snapshot ?? EMPTY;
export function useActivity(day = localDay()) {
  const snapshot = useSyncExternalStore(
    useCallback((listener: () => void) => subscribeDay(day, listener), [day]),
    () => readDay(day),
    () => EMPTY,
  );
  const [busy, setBusy] = useState(false);
  const [actError, setActError] = useState('');
  // A later successful read supersedes an earlier command failure, as before the shared store.
  useEffect(() => {
    if (snapshot.data) setActError('');
  }, [snapshot.data]);
  const refresh = useCallback(() => refreshDay(day, true), [day]);
  const act = async (command: Record<string, unknown>) => {
    setBusy(true);
    setActError('');
    try {
      const result = await featureRequest(command);
      // Settings, rules and summaries are shared across days, so every mounted day re-reads.
      await Promise.all([...entries.keys()].map((key) => refreshDay(key, true)));
      return result;
    } catch (e) {
      setActError(message(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { data: snapshot.data, error: actError || snapshot.error, busy, refresh, act };
}
