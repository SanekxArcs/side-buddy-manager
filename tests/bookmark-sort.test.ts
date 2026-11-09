import { describe, expect, it, vi } from 'vitest';
import { bookmarksInScope } from '../lib/bookmarks/mutations';
import { sortBookmarks } from '../lib/bookmarks/ai';
import { generateJSON } from '../lib/bookmarks/gemini';
import type { BookmarkIndex, Folder } from '../lib/bookmarks/bookmarks';
import type { Settings } from '../lib/bookmarks/settings';
vi.mock('../lib/bookmarks/gemini', () => ({ generateJSON: vi.fn() }));
function fixture(count = 3): BookmarkIndex {
  const folders = ['root', 'folder', 'deep', 'other', 'locked'].map((id, i) => ({
    id,
    title: id,
    path: id,
    parentId: i ? 'root' : null,
    isRoot: !i,
    locked: id === 'locked',
    childFolderIds: id === 'root' ? ['folder', 'other', 'locked'] : id === 'folder' ? ['deep'] : [],
  })) as Folder[];
  const bookmarks = Array.from({ length: count }, (_, i) => ({
    id: `b${i}`,
    title: `Page ${i}`,
    url: `https://test.local/${i}`,
    parentId: i === 0 ? 'folder' : i === 1 ? 'deep' : i === 2 ? 'locked' : 'other',
    path: 'folder',
    index: i,
    dateAdded: 0,
  }));
  return {
    folders,
    bookmarks,
    roots: [folders[0]!],
    folderById: new Map(folders.map((f) => [f.id, f])),
    bookmarkById: new Map(bookmarks.map((b) => [b.id, b])),
  };
}
describe('bookmark AI scope and notes', () => {
  it('selects one saved bookmark, all folder descendants, or all writable items without unrelated selection', () => {
    const index = fixture(5);
    expect(bookmarksInScope(index, ['b1']).map((b) => b.id)).toEqual(['b1']);
    expect(bookmarksInScope(index, ['folder']).map((b) => b.id)).toEqual(['b0', 'b1']);
    expect(bookmarksInScope(index, ['folder', 'b1']).map((b) => b.id)).toEqual(['b0', 'b1']);
    expect(bookmarksInScope(index, []).length).toBe(0);
    expect(bookmarksInScope(index).map((b) => b.id)).toEqual(['b0', 'b1', 'b3', 'b4']);
  });
  it('processes more than one batch, passes the goal every time, rejects out-of-scope IDs', async () => {
    const index = fixture(83);
    const mocked = vi.mocked(generateJSON).mockReset();
    mocked.mockResolvedValue({
      moves: [
        { bookmarkId: 'b0', folderId: 'other', reason: 'Fits' },
        { bookmarkId: 'unknown', folderId: 'other' },
      ],
    });
    const progress = vi.fn();
    const moves = await sortBookmarks(
      {
        index,
        settings: { apiKey: 'test', geminiModel: 'test', newFolderRoot: 'bar' } as Settings,
      },
      bookmarksInScope(index),
      progress,
      'Organize by topic',
    );
    expect(mocked).toHaveBeenCalledTimes(3);
    for (const [request] of mocked.mock.calls)
      expect(request.prompt).toContain('Organize by topic');
    expect(moves.map((m) => m.bookmarkId)).toEqual(['b0']);
    expect(progress).toHaveBeenLastCalledWith(82, 82);
  });
  it('does not call the provider after cancellation', async () => {
    const controller = new AbortController();
    controller.abort();
    vi.mocked(generateJSON).mockClear();
    await expect(
      sortBookmarks(
        { index: fixture(), settings: {} as Settings, signal: controller.signal },
        fixture().bookmarks,
      ),
    ).rejects.toThrow();
    expect(generateJSON).not.toHaveBeenCalled();
  });
});
