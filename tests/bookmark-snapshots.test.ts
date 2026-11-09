import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  deleteSnapshot,
  snapshotDB,
  snapshotUrl,
  storeSnapshot,
  type PageSnapshot,
} from '../lib/bookmarks/snapshots';
const meta: PageSnapshot = {
  id: 'test',
  bookmarkId: 'b',
  title: 'Saved',
  url: 'https://test.local',
  capturedUrl: 'https://test.local',
  createdAt: 1,
  format: 'png',
  size: 0,
};
afterEach(async () => {
  await snapshotDB.snapshots.clear();
  await snapshotDB.files.clear();
});
describe('local page archives', () => {
  it('stores metadata and bytes atomically and deletes both', async () => {
    const file = new Blob(['saved content']);
    await storeSnapshot(meta, file, file);
    expect((await snapshotDB.snapshots.get('test'))?.size).toBe(file.size);
    expect(await (await snapshotDB.files.get('test'))?.content.text()).toBe('saved content');
    await deleteSnapshot('test');
    expect(await snapshotDB.snapshots.count()).toBe(0);
    expect(await snapshotDB.files.count()).toBe(0);
  });
  it('does not leave a file if a duplicate metadata ID fails', async () => {
    await snapshotDB.snapshots.add(meta);
    await expect(storeSnapshot(meta, new Blob(['x']), new Blob(['x']))).rejects.toThrow();
    expect(await snapshotDB.files.count()).toBe(0);
  });
  it('rejects empty captures and non-web or credential-bearing URLs', async () => {
    await expect(storeSnapshot(meta, new Blob([]), new Blob([]))).rejects.toThrow();
    for (const url of [
      'file:///private',
      'chrome://settings',
      'javascript:alert(1)',
      'https://user:password@test.local',
    ])
      expect(() => snapshotUrl(url)).toThrow();
    expect(snapshotUrl('https://test.local/page')).toBe('https://test.local/page');
  });
});
