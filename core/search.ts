import { treeIndex } from './tree-index';
import type { State } from './model';
export type SearchKind = 'tab' | 'folder' | 'workspace' | 'bookmark' | 'task' | 'habit';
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
export type SearchFilter = 'all' | 'tabs' | 'saved' | 'bookmarks' | 'projects' | 'tasks' | 'habits';
const norm = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase();
// Physical Ukrainian keyboard keys, not phonetic transliteration. Convert before
// accent folding so й and ї keep their distinct key positions.
const ukrainianKeys = 'йцукенгшщзхїфівапролджєячсмитьбюґ';
const englishKeys = "qwertyuiop[]asdfghjkl;'zxcvbnm,.\\";
function queryVariants(query: string): string[] {
  const lower = query.toLocaleLowerCase();
  const corrected = Array.from(lower, (char) => {
    const index = ukrainianKeys.indexOf(char);
    return index < 0 ? char : englishKeys[index]!;
  }).join('');
  return [...new Set([lower, corrected])];
}
const kindPriority: Record<SearchKind, number> = {
  folder: 0,
  workspace: 0,
  tab: 1,
  task: 1,
  habit: 1,
  bookmark: 2,
};
const prepared = new WeakMap<
  SearchItem,
  { source: string[]; title: string; words: string[]; url: string; path: string; extra: string }
>();
function prepare(item: SearchItem) {
  const source = [item.title, item.url, item.homeUrl ?? '', item.path, item.extra ?? ''];
  const cached = prepared.get(item);
  if (cached && source.every((v, i) => v === cached.source[i])) return cached;
  const title = norm(item.title);
  const value = {
    source,
    title,
    words: title.split(/[^\p{L}\p{N}]+/u),
    url: norm(`${item.url} ${item.homeUrl ?? ''}`),
    path: norm(item.path),
    extra: norm(item.extra ?? ''),
  };
  prepared.set(item, value);
  return value;
}
export function searchItems(s: State): SearchItem[] {
  const index = treeIndex(s, true);
  return s.nodes.map((n) => ({
    id: n.id,
    kind: n.type,
    title: n.title,
    url: n.url ?? '',
    homeUrl: n.home?.url,
    path: index.paths.get(n.id) ?? n.title,
    live: index.bindings.has(n.id),
    favorite: n.favorite,
    archived: index.archived.has(n.id),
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
  const variants = queryVariants(query).map((q) => norm(q).trim().split(/\s+/).filter(Boolean));
  const hasQuery = Boolean(query.trim());
  const ranked: { item: SearchItem; score: number }[] = [];
  for (const item of items) {
    if (
      (filter === 'tabs' && item.kind !== 'tab') ||
      (filter === 'saved' && (item.kind !== 'tab' || !item.homeUrl)) ||
      (filter === 'bookmarks' && item.kind !== 'bookmark') ||
      (filter === 'projects' && !['folder', 'workspace'].includes(item.kind)) ||
      (filter === 'tasks' && item.kind !== 'task') ||
      (filter === 'habits' && item.kind !== 'habit')
    )
      continue;
    const { title, words: titleWords, url, path, extra } = prepare(item);
    let bestScore = -1;
    for (const words of variants) {
      let score = item.favorite ? 4 : 0,
        matched = true;
      for (const word of words) {
        if (title.startsWith(word)) score += 24;
        else if (titleWords.some((t) => t.startsWith(word))) score += 18;
        else if (title.includes(word)) score += 12;
        else if (url.includes(word)) score += 7;
        else if (path.includes(word)) score += 4;
        else if (extra.includes(word)) score += 2;
        else if (titleWords.some((t) => oneTypo(word, t))) score += 1;
        else {
          matched = false;
          break;
        }
      }
      if (matched) bestScore = Math.max(bestScore, score);
    }
    if (bestScore >= 0) ranked.push({ item, score: bestScore });
  }
  return ranked
    .sort(
      (a, b) =>
        (hasQuery ? kindPriority[a.item.kind] - kindPriority[b.item.kind] : 0) ||
        b.score - a.score ||
        (b.item.at ?? 0) - (a.item.at ?? 0) ||
        a.item.id.localeCompare(b.item.id),
    )
    .slice(0, limit)
    .map((x) => x.item);
}
/** Mark the parts of `text` matching the query under the same folding ranking uses. */
export function highlight(text: string, query: string): { text: string; match: boolean }[] {
  const terms = [
    ...new Set(
      queryVariants(query).flatMap((q) => q.trim().split(/\s+/).filter(Boolean).map(norm)),
    ),
  ].filter(Boolean);
  if (!terms.length || !text) return [{ text, match: false }];
  // Fold character by character so every folded code unit maps back to the original
  // offset that produced it (decomposition changes lengths).
  let folded = '';
  const starts: number[] = [];
  let offset = 0;
  for (const char of text) {
    const part = norm(char);
    for (let i = 0; i < part.length; i++) starts.push(offset);
    folded += part;
    offset += char.length;
  }
  const hit = new Array<boolean>(folded.length).fill(false);
  for (const term of terms)
    for (let at = folded.indexOf(term); at >= 0; at = folded.indexOf(term, at + 1))
      hit.fill(true, at, at + term.length);
  const result: { text: string; match: boolean }[] = [];
  let runStart = 0;
  for (let i = 1; i <= folded.length; i++)
    if (i === folded.length || hit[i] !== hit[runStart]) {
      // Characters that fold to nothing (combining marks) stay with the preceding run.
      const from = runStart === 0 ? 0 : starts[runStart]!,
        to = i === folded.length ? text.length : starts[i]!;
      if (to > from) result.push({ text: text.slice(from, to), match: hit[runStart]! });
      runStart = i;
    }
  return result.length ? result : [{ text, match: false }];
}
