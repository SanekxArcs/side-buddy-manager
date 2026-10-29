import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, it, expect } from 'vitest';
import { Database } from '../db/database';
import { initialState, makeNode, INBOX } from '../core/model';

describe('Dexie snapshot persistence', () => {
  it('atomically saves tree and pending closures and retains the prior snapshot', async () => {
    const name = `test-${crypto.randomUUID()}`;
    let db = new Database(name);
    const s = initialState();
    await db.save(s);
    const n = { ...makeNode('tab', 'Closed', INBOX), url: 'https://example.com', pending: true };
    s.nodes.push(n);
    await db.save(s);
    db.close();
    db = new Database(name);
    const loaded = await db.load();
    expect(loaded.nodes.find((a) => a.id === n.id)?.pending).toBe(true);
    expect((await db.snapshots.get('previous'))?.value.nodes).toHaveLength(1);
    await db.delete();
  });
  it('keeps undo copies that share unchanged nodes shared after a reload', async () => {
    const name = `shared-${crypto.randomUUID()}`;
    let db = new Database(name);
    const s = initialState();
    const node = makeNode('folder', 'Same', INBOX);
    s.history = [1, 2].map((i) => ({
      id: `h${i}`,
      title: 'edit',
      at: i,
      nodes: [node],
      rules: [],
    }));
    await db.save(s);
    db.close();
    db = new Database(name);
    const loaded = await db.load();
    expect(loaded.history![0]!.nodes[0]).toBe(loaded.history![1]!.nodes[0]);
    await db.delete();
  });
  it('migrates v1 saved links and preserves the untouched pre-migration snapshot', async () => {
    const name = `migration-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(1).stores({ snapshots: 'id' });
    const state = initialState();
    const n = { ...makeNode('tab', 'Original', INBOX), url: 'https://example.com/home' };
    state.nodes.push(n);
    await old.table('snapshots').put({ id: 'current', value: state });
    old.close();
    const db = new Database(name);
    const loaded = await db.load();
    expect(loaded.nodes.find((x) => x.id === n.id)?.home?.url).toBe(n.url);
    expect(
      (await db.snapshots.get('migration-v1-backup'))?.value.nodes.find((x) => x.id === n.id)?.home,
    ).toBeUndefined();
    await db.delete();
  });
});
