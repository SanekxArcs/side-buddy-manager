import { createBookmark, loadIndex, type BookmarkIndex } from './bookmarks';
import { tryMarkSelfCreated } from './self-created';
type Node = chrome.bookmarks.BookmarkTreeNode;
export function isWritable(index: BookmarkIndex, id: string) {
  const folder = index.folderById.get(id);
  return folder
    ? !folder.locked && !folder.isRoot
    : !!index.bookmarkById.get(id) &&
        !index.folderById.get(index.bookmarkById.get(id)!.parentId)?.locked;
}
export function descendants(index: BookmarkIndex, id: string): Set<string> {
  const result = new Set<string>([id]);
  const visit = (parent: string) => {
    for (const child of index.folderById.get(parent)?.childFolderIds ?? []) {
      result.add(child);
      visit(child);
    }
  };
  visit(id);
  return result;
}
/** Explicit scope never inherits unrelated UI selection; folders include all descendants. */
export function bookmarksInScope(index: BookmarkIndex, ids?: string[]) {
  const selected = ids === undefined ? undefined : new Set(ids);
  const folders = new Set(
    (ids ?? [])
      .filter((id) => index.folderById.has(id))
      .flatMap((id) => [...descendants(index, id)]),
  );
  return index.bookmarks.filter(
    (b) => isWritable(index, b.id) && (!selected || selected.has(b.id) || folders.has(b.parentId)),
  );
}
export function topLevelSelection(index: BookmarkIndex, ids: string[]) {
  const selected = new Set(ids);
  return [...selected].filter((id) => {
    let parent: string | null | undefined =
      index.folderById.get(id)?.parentId ?? index.bookmarkById.get(id)?.parentId;
    while (parent) {
      if (selected.has(parent)) return false;
      parent = index.folderById.get(parent)?.parentId;
    }
    return true;
  });
}
export function validBookmarkUrl(url: string) {
  const parsed = new URL(url.trim());
  if (!['http:', 'https:', 'ftp:', 'file:'].includes(parsed.protocol))
    throw Error('Use an http, https, ftp or file URL.');
  return parsed.href;
}
/** Puts a node back at final index `index`; Chrome's move index counts the node's old slot. */
async function placeAt(id: string, parentId: string, index: number) {
  const [node] = await chrome.bookmarks.get(id);
  const children = await chrome.bookmarks.getChildren(parentId);
  const shift = node?.parentId === parentId && (node.index ?? 0) < index ? 1 : 0;
  await chrome.bookmarks.move(id, {
    parentId,
    index: Math.max(0, Math.min(index + shift, children.length)),
  });
}
export async function moveNodes(ids: string[], parentId: string, position?: number) {
  const index = await loadIndex();
  if (!index.folderById.has(parentId) || index.folderById.get(parentId)!.locked)
    throw Error('Choose a writable bookmark folder.');
  const selected = topLevelSelection(index, ids);
  for (const id of selected) {
    if (!isWritable(index, id)) throw Error('Browser roots and managed bookmarks cannot be moved.');
    if (descendants(index, id).has(parentId))
      throw Error('A folder cannot be moved inside itself.');
  }
  const before: { id: string; parentId: string; index: number }[] = [];
  try {
    for (const id of selected) {
      const node = (await chrome.bookmarks.get(id))[0]!;
      const children = await chrome.bookmarks.getChildren(parentId);
      // Chrome's index is the slot before the node leaves it, so children.length is the end.
      const at =
        position === undefined ? undefined : Math.max(0, Math.min(position, children.length));
      await chrome.bookmarks.move(id, { parentId, ...(at !== undefined ? { index: at } : {}) });
      before.push({ id, parentId: node.parentId!, index: node.index ?? 0 });
      // A same-folder node taken from before the slot does not shift the slot forward.
      if (
        position !== undefined &&
        !(node.parentId === parentId && (node.index ?? 0) < (at ?? 0))
      )
        position++;
    }
  } catch (e) {
    for (const item of before.reverse()) await placeAt(item.id, item.parentId, item.index);
    throw e;
  }
  return async () => {
    for (const item of [...before].reverse()) await placeAt(item.id, item.parentId, item.index);
  };
}
export async function deleteNodes(ids: string[]) {
  const index = await loadIndex();
  const selected = topLevelSelection(index, ids);
  if (selected.some((id) => !isWritable(index, id)))
    throw Error('Browser roots and managed bookmarks cannot be deleted.');
  const snapshots: Node[] = [];
  for (const id of selected) {
    const [node] = await chrome.bookmarks.getSubTree(id);
    snapshots.push(node!);
  }
  const deleted: Node[] = [];
  const restore = async (nodes: Node[]) => {
    // Mark every URL up front, repeats included, so auto-sort skips each restored copy.
    const urls: string[] = [];
    const collect = (node: Node) => {
      if (node.url) urls.push(node.url);
      for (const child of node.children ?? []) collect(child);
    };
    nodes.forEach(collect);
    // Best effort: a failed mark must not stop the bookmarks from coming back.
    if (urls.length) await tryMarkSelfCreated(urls);
    const create = async (node: Node, parentId: string, index?: number) => {
      const created = await chrome.bookmarks.create({
        parentId,
        title: node.title,
        ...(node.url ? { url: node.url } : {}),
        ...(index !== undefined ? { index } : {}),
      });
      for (const child of node.children ?? []) await create(child, created.id);
    };
    for (const node of [...nodes].sort((a, b) => (a.index ?? 0) - (b.index ?? 0))) {
      const siblings = await chrome.bookmarks.getChildren(node.parentId!);
      await create(node, node.parentId!, Math.min(node.index ?? 0, siblings.length));
    }
  };
  try {
    for (const node of snapshots) {
      if (node.url) await chrome.bookmarks.remove(node.id);
      else await chrome.bookmarks.removeTree(node.id);
      deleted.push(node);
    }
  } catch (e) {
    await restore(deleted);
    throw e;
  }
  return () => restore(deleted);
}
export async function saveNode(input: {
  id?: string;
  parentId: string;
  title: string;
  url?: string;
}) {
  if (!input.title.trim()) throw Error('Enter a title.');
  const index = await loadIndex();
  if (!index.folderById.has(input.parentId) || index.folderById.get(input.parentId)!.locked)
    throw Error('Choose a writable folder.');
  if (input.id && !isWritable(index, input.id)) throw Error('This item cannot be edited.');
  const before = input.id ? (await chrome.bookmarks.get(input.id))[0]! : undefined;
  // An unchanged URL (bookmarklet, chrome://, data:) is kept as is and not re-validated.
  const keepUrl =
    !!before && input.url !== undefined && before.url !== undefined && input.url.trim() === before.url;
  const value = {
    title: input.title.trim(),
    ...(input.url !== undefined && !keepUrl ? { url: validBookmarkUrl(input.url) } : {}),
  };
  if (input.id && before) {
    const move = before.parentId !== input.parentId;
    if (move && descendants(index, input.id).has(input.parentId))
      throw Error('A folder cannot be moved inside itself.');
    await chrome.bookmarks.update(input.id, value);
    if (move) await chrome.bookmarks.move(input.id, { parentId: input.parentId });
    return async () => {
      await chrome.bookmarks.update(input.id!, {
        title: before.title,
        ...(before.url ? { url: before.url } : {}),
      });
      if (move)
        await chrome.bookmarks.move(input.id!, {
          parentId: before.parentId!,
          index: before.index ?? 0,
        });
    };
  }
  const created =
    input.url !== undefined
      ? await createBookmark({ parentId: input.parentId, title: value.title, url: value.url! })
      : await chrome.bookmarks.create({ parentId: input.parentId, title: value.title });
  return async () => {
    await chrome.bookmarks.remove(created.id);
  };
}
/** Rewrites a folder's order in Chrome: folders first, then A–Z. Returns an undo. */
export async function sortFolder(folderId: string) {
  const index = await loadIndex();
  const folder = index.folderById.get(folderId);
  if (!folder || folder.locked) throw Error('This folder cannot be sorted.');
  const before = await chrome.bookmarks.getChildren(folderId);
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const sorted = [...before].sort((a, b) =>
    !a.url !== !b.url
      ? a.url
        ? 1
        : -1
      : collator.compare(a.title || a.url || '', b.title || b.url || ''),
  );
  for (const [i, node] of sorted.entries())
    await chrome.bookmarks.move(node.id, { parentId: folderId, index: i });
  return async () => {
    for (const [i, node] of before.entries())
      await chrome.bookmarks.move(node.id, { parentId: folderId, index: i });
  };
}
