import { suggestFolder } from './ai';
import {
  consumeSelfCreated,
  createBookmark,
  ensureFolder,
  isBookmarkable,
  loadIndex,
  targetLabel,
  type BookmarkIndex,
  type Target,
} from './bookmarks';
import { getSettings } from './settings';
import { errorText, t } from '../i18n-core';
import { languageReady } from '../worker-language';
export const BOOKMARK_ACTIVITY = 'nestedBookmarkActivity';
/** Filing titles whose message is an error text, translated through errorText when shown. */
export const FILING_ERRORS = new Set([
  'Bookmark not sorted',
  'Could not undo',
  'Could not save bookmark',
]);
export type FilingEvent = {
  id: string;
  title: string;
  message: string;
  at: number;
  undone?: boolean;
  undo?: {
    bookmarkId: string;
    parentId?: string;
    index?: number;
    destination?: string;
    createdFolderId?: string;
  };
};
export async function recordFiling(event: Omit<FilingEvent, 'id' | 'at'>) {
  const item: FilingEvent = { ...event, id: crypto.randomUUID(), at: Date.now() };
  const data = await chrome.storage.local.get(BOOKMARK_ACTIVITY);
  await chrome.storage.local.set({
    [BOOKMARK_ACTIVITY]: [
      item,
      ...((data[BOOKMARK_ACTIVITY] as FilingEvent[] | undefined) ?? []),
    ].slice(0, 30),
  });
  if (
    (await getSettings()).notifyFiled &&
    (await chrome.permissions.contains({ permissions: ['notifications'] }))
  ) {
    // History keeps the English keys (the panel translates them); the notification is shown now.
    await languageReady();
    await chrome.notifications.create(`bookmark:${item.id}`, {
      type: 'basic',
      iconUrl: 'icons/icon-128.png',
      title: t(event.title),
      message: FILING_ERRORS.has(event.title) ? errorText(event.message) : event.message,
      ...(event.undo ? { buttons: [{ title: t('Undo') }] } : {}),
    });
  }
}
export async function undoFiling(id: string) {
  const data = await chrome.storage.local.get(BOOKMARK_ACTIVITY);
  const list = (data[BOOKMARK_ACTIVITY] ?? []) as FilingEvent[];
  const event = list.find((e) => e.id === id);
  if (!event?.undo) return;
  const undo = event.undo;
  const [current] = await chrome.bookmarks.get(undo.bookmarkId);
  if (undo.destination && current?.parentId !== undo.destination)
    throw Error('This bookmark was moved manually. Its current location has been kept.');
  if (undo.parentId) {
    const children = await chrome.bookmarks.getChildren(undo.parentId);
    await chrome.bookmarks.move(undo.bookmarkId, {
      parentId: undo.parentId,
      index: Math.min(undo.index ?? 0, children.length),
    });
  } else await chrome.bookmarks.remove(undo.bookmarkId);
  if (undo.createdFolderId) {
    const children = await chrome.bookmarks
      .getChildren(undo.createdFolderId)
      .catch(() => undefined);
    if (children?.length === 0) await chrome.bookmarks.remove(undo.createdFolderId);
  }
  await chrome.storage.local.set({
    [BOOKMARK_ACTIVITY]: list.map((e) =>
      e.id === id ? { ...e, undo: undefined, undone: true } : e,
    ),
  });
}
/**
 * The Chrome star drops a new bookmark into a root folder or the last folder used.
 * Anything else was placed on purpose and is left alone.
 */
export function isUnfiled(index: BookmarkIndex, id: string, parentId: string) {
  const parent = index.folderById.get(parentId);
  if (!parent || parent.locked) return false;
  if (parent.isRoot) return true;
  let last: { parentId: string; dateAdded: number } | undefined;
  for (const b of index.bookmarks)
    if (b.id !== id && (!last || b.dateAdded > last.dateAdded)) last = b;
  return last?.parentId === parentId;
}
/** Host with its port: localhost:3000 and localhost:8080 are different sites. */
const siteHost = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return '';
  }
};
/** Local fallback only files when this site already has a unique destination. */
export function localDestination(
  index: BookmarkIndex,
  url: string,
  except?: string,
): Target | undefined {
  const host = siteHost(url);
  if (!host) return;
  const counts = new Map<string, number>();
  for (const b of index.bookmarks)
    if (
      b.id !== except &&
      siteHost(b.url) === host &&
      !index.folderById.get(b.parentId)?.locked &&
      !index.folderById.get(b.parentId)?.isRoot
    )
      counts.set(b.parentId, (counts.get(b.parentId) ?? 0) + 1);
  const ordered = [...counts].sort((a, b) => b[1] - a[1]);
  if (!ordered[0] || ordered[0][1] === ordered[1]?.[1]) return;
  return { type: 'existing', folderId: ordered[0][0] };
}
export async function saveSuggestedBookmark(url: string, title: string) {
  if (!(await chrome.permissions.contains({ permissions: ['bookmarks'] })))
    throw Error('Enable bookmark access in the Bookmarks tab first.');
  if (!isBookmarkable(url)) throw Error('This page cannot be bookmarked.');
  const settings = await getSettings(),
    index = await loadIndex();
  const existing = index.bookmarks.find((b) => b.url === url);
  if (existing) {
    await recordFiling({ title: 'Already bookmarked', message: `${title} · ${existing.path}` });
    return;
  }
  const target = settings.apiKey
    ? (await suggestFolder({ settings, index }, { url, title })).target
    : localDestination(index, url);
  if (!target) throw Error('No matching folder found. Pick one in Save page, or add a Gemini key.');
  const result = await ensureFolder(target, index, settings.newFolderRoot);
  const created = await createBookmark({ parentId: result.folderId, title, url });
  await recordFiling({
    title: 'Bookmark saved',
    message: `${title} → ${targetLabel(target, index, settings.newFolderRoot)}`,
    undo: {
      bookmarkId: created.id,
      destination: result.folderId,
      createdFolderId: result.createdNew ? result.folderId : undefined,
    },
  });
}
export function startBookmarkAutomation() {
  let importing = false;
  let attached = false;
  let queue: Promise<void> = Promise.resolve();
  let burstUntil = 0;
  const recent: number[] = [];
  const touched = new Set<string>();
  const pending = new Set<string>();
  const moved = (id: string) => {
    if (pending.has(id)) touched.add(id);
  };
  const begin = () => {
    importing = true;
  };
  const end = () => {
    importing = false;
    burstUntil = Date.now() + 3000;
  };
  const created = (id: string, b: chrome.bookmarks.BookmarkTreeNode) => {
    if (!b.url || importing) return;
    const now = Date.now();
    recent.push(now);
    while (recent.length && now - recent[0]! > 3000) recent.shift();
    if (recent.length >= 4) burstUntil = now + 3000;
    pending.add(id);
    queue = queue
      .then(async () => {
        if (await consumeSelfCreated(b.url!)) return;
        const settings = await getSettings();
        if (!settings.autoSort) return;
        await new Promise((resolve) => setTimeout(resolve, 1000));
        if (importing || burstUntil > Date.now() || touched.has(id)) return;
        const index = await loadIndex();
        if (!isUnfiled(index, id, b.parentId ?? '')) return;
        const suggestion = settings.apiKey
          ? (await suggestFolder({ settings, index }, { title: b.title, url: b.url! })).target
          : localDestination(index, b.url!, id);
        if (!suggestion) return;
        const latestSettings = await getSettings();
        const [current] = await chrome.bookmarks.get(id).catch(() => []);
        if (
          !latestSettings.autoSort ||
          !current ||
          current.url !== b.url ||
          current.parentId !== b.parentId ||
          touched.has(id) ||
          importing ||
          burstUntil > Date.now()
        )
          return;
        if (suggestion.type === 'existing' && suggestion.folderId === current.parentId) return;
        const result = await ensureFolder(suggestion, index, settings.newFolderRoot);
        // Recheck after folder creation, which also yields to manual changes.
        const [fresh] = await chrome.bookmarks.get(id).catch(() => []);
        if (!fresh || touched.has(id) || fresh.parentId !== current.parentId) return;
        await chrome.bookmarks.move(id, { parentId: result.folderId });
        await recordFiling({
          title: 'Bookmark sorted',
          message: `${b.title} → ${targetLabel(suggestion, index, settings.newFolderRoot)}`,
          undo: {
            bookmarkId: id,
            parentId: current.parentId,
            index: current.index,
            destination: result.folderId,
            createdFolderId: result.createdNew ? result.folderId : undefined,
          },
        });
      })
      .catch((e) =>
        recordFiling({ title: 'Bookmark not sorted', message: String(e) }).catch(() => {}),
      )
      .finally(() => {
        pending.delete(id);
        touched.delete(id);
      });
  };
  const attach = () => {
    if (attached || !chrome.bookmarks) return;
    attached = true;
    chrome.bookmarks.onCreated.addListener(created);
    chrome.bookmarks.onMoved.addListener(moved);
    chrome.bookmarks.onChanged.addListener(moved);
    chrome.bookmarks.onImportBegan.addListener(begin);
    chrome.bookmarks.onImportEnded.addListener(end);
  };
  // Register synchronously when available so MV3 can wake the worker for bookmark events.
  // notifications is optional too: attach the Undo button handler once it is granted.
  let notificationsAttached = false;
  const attachNotifications = () => {
    if (notificationsAttached || !chrome.notifications) return;
    notificationsAttached = true;
    chrome.notifications.onButtonClicked.addListener((id) => {
      if (id.startsWith('bookmark:'))
        void undoFiling(id.slice(9))
          .then(() => chrome.notifications.clear(id))
          .catch((e) => recordFiling({ title: 'Could not undo', message: String(e) }));
    });
  };
  attach();
  attachNotifications();
  chrome.permissions.onAdded.addListener(() => {
    attach();
    attachNotifications();
  });
}
