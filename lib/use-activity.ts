import { useCallback, useEffect, useRef, useState } from 'react';
import { featureRequest } from '../shared/features';
import {
  localDay,
  type ActivityInterval,
  type ActivityPage,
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
  summary?: ActivitySummary;
  summaryStale?: boolean;
}
export function useActivity(day = localDay()) {
  const [data, setData] = useState<TrackerView>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const token = ++generation.current;
    try {
      const value = await featureRequest<TrackerView>({ type: 'trackerRead', day });
      if (token === generation.current) {
        setData(value);
        setError('');
      }
    } catch (e) {
      if (token === generation.current) setError(e instanceof Error ? e.message : String(e));
    }
  }, [day]);
  useEffect(() => {
    setData(undefined);
    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    return () => {
      clearInterval(timer);
      generation.current++;
    };
  }, [refresh]);
  const act = async (command: Record<string, unknown>) => {
    setBusy(true);
    setError('');
    try {
      const result = await featureRequest(command);
      await refresh();
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { data, error, busy, refresh, act };
}
