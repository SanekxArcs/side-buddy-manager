import { describe, expect, it, vi } from 'vitest';
import {
  isUnfiled,
  localDestination,
  recordFiling,
  startBookmarkAutomation,
} from '../lib/bookmarks/automation';
import type { BookmarkIndex } from '../lib/bookmarks/bookmarks';

const folder = (id: string, parentId: string | null, isRoot = false) => ({
  id,
  parentId,
  index: 0,
  title: id,
  path: id,
  depth: isRoot ? 0 : 1,
  isRoot,
  locked: false,
  bookmarkCount: 0,
  childFolderIds: [],
});
const mark = (id: string, parentId: string, url: string, dateAdded: number) => ({
  id,
  parentId,
  index: 0,
  title: id,
  url,
  path: parentId,
  dateAdded,
});
function index(bookmarks: ReturnType<typeof mark>[]): BookmarkIndex {
  const folders = [
    folder('bar', null, true),
    folder('other', null, true),
    folder('dev', 'bar'),
    folder('news', 'bar'),
  ];
  return {
    folders,
    bookmarks,
    roots: folders.filter((f) => f.isRoot),
    folderById: new Map(folders.map((f) => [f.id, f])),
    bookmarkById: new Map(bookmarks.map((b) => [b.id, b])),
  } as unknown as BookmarkIndex;
}

describe('bookmark auto-filing', () => {
  it('treats roots and the last-used folder as unfiled, other folders as deliberate', () => {
    const idx = index([
      mark('a', 'news', 'https://n.test/1', 1),
      mark('new', 'dev', 'https://g.test/x', 2),
    ]);
    expect(isUnfiled(idx, 'new', 'other')).toBe(true);
    expect(isUnfiled(idx, 'new', 'news')).toBe(true);
    expect(isUnfiled(idx, 'new', 'dev')).toBe(false);
  });
  it('learns destinations only from real folders with one clear winner', () => {
    const idx = index([
      mark('a', 'dev', 'https://github.com/a', 1),
      mark('b', 'other', 'https://github.com/b', 2),
      mark('c', 'other', 'https://github.com/c', 3),
    ]);
    expect(localDestination(idx, 'https://github.com/z')).toEqual({
      type: 'existing',
      folderId: 'dev',
    });
    expect(localDestination(idx, 'https://gitlab.com/z')).toBeUndefined();
    expect(
      localDestination(
        index([mark('a', 'dev', 'https://x.test/', 1), mark('b', 'news', 'https://x.test/2', 2)]),
        'https://x.test/3',
      ),
    ).toBeUndefined();
  });
  it('takes another port of the same host for another site', () => {
    const idx = index([
      mark('a', 'dev', 'http://localhost:3000/a', 1),
      mark('b', 'news', 'http://localhost:8080/b', 2),
      mark('c', 'news', 'http://localhost:8080/c', 3),
      mark('d', 'dev', 'https://www.x.test:443/d', 4),
    ]);
    const dev = { type: 'existing', folderId: 'dev' };
    expect(localDestination(idx, 'http://localhost:3000/z')).toEqual(dev);
    expect(localDestination(idx, 'http://localhost:5173/z')).toBeUndefined();
    expect(localDestination(idx, 'https://x.test/z')).toEqual(dev);
  });
});

describe('filing notifications', () => {
  const file = async (stored: object) => {
    const create = vi.fn();
    vi.stubGlobal('chrome', {
      permissions: { contains: async () => true },
      notifications: { create },
      i18n: { getUILanguage: () => 'en' },
      storage: {
        local: { get: async () => ({ nestedBookmarkSettings: stored }), set: async () => {} },
        onChanged: { addListener: () => {} },
      },
    });
    try {
      await recordFiling({ title: 'Bookmark filed', message: 'Dev' });
      return create.mock.calls.length;
    } finally {
      vi.unstubAllGlobals();
    }
  };
  it('follow their own setting, on by default', async () => {
    expect(await file({})).toBe(1);
    expect(await file({ notifyFiled: false })).toBe(0);
  });
});

describe('notification undo listener', () => {
  it('attaches once when the notifications permission is granted later', () => {
    const onAdded: (() => void)[] = [];
    const stub: Record<string, unknown> = {
      permissions: { onAdded: { addListener: (fn: () => void) => onAdded.push(fn) } },
    };
    vi.stubGlobal('chrome', stub);
    try {
      startBookmarkAutomation();
      const addListener = vi.fn();
      stub.notifications = { onButtonClicked: { addListener } };
      onAdded.forEach((fn) => fn());
      expect(addListener).toHaveBeenCalledTimes(1);
      onAdded.forEach((fn) => fn());
      expect(addListener).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
