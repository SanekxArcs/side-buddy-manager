import { isArchived } from './folder-archive';
import { displayPath, type State } from './model';
export type SearchKind = 'tab' | 'folder' | 'workspace' | 'bookmark';
export interface SearchItem {
  id: string;
  kind: SearchKind;
  title: string;
  url: string;
  homeUrl?: string;
  path: string;
  live?: boolean;
  favorite?: boolean;
  archived?: boolean;
  at?: number;
  extra?: string;
}
export type SearchFilter = 'all' | 'tabs' | 'saved' | 'bookmarks' | 'projects';
const norm = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase();
export function searchItems(s: State): SearchItem[] {
  return s.nodes.map((n) => ({
    id: n.id,
    kind: n.type,
    title: n.title,
    url: n.url ?? '',
    homeUrl: n.home?.url,
    path: displayPath(s, n.id),
    live: s.bindings.some((b) => b.nodeId === n.id),
    favorite: n.favorite,
    archived: isArchived(s, n.id),
    at: n.lastAccessed ?? n.updatedAt,
    extra: `${n.status ?? ''} ${n.notes ?? ''} ${n.pageTitle ?? ''}`,
  }));
}
export function bookmarkItems(roots: chrome.bookmarks.BookmarkTreeNode[]): SearchItem[] {
  const out: SearchItem[] = [];
  const todo = roots.map((n) => ({ n, path: '' }));
  while (todo.length) {
    const { n, path } = todo.pop()!;
    if (n.url)
      out.push({
        id: n.id,
        kind: 'bookmark',
        title: n.title || n.url,
        url: n.url,
        path,
        at: n.dateAdded,
      });
    else
      for (const child of n.children ?? [])
        todo.push({ n: child, path: [path, n.title].filter(Boolean).join(' / ') });
  }
  return out;
}
function oneTypo(a: string, b: string): boolean {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0,
    j = 0,
    edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length >= b.length) i++;
    if (b.length >= a.length) j++;
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
export function rankSearch(
  query: string,
  items: SearchItem[],
  filter: SearchFilter = 'all',
  limit = 80,
): SearchItem[] {
  const words = norm(query).trim().split(/\s+/).filter(Boolean);
  const ranked: { item: SearchItem; score: number }[] = [];
  for (const item of items) {
    if (
      (filter === 'tabs' && item.kind !== 'tab') ||
      (filter === 'saved' && (item.kind !== 'tab' || !item.homeUrl)) ||
      (filter === 'bookmarks' && item.kind !== 'bookmark') ||
      (filter === 'projects' && !['folder', 'workspace'].includes(item.kind))
    )
      continue;
    const title = norm(item.title),
      url = norm(`${item.url} ${item.homeUrl ?? ''}`),
      path = norm(item.path),
      extra = norm(item.extra ?? '');
    let score = item.favorite ? 4 : 0,
      matched = true;
    for (const word of words) {
      if (title.startsWith(word)) score += 24;
      else if (title.split(/[^\p{L}\p{N}]+/u).some((t) => t.startsWith(word))) score += 18;
      else if (title.includes(word)) score += 12;
      else if (url.includes(word)) score += 7;
      else if (path.includes(word)) score += 4;
      else if (extra.includes(word)) score += 2;
      else if (title.split(/[^\p{L}\p{N}]+/u).some((t) => oneTypo(word, t))) score += 1;
      else {
        matched = false;
        break;
      }
    }
    if (matched) ranked.push({ item, score });
  }
  return ranked
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.item.at ?? 0) - (a.item.at ?? 0) ||
        a.item.id.localeCompare(b.item.id),
    )
    .slice(0, limit)
    .map((x) => x.item);
}
export function highlight(text: string, query: string): { text: string; match: boolean }[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [{ text, match: false }];
  const re = new RegExp(
    `(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi',
  );
  return text
    .split(re)
    .filter(Boolean)
    .map((part) => ({ text: part, match: terms.includes(part.toLowerCase()) }));
}
