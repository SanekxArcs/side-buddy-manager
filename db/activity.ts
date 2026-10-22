import Dexie, { type Table } from 'dexie';
import type {
  ActivityCursor,
  ActivityInterval,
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
}
export class ActivityDatabase extends Dexie {
  intervals!: Table<ActivityInterval, string>;
  meta!: Table<TrackerMeta, string>;
  summaries!: Table<ActivitySummary, string>;
  previews!: Table<ActivitySummaryPreview, string>;
  constructor(name = 'nested-tabs-activity-v1') {
    super(name);
    this.version(1).stores({ intervals: 'id, day, start, url', meta: 'id', summaries: 'day' });
    this.version(2).stores({
      intervals: 'id, day, start, url',
      meta: 'id',
      summaries: 'day',
      previews: 'id, day, at',
    });
  }
}
