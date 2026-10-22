import Dexie, { type Table } from 'dexie';
import { initialState, normalizeState, type State } from '../core/model';

// A single atomic snapshot makes tree + runtime changes crash-consistent.
export class Database extends Dexie {
  snapshots!: Table<{ id: string; value: State }, string>;
  constructor(name = 'nested-tabs-v1') {
    super(name);
    this.version(1).stores({ snapshots: 'id' });
    this.version(2)
      .stores({ snapshots: 'id' })
      .upgrade(async (tx) => {
        const table = tx.table('snapshots');
        const current = await table.get('current');
        if (current) {
          await table.put({ id: 'migration-v1-backup', value: structuredClone(current.value) });
          current.value = normalizeState(current.value);
          await table.put(current);
        }
      });
  }
  async load(): Promise<State> {
    // The engine normalizes after recording the persisted signature, so a migration
    // or expired trash is written once while unchanged worker restarts stay read-only.
    return (await this.snapshots.get('current'))?.value ?? initialState();
  }
  async save(value: State): Promise<void> {
    await this.transaction('rw', this.snapshots, async () => {
      const prior = await this.snapshots.get('current');
      if (prior) await this.snapshots.put({ id: 'previous', value: prior.value });
      await this.snapshots.put({ id: 'current', value });
    });
  }
}
