import Dexie, { type Table } from 'dexie';
import type {
  ActivityCursor,
  ActivityInterval,
  ActivityHop,
  AmbientCursor,
  AmbientInterval,
  HopEnd,
  ActivityRule,
  ActivitySummary,
  TrackerSettings,
  ActivitySummaryPreview,
} from '../core/activity';
export interface TrackerMeta {
  id: 'state';
  cursor: ActivityCursor | null;
  settings: TrackerSettings;
  rules: ActivityRule[];
  status: string;
  privacyEpoch?: number;
  /** Tabs playing or in view but not focused, as of the last capture. */
  ambient?: AmbientCursor[];
  /** The last focused page and when it lost focus, so a hop after a pause knows its origin. */
  lastFocused?: { page: HopEnd; at: number };
}
export class ActivityDatabase extends Dexie {
  intervals!: Table<ActivityInterval, string>;
  meta!: Table<TrackerMeta, string>;
  summaries!: Table<ActivitySummary, string>;
  previews!: Table<ActivitySummaryPreview, string>;
  hops!: Table<ActivityHop, string>;
  ambient!: Table<AmbientInterval, string>;
  constructor(name = 'nested-tabs-activity-v1') {
    super(name);
    this.version(1).stores({ intervals: 'id, day, start, url', meta: 'id', summaries: 'day' });
    this.version(2).stores({
      intervals: 'id, day, start, url',
      meta: 'id',
      summaries: 'day',
      previews: 'id, day, at',
    });
    this.version(3).stores({
      intervals: 'id, day, start, url',
      meta: 'id',
      summaries: 'day',
      previews: 'id, day, at',
      hops: 'id, day, at',
      ambient: 'id, day, start',
    });
  }
}
