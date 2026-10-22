import { t, useLanguage, errorText } from '../lib/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Folder, Bookmark, FileText, Layers3, Sparkles, X, Settings2 } from 'lucide-react';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import {
  rankSearch,
  searchItems,
  highlight,
  type SearchItem,
  type SearchFilter,
} from '../core/search';
import type { State } from '../core/model';
import { useBookmarks } from '../lib/use-bookmarks';
import { featureRequest } from '../shared/features';
import { AISettings } from './AISettings';
export function Mark({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlight(text, query).map((part, i) => (
        <span key={i} className={part.match ? 'font-semibold text-primary' : ''}>
          {part.text}
        </span>
      ))}
    </>
  );
}
const key = (n: SearchItem) => `${n.kind}:${n.id}`;
export async function activateResult(n: SearchItem) {
  return featureRequest({
    type: n.kind === 'bookmark' ? 'openBookmark' : n.kind === 'tab' ? 'open' : 'reveal',
    id: n.id,
  });
}
export function BookmarkMatches({ query }: { query: string }) {
  const bm = useBookmarks();
  const [error, setError] = useState('');
  if (!query.trim()) return null;
  const hits = rankSearch(query, bm.items, 'bookmarks', 6);
  return (
    <section aria-label={t('Matching bookmarks')} className="space-y-1 border-t pt-1">
      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
        <span>
          {t('Bookmarks')}
          {bm.enabled ? ` · ${hits.length}${hits.length === 6 ? '+' : ''}` : ''}
        </span>
        {!bm.enabled && (
          <Button
            size="xs"
            variant="ghost"
            className="h-5 px-1 text-[10px]"
            onClick={() => void bm.toggle()}
          >
            {t('Include bookmarks')}
          </Button>
        )}
      </div>
      {hits.map((n) => (
        <button
          key={n.id}
          className="flex h-6 w-full items-center gap-1.5 rounded px-1 text-left text-[11px] hover:bg-muted"
          onClick={() => void activateResult(n).catch((e) => setError(String(e)))}
        >
          <Bookmark className="size-3 shrink-0 text-primary/70" />
          <span className="truncate">
            <Mark text={n.title} query={query} />
          </span>
        </button>
      ))}
      {bm.enabled && !hits.length && (
        <p className="text-[10px] text-muted-foreground">{t('No matching bookmarks.')}</p>
      )}
      {(error || bm.error) && (
        <p role="alert" className="text-[10px] text-destructive">
          {errorText(error || bm.error)}
        </p>
      )}
    </section>
  );
}
export function UnifiedSearch({
  initialQuery = '',
  onOpened,
  onClose,
}: {
  initialQuery?: string;
  onOpened?: () => void;
  onClose?: () => void;
}) {
  useLanguage();
  const [state, setState] = useState<State>();
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [index, setIndex] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ai, setAI] = useState<{
    query: string;
    filter: SearchFilter;
    items: SearchItem[];
    considered: number;
    total: number;
  }>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const bm = useBookmarks();
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = () =>
      void featureRequest<State>({ type: 'read' })
        .then((s) => {
          if (active)
            setState((old) =>
              old?.revision !== undefined &&
              old.session === s.session &&
              old.revision >= (s.revision ?? 0)
                ? old
                : s,
            );
        })
        .catch((e) => {
          if (active) setError(String(e));
        });
    load();
    const listener = (m: { type?: string }) => {
      if (m.type === 'stateChanged') {
        clearTimeout(timer);
        timer = setTimeout(load, 100);
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    const focus = () => input.current?.focus();
    focus();
    window.addEventListener('focus', focus);
    return () => {
      active = false;
      clearTimeout(timer);
      chrome.runtime.onMessage.removeListener(listener);
      window.removeEventListener('focus', focus);
    };
  }, []);
  const all = useMemo(
    () => [
      ...(state
        ? searchItems(state).filter((n) => !n.url.startsWith(chrome.runtime.getURL('/')))
        : []),
      ...bm.items,
    ],
    [state, bm.items],
  );
  const local = useMemo(() => rankSearch(query, all, filter, 80), [query, all, filter]);
  const extra =
    ai?.query === query && ai.filter === filter
      ? ai.items.filter(
          (n) => (n.kind !== 'bookmark' || bm.enabled) && !local.some((x) => key(x) === key(n)),
        )
      : [];
  const results = [...local, ...extra];
  useEffect(() => {
    setIndex(0);
  }, [query, filter]);
  useEffect(() => {
    resultsRef.current
      ?.querySelector(`[data-result="${index}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [index]);
  const choose = async (n: SearchItem) => {
    try {
      await activateResult(n);
      onOpened?.();
    } catch (e) {
      setError(String(e));
    }
  };
  useEffect(() => setIndex((i) => Math.max(0, Math.min(i, results.length - 1))), [results.length]);
  const currentAI = ai?.query === query && ai.filter === filter ? ai : undefined;
  return (
    <div
      className="flex h-full min-h-0 flex-col"
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || settingsOpen) return;
        if (e.key === 'Escape' && !settingsOpen) {
          e.preventDefault();
          onClose?.();
        }
        if (e.key === 'Tab') {
          const focusable = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled),input:not(:disabled),[tabindex="0"]',
            ),
          );
          const first = focusable[0],
            last = focusable.at(-1);
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last?.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
          }
        }
        if (e.target !== input.current && !(e.target as Element).closest('[role=option]')) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setIndex((i) => Math.min(i + 1, Math.max(0, results.length - 1)));
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setIndex((i) => Math.max(0, i - 1));
        }
        if (e.key === 'Enter' && results[index]) {
          e.preventDefault();
          void choose(results[index]);
        }
      }}
    >
      <div className="flex shrink-0 items-center gap-2 border-b p-2">
        <Search className="ml-1 size-4 shrink-0 text-primary" />
        <Input
          ref={input}
          role="combobox"
          aria-expanded="true"
          aria-controls="search-results"
          aria-activedescendant={results[index] ? `search-${key(results[index]!)}` : undefined}
          aria-label={t('Find project, folder or tab')}
          placeholder={t('Tabs, projects and bookmarks…')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-8 min-w-0 border-0 bg-transparent text-sm! shadow-none focus-visible:ring-0"
        />
        {onClose && (
          <Button size="icon-xs" variant="ghost" aria-label={t('Close search')} onClick={onClose}>
            <X className="size-4" />
          </Button>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-0.5 border-b px-2 py-1">
        {(
          [
            ['all', 'All'],
            ['tabs', 'Tabs'],
            ['saved', 'Saved'],
            ['bookmarks', 'Bookmarks'],
            ['projects', 'Projects'],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            size="xs"
            variant={filter === id ? 'secondary' : 'ghost'}
            aria-pressed={filter === id}
            className="h-6 px-1.5 text-[10px]"
            onClick={() => setFilter(id)}
          >
            {t(label)}
          </Button>
        ))}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b px-2 py-1">
        <Button
          size="xs"
          variant="ghost"
          className="h-6 px-1 text-[10px]"
          onClick={() => void bm.toggle()}
        >
          <Bookmark className="size-3" />
          {bm.enabled ? t('Bookmarks on') : t('Include bookmarks')}
        </Button>
        <Button
          size="xs"
          variant="ghost"
          className="ml-auto h-6 px-1 text-[10px]"
          disabled={busy || query.trim().length < 2}
          onClick={async () => {
            setBusy(true);
            setError('');
            const q = query,
              f = filter;
            try {
              const data = await featureRequest<{
                items: SearchItem[];
                considered: number;
                total: number;
              }>({ type: 'aiSearch', query: q, filter: f });
              setAI({ ...data, query: q, filter: f });
            } catch (e) {
              setError(String(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Sparkles className="size-3" />
          {busy ? t('Searching…') : t('Ask AI')}
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={t('AI search settings')}
          onClick={() => setSettingsOpen(true)}
        >
          <Settings2 className="size-3" />
        </Button>
      </div>
      {(error || bm.error) && (
        <p role="alert" className="shrink-0 break-words px-3 py-2 text-[11px] text-destructive">
          {errorText(error || bm.error)}
        </p>
      )}
      <div
        ref={resultsRef}
        id="search-results"
        role="listbox"
        className="min-h-0 flex-1 overflow-y-auto p-1.5"
      >
        {!results.length && (
          <p className="px-3 py-8 text-center text-xs text-muted-foreground">
            {state ? t('No matching items. Try another term or Ask AI.') : t('Loading…')}
          </p>
        )}
        {results.map((n, i) => (
          <div key={key(n)}>
            {i === local.length && extra.length > 0 && (
              <p className="px-2 py-2 text-[10px] text-primary">{t('Suggested by AI')}</p>
            )}
            <button
              role="option"
              aria-selected={i === index}
              id={`search-${key(n)}`}
              data-result={i}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left ${index === i ? 'bg-accent' : 'hover:bg-muted/50'}`}
              onMouseMove={() => setIndex(i)}
              onClick={() => void choose(n)}
            >
              {n.kind === 'bookmark' ? (
                <Bookmark className="size-3.5 shrink-0 text-primary" />
              ) : n.kind === 'workspace' ? (
                <Layers3 className="size-3.5 shrink-0 text-primary" />
              ) : n.kind === 'folder' ? (
                <Folder className="size-3.5 shrink-0 text-primary" />
              ) : (
                <FileText className="size-3.5 shrink-0 text-muted-foreground" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs">
                  <Mark text={n.title} query={query} />
                </span>
                <span className="block truncate text-[10px] text-muted-foreground">
                  <Mark
                    text={n.path + (n.homeUrl || n.url ? ` · ${n.homeUrl || n.url}` : '')}
                    query={query}
                  />
                </span>
              </span>
              <span className="shrink-0 text-[9px] text-muted-foreground">
                {n.archived && t('Archived · ')}
                {n.kind === 'bookmark'
                  ? t('Bookmark')
                  : n.kind === 'tab'
                    ? n.live
                      ? t('Live')
                      : n.homeUrl
                        ? t('Saved')
                        : t('Tab')
                    : n.kind === 'folder'
                      ? t('Folder')
                      : t('Project')}
              </span>
            </button>
          </div>
        ))}
      </div>
      <footer className="flex shrink-0 flex-wrap justify-between gap-1 border-t px-3 py-2 text-[9px] text-muted-foreground">
        <span>{t('↑ ↓ navigate · Enter open · Esc close')}</span>
        <span>
          {currentAI
            ? t('AI: {0}/{1} items', [currentAI.considered, currentAI.total])
            : t('{0}{1} results', [results.length, local.length === 80 ? '+' : ''])}
        </span>
      </footer>
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="compact-dialog max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('AI search settings')}</DialogTitle>
            <DialogDescription>{t('Optional semantic search with Gemini.')}</DialogDescription>
          </DialogHeader>
          <AISettings />
        </DialogContent>
      </Dialog>
    </div>
  );
}
