import Dexie, { type Table } from 'dexie';
import type { State } from '../core/model';
import type { ActivityBackup, BackupPreferences } from '../core/full-backup-format';
export interface TransferJob {
  id: string;
  kind: 'export' | 'import';
  at: number;
  parts: number;
  received: number;
  chars: number;
  confirmed?: boolean;
}
export interface RestoreJournal {
  id: 'restore';
  tree: State;
  activity: ActivityBackup;
  settings: Record<string, unknown>;
  preferences: BackupPreferences;
}
export class TransferDatabase extends Dexie {
  jobs!: Table<TransferJob, string>;
  chunks!: Table<{ job: string; index: number; text: string }, [string, number]>;
  journal!: Table<RestoreJournal, string>;
  constructor(name = 'nested-tabs-transfers-v1') {
    super(name);
    this.version(1).stores({ jobs: 'id, at', chunks: '[job+index], job', journal: 'id' });
  }
}
