import { t, useLanguage, errorText } from '../lib/i18n';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Folder,
  Bookmark,
  Layers3,
  Sparkles,
  X,
  Settings2,
  Mic,
  Plus,
  Globe,
} from 'lucide-react';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import {
  rankSearch,
  searchItems,
  addressOf,
  siteMatches,
  highlight,
  type SearchItem,
  type SearchFilter,
} from '../core/search';
import type { State } from '../core/model';
import { readable } from '../lib/bookmarks/bookmarks';
import { useBookmarks } from '../lib/use-bookmarks';
import { featureRequest } from '../shared/features';
import { AISettings } from './AISettings';
import { m, Pill } from './motion';
import { cn } from '../lib/utils';
import { compareTasks, dayKey, dueState, habitGoal, type Task } from '../core/tasks';
import { taskRequest, useNow, useTaskStore, useTasksEnabled } from '../lib/use-tasks';
import { useVoiceSearch } from '../lib/use-voice-search';
import { dueClass, TaskCheck } from './tasks/TasksView';
import { useTicked } from './tasks/use-ticked';
import { HabitTick } from './tasks/TaskStrip';
import { TabFavicon } from './TreeRow';
import { fadeMask, useEdgeFade } from './edge-fade';
import { dueLabel } from './tasks/format';
/**
 * A search result, the offer to add what was typed as a new task or habit, or a page to go
 * straight to: the typed or pasted address, or a known site whose name was started.
 */
type Row = SearchItem & { add?: 'task' | 'habit'; go?: 'address' | 'site' };
const BASE_FILTERS: SearchFilter[] = ['all', 'tabs', 'saved', 'bookmarks', 'projects'];
const FILTER_NAMES: Record<SearchFilter, string> = {
  all: 'All',
  tabs: 'Tabs',
  saved: 'Saved tabs',
  bookmarks: 'Bookmarks',
  projects: 'Folders',
  tasks: 'Tasks',
  habits: 'Habits',
};
export function Mark({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlight(text, query).map((part, i) => (
        <span key={i} className={part.match ? 'search-mark' : ''}>
          {part.text}
        </span>
      ))}
    </>
  );
}
/** The part of an address around what was typed, so a match past the row's end still shows. */
function addressPart(url: string, typed: string) {
  const bare = url.replace(/^https?:\/\/(www\.)?/i, '');
  const plain = readable(bare);
  const text = plain.toLowerCase().includes(typed) ? plain : bare;
  const at = typed ? text.toLowerCase().indexOf(typed) : -1;
  return at > 24 ? '…' + text.slice(at - 12) : text;
}
/** Where a result sits. A lone workspace is named nowhere: it would repeat on every row. */
function whereText(n: SearchItem, query: string, lone?: string) {
  let parent = n.path.endsWith(n.title)
    ? n.path.slice(0, -n.title.length).replace(/ \/ $/, '')
    : n.path;
  const inLone = !!lone && (parent === lone || parent.startsWith(lone + ' / '));
  if (inLone) parent = parent.slice(lone.length + 3);
  const url = n.homeUrl || n.url;
  const typed = query.trim().toLowerCase();
  const byUrl =
    !!typed && url.toLowerCase().includes(typed) && !n.title.toLowerCase().includes(typed);
  // Matched by address: that comes first, or a long folder path would hide the reason.
  if (byUrl) return [addressPart(url, typed), parent].filter(Boolean).join(' · ');
  return [parent, !parent && !inLone && url && addressPart(url, '')].filter(Boolean).join(' · ');
}
const sameAddress = (a: string, b: string) => a.replace(/\/$/, '') === b.replace(/\/$/, '');
const key = (n: Row) => (n.go ? `go:${n.id}` : `${n.kind}:${n.id}`);
/** A key named in the hints under the list. */
const Key = ({ k }: { k: string }) => (
  <kbd className="rounded border bg-muted px-1 font-sans text-[10px] leading-4 text-foreground/80">
    {k}
  </kbd>
);
export async function activateResult(n: SearchItem) {
  return featureRequest({
    type:
      n.kind === 'bookmark'
        ? 'openBookmark'
        : n.kind === 'tab'
          ? 'open'
          : n.kind === 'task' || n.kind === 'habit'
            ? 'showTask'
            : 'reveal',
    id: n.id,
  });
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
  const [language] = useLanguage();
  const tasksOn = useTasksEnabled();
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
  // AI search shows up once a Gemini key is saved; until then one link leads to the setup.
  const [aiReady, setAIReady] = useState(false);
  useEffect(() => {
    const read = () =>
      void chrome.storage.local
        .get('nestedAI')
        .then((v) => setAIReady(!!(v.nestedAI as { apiKey?: string } | undefined)?.apiKey))
        .catch(() => setAIReady(false));
    read();
    const listener = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && 'nestedAI' in changes) read();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);
  const input = useRef<HTMLInputElement>(null);
  const [filtersRef, filtersFade] = useEdgeFade<HTMLDivElement>([tasksOn, language]);
  useEffect(() => {
    filtersRef.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [filter]);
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
  const tree = useMemo(() => (state ? searchItems(state) : []), [state]);
  const all = useMemo(
    () => [...tree.filter((n) => !n.url.startsWith(chrome.runtime.getURL('/'))), ...bm.items],
    [tree, bm.items],
  );
  // Tasks and habits join the search once the feature is on.
  const taskStore = useTaskStore();
  const now = useNow();
  const today = dayKey(now);
  const { ticked, toggleTask } = useTicked(setError);
  const [note, setNote] = useState('');
  const taskById = useMemo(
    () => new Map(taskStore.tasks.map((task) => [task.id, task])),
    [taskStore],
  );
  const entries = useMemo(() => {
    if (!tasksOn) return { tasks: [] as SearchItem[], habits: [] as SearchItem[] };
    const paths = new Map(tree.map((n) => [n.id, n.path]));
    const item = (task: Task): SearchItem => ({
      id: task.id,
      kind: task.kind,
      title: task.title,
      url: '',
      path: (task.nodeId && paths.get(task.nodeId)) || '',
      at: task.updatedAt,
      extra: task.notes ?? '',
    });
    return {
      // Open tasks, the nearest deadline first.
      tasks: taskStore.tasks
        .filter((task) => task.kind === 'task' && (!task.doneAt || ticked.has(task.id)))
        // Just ticked: stays in its place for the moment it can be taken back.
        .map((task) => ticked.get(task.id)?.task ?? task)
        .sort(compareTasks)
        .map(item),
      habits: taskStore.tasks.filter((task) => task.kind === 'habit' && !task.quit).map(item),
    };
  }, [tasksOn, tree, taskStore, ticked]);
  const filters = useMemo<SearchFilter[]>(
    () => (tasksOn ? [...BASE_FILTERS, 'tasks', 'habits'] : BASE_FILTERS),
    [tasksOn],
  );
  useEffect(() => {
    if (!filters.includes(filter)) setFilter('all');
  }, [filters, filter]);
  const local = useMemo(() => {
    const blank = !query.trim();
    // With nothing typed the Tasks and Habits lists keep their own order.
    if (blank && filter === 'tasks') return entries.tasks.slice(0, 80);
    if (blank && filter === 'habits') return entries.habits.slice(0, 80);
    return rankSearch(
      query,
      // Recent is for going back to a page; a folder is one typed letter away.
      blank && filter === 'all'
        ? all.filter((n) => n.kind !== 'folder' && n.kind !== 'workspace')
        : [...all, ...entries.tasks, ...entries.habits],
      filter,
      80,
    );
  }, [query, all, entries, filter]);
  const extra =
    ai?.query === query && ai.filter === filter
      ? ai.items.filter(
          (n) => (n.kind !== 'bookmark' || bm.enabled) && !local.some((x) => key(x) === key(n)),
        )
      : [];
  const typed = query.trim().slice(0, 500);
  // Like the address bar: a typed or pasted address opens on Enter, and the start of a
  // known site's name offers that site before folders and tabs.
  const address = useMemo(() => addressOf(query), [query]);
  const linkTitle = useMemo(() => {
    if (!address) return '';
    const parsed = new URL(address);
    return (
      (parsed.host + (parsed.pathname === '/' ? '' : parsed.pathname)).slice(0, 500) || address
    );
  }, [address]);
  const top = useMemo<Row[]>(() => {
    if (filter !== 'all' || !query.trim()) return [];
    const row = (go: 'address' | 'site', title: string, url: string): Row => ({
      id: url,
      kind: 'tab',
      title,
      url,
      path: '',
      go,
    });
    const sites = siteMatches(query, all).filter((site) => site.url !== address);
    const known = sites.map((site) => row('site', site.host, site.url));
    if (!address) return known;
    const own = row('address', address, address);
    // "github.co" is an address already, but the site being typed is github.com.
    const guess = !/[/:]/.test(query.trim()) && sites[0]?.prefix;
    return guess ? [known[0]!, own, ...known.slice(1)] : [own, ...known];
  }, [query, filter, all, address]);
  const adds: Row[] =
    tasksOn && typed
      ? (['task', 'habit'] as const)
          .filter((kind) => filter === 'all' || filter === (kind === 'task' ? 'tasks' : 'habits'))
          // A link becomes a task that carries it; a habit named after a link makes no sense.
          .filter((kind) => kind === 'task' || !address)
          .map((kind) => ({ id: 'new', kind, title: typed, url: '', path: '', add: kind }))
      : [];
  // A site already kept as an entry is that entry, once, at the top.
  const bare = (n: SearchItem) =>
    (n.homeUrl || n.url).replace(/^https?:\/\//, '').replace(/^www\./, '');
  const filed = top.map((row) => {
    const own =
      row.go === 'site' &&
      local.find(
        (n) =>
          n.kind === 'tab' &&
          !n.archived &&
          (sameAddress(bare(n), bare(row)) || n.title === row.title),
      );
    return own || row;
  });
  const rest = local.filter((n) => !filed.includes(n));
  const spaces = state?.nodes.filter((n) => n.type === 'workspace') ?? [];
  const lone = spaces.length === 1 ? spaces[0]!.title : undefined;
  const results: Row[] = [...filed, ...rest, ...extra, ...adds];
  const aiFrom = top.length + rest.length;
  const addsFrom = aiFrom + extra.length;
  const heading = (i: number) =>
    i === 0 && !typed && filter === 'all' && rest.length
      ? t('Recent')
      : i === 0 && top.length
        ? t('Go to')
        : i === top.length && top.length && rest.length
          ? t('Results')
          : i === aiFrom && extra.length
            ? t('Suggested by AI')
            : i === addsFrom && adds.length && i > 0
              ? t('Actions')
              : '';
  useEffect(() => {
    setIndex(0);
  }, [query, filter]);
  useEffect(() => {
    if (query) setNote('');
  }, [query]);
  const voice = useVoiceSearch(
    (heard) => {
      setError('');
      setQuery(heard);
      input.current?.focus();
    },
    (message) => setError(message),
  );
  const [resultsRef, resultsFade] = useEdgeFade<HTMLDivElement>([results.length, query], true);
  useEffect(() => {
    resultsRef.current
      ?.querySelector(`[data-result="${index}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [index]);
  // A held or double Enter must not open the same result twice.
  const choosing = useRef(false);
  /** Adds what is typed as a task or a habit; with nothing typed, shows that list to type into. */
  const add = async (kind: 'task' | 'habit') => {
    const list = kind === 'task' ? 'tasks' : 'habits';
    if (!typed) {
      setFilter(list);
      input.current?.focus();
      return;
    }
    if (choosing.current) return;
    choosing.current = true;
    setError('');
    try {
      await taskRequest({
        type: 'taskCreate',
        task:
          kind === 'task' && address
            ? { kind, title: linkTitle, links: [{ url: address, title: linkTitle }] }
            : { kind, title: typed },
      });
      setQuery('');
      setFilter(list);
      setNote(
        kind === 'task'
          ? t('Task added: {0}', [address ? linkTitle : typed])
          : t('Habit added: {0}', [typed]),
      );
      input.current?.focus();
    } catch (e) {
      setError(String(e));
    } finally {
      choosing.current = false;
    }
  };
  const choose = async (n: Row) => {
    if (n.add) return add(n.add);
    if (choosing.current) return;
    choosing.current = true;
    try {
      if (n.go) await featureRequest({ type: 'openUrl', url: n.url });
      else await activateResult(n);
      onOpened?.();
    } catch (e) {
      setError(String(e));
    } finally {
      choosing.current = false;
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
          // The first Escape stops listening; the next one closes the search.
          if (voice.phase !== 'idle') voice.cancel();
          else onClose?.();
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && tasksOn && typed) {
          e.preventDefault();
          if (!e.repeat) void add(filter === 'habits' ? 'habit' : 'task');
          return;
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
        if (
          (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
          !e.altKey &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.shiftKey
        ) {
          const target = e.target as HTMLElement;
          const field = input.current;
          // Preserve caret movement inside a query; at its edges arrows switch categories.
          const atEdge =
            target !== field ||
            (field &&
              field.selectionStart === field.selectionEnd &&
              (e.key === 'ArrowLeft'
                ? field.selectionStart === 0
                : field.selectionEnd === field.value.length));
          if (
            atEdge &&
            (target === field || target.closest('[data-search-filters], [role=option]'))
          ) {
            e.preventDefault();
            const next =
              filters[
                (filters.indexOf(filter) + (e.key === 'ArrowRight' ? 1 : -1) + filters.length) %
                  filters.length
              ]!;
            setFilter(next);
            if (target.closest('[data-search-filters]')) {
              e.currentTarget
                .querySelector<HTMLButtonElement>(`[data-search-filter="${next}"]`)
                ?.focus();
            }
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
          if (!e.repeat) void choose(results[index]);
        }
      }}
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border/60 p-2">
        <Search className="ml-1 size-4 shrink-0 text-primary" />
        <Input
          ref={input}
          role="combobox"
          aria-expanded="true"
          aria-controls="search-results"
          aria-activedescendant={results[index] ? `search-${key(results[index]!)}` : undefined}
          aria-label={t('Find a workspace, folder or tab')}
          placeholder={
            voice.phase === 'listening'
              ? t('Listening…')
              : voice.phase === 'thinking'
                ? t('Working it out…')
                : voice.phase === 'access'
                  ? t('Allow the microphone in the small window that opened.')
                  : filter === 'tasks'
                    ? t('Find a task or type a new one…')
                    : filter === 'habits'
                      ? t('Find a habit or type a new one…')
                      : t('Search, or paste a link…')
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-8 min-w-0 border-0 bg-transparent text-sm! shadow-none focus-visible:ring-0"
        />
        {aiReady && (
          <Button
            size="icon-xs"
            variant="ghost"
            data-voice-search={voice.phase}
            aria-pressed={voice.phase !== 'idle'}
            aria-label={voice.phase === 'listening' ? t('Stop and search') : t('Search by voice')}
            title={voice.phase === 'listening' ? t('Stop and search') : t('Search by voice')}
            disabled={voice.phase === 'thinking'}
            className={cn('relative shrink-0', voice.phase !== 'idle' && 'text-destructive-text')}
            onClick={voice.toggle}
          >
            {voice.phase === 'listening' && (
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-destructive/25 transition-transform duration-100"
                style={{ transform: `scale(${0.8 + Math.min(1, voice.level * 2.5) * 0.6})` }}
              />
            )}
            <Mic className={cn('relative size-4', voice.phase === 'thinking' && 'animate-pulse')} />
          </Button>
        )}
        {onClose && (
          <Button size="icon-xs" variant="ghost" aria-label={t('Close search')} onClick={onClose}>
            <X className="size-4" />
          </Button>
        )}
      </div>
      <div
        ref={filtersRef}
        data-search-filters
        style={fadeMask(filtersFade)}
        className="scrollbar-none flex shrink-0 scroll-px-8 items-center gap-0.5 overflow-x-auto px-2 py-1"
      >
        {filters.map((id) => (
          <Button
            key={id}
            data-search-filter={id}
            size="xs"
            variant="ghost"
            aria-pressed={filter === id}
            className="relative isolate h-6 shrink-0 rounded-md px-2 text-2xs text-muted-foreground hover:text-foreground aria-pressed:text-foreground"
            onClick={() => setFilter(id)}
          >
            {filter === id && <Pill id="search-filter" />}
            {t(FILTER_NAMES[id])}
          </Button>
        ))}
      </div>
      {/* Its own line, so the strip's fade does not wash it out. */}
      <div aria-hidden="true" className="shrink-0 border-b" />
      {note && !error && !bm.error && (
        <p role="status" data-search-note className="shrink-0 px-3 pt-2 text-2xs text-primary">
          {note}
        </p>
      )}
      {(error || bm.error) && (
        <p role="alert" className="shrink-0 break-words px-3 py-2 text-2xs text-destructive-text">
          {errorText(error || bm.error)}
        </p>
      )}
      <m.div
        layoutScroll
        ref={resultsRef}
        id="search-results"
        role="listbox"
        style={fadeMask(resultsFade, 'bottom')}
        className="min-h-0 flex-1 scroll-py-4 overflow-y-auto p-1.5"
      >
        {!results.length && filter === 'bookmarks' && !bm.enabled && (
          <div className="space-y-2 px-3 py-8 text-center text-xs">
            <p className="text-muted-foreground">{t('Bookmark access is off')}</p>
            <Button size="xs" className="h-7 px-3" onClick={() => void bm.toggle()}>
              {t('Enable bookmarks')}
            </Button>
          </div>
        )}
        {!results.length && !(filter === 'bookmarks' && !bm.enabled) && (
          <p className="px-3 py-8 text-center text-xs text-muted-foreground">
            {!state
              ? t('Loading…')
              : filter === 'tasks'
                ? t('No open tasks. Type a name and press Enter to add one.')
                : filter === 'habits'
                  ? t('No habits yet. Type a name and press Enter to add one.')
                  : aiReady
                    ? t('No matching items. Try another term or Ask AI.')
                    : t('No matching items. Try another term.')}
          </p>
        )}
        {results.map((n, i) => {
          const task =
            n.add || (n.kind !== 'task' && n.kind !== 'habit') ? undefined : taskById.get(n.id);
          const due = task?.kind === 'task' && task.due ? dueState(task, now) : undefined;
          const sub = n.add || n.go ? '' : whereText(n, query, lone);
          const head = heading(i);
          return (
            <Fragment key={key(n)}>
              {head && (
                <p
                  role="presentation"
                  aria-hidden="true"
                  data-search-heading
                  className={cn(
                    'w-full px-2 pb-1 text-2xs',
                    i ? 'pt-2.5' : 'pt-1',
                    i === aiFrom && extra.length ? 'text-primary' : 'text-muted-foreground',
                  )}
                >
                  {head}
                </p>
              )}
              {/* The highlight and hover live on the whole row, so they cover the checkbox too. */}
              <m.div
                role="presentation"
                className={`relative isolate flex items-center rounded-md ${index === i ? 'on-tint' : 'hover:bg-hover'}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, delay: Math.min(i, 8) * 0.015 }}
                onMouseMove={() => setIndex(i)}
              >
                {index === i && <Pill id="search-highlight" className="bg-accent" />}
                {task && (
                  <span className="shrink-0 pl-2">
                    {task.kind === 'task' ? (
                      <TaskCheck
                        task={ticked.has(task.id) ? { ...task, doneAt: now } : task}
                        leaving={ticked.get(task.id)}
                        onToggle={() => toggleTask(ticked.get(task.id)?.task ?? task)}
                      />
                    ) : (
                      <HabitTick habit={task} today={today} onError={setError} />
                    )}
                  </span>
                )}
                <button
                  role="option"
                  // The field keeps the focus and names the row through aria-activedescendant.
                  tabIndex={-1}
                  aria-selected={i === index}
                  aria-description={i >= aiFrom && i < addsFrom ? t('Suggested by AI') : undefined}
                  id={`search-${key(n)}`}
                  data-result={i}
                  data-add={n.add}
                  data-go={n.go}
                  className={`flex min-w-0 flex-1 items-center gap-2 rounded-md py-2 pr-2 text-left ${task ? 'pl-1.5' : 'pl-2'}`}
                  onFocus={() => setIndex(i)}
                  onClick={() => void choose(n)}
                >
                  {n.add ? (
                    <Plus className="size-3.5 shrink-0 text-primary" />
                  ) : n.go ? (
                    <Globe className="size-3.5 shrink-0 text-primary" />
                  ) : task ? null : n.kind === 'bookmark' ? (
                    <Bookmark className="size-3.5 shrink-0 text-primary" />
                  ) : n.kind === 'workspace' ? (
                    <Layers3 className="size-3.5 shrink-0 text-primary" />
                  ) : n.kind === 'folder' ? (
                    <Folder className="size-3.5 shrink-0 text-primary" />
                  ) : (
                    <TabFavicon
                      node={{ url: n.homeUrl || n.url }}
                      className={n.live ? undefined : 'opacity-60'}
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        'block truncate text-xs',
                        task && ticked.has(task.id) && 'text-muted-foreground line-through',
                      )}
                    >
                      {n.add === 'task' && address ? (
                        t('Add a task with this link')
                      ) : n.go === 'address' ? (
                        t('Open {0}', [n.title])
                      ) : n.add === 'task' ? (
                        t('Add task “{0}”', [n.title])
                      ) : n.add === 'habit' ? (
                        t('Add habit “{0}”', [n.title])
                      ) : (
                        <Mark text={n.title} query={query} />
                      )}
                    </span>
                    {(sub || n.archived) && (
                      <span className="block truncate text-2xs text-muted-foreground">
                        {n.archived && (sub ? t('Archived · ') : t('Archive'))}
                        <Mark text={sub} query={query} />
                      </span>
                    )}
                  </span>
                  {due && task && (
                    <span
                      data-due={due}
                      className={cn(
                        'shrink-0 rounded px-1 py-px text-[10px] font-medium tabular-nums',
                        dueClass(due),
                      )}
                    >
                      {dueLabel(task, now)}
                    </span>
                  )}
                  {task?.kind === 'habit' && habitGoal(task) > 1 && (
                    <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                      {Math.max(0, task.log?.[today] ?? 0)}/{habitGoal(task)}
                    </span>
                  )}
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {n.add
                      ? n.add === (filter === 'habits' ? 'habit' : 'task')
                        ? 'Ctrl+Enter'
                        : ''
                      : n.go
                        ? n.go === 'site'
                          ? t('Site')
                          : t('Link')
                        : n.kind === 'task'
                          ? t('Task')
                          : n.kind === 'habit'
                            ? t('Habit')
                            : n.kind === 'bookmark'
                              ? t('Bookmark')
                              : n.kind === 'tab'
                                ? n.live
                                  ? // Recent is mostly open tabs; the word on every row says nothing there.
                                    query.trim() && t('Live')
                                  : n.homeUrl
                                    ? t('Saved')
                                    : t('Tab')
                                : n.kind === 'folder'
                                  ? t('Folder')
                                  : t('Workspace')}
                  </span>
                </button>
              </m.div>
            </Fragment>
          );
        })}
      </m.div>
      <div
        data-search-footer
        className="flex min-h-9 shrink-0 items-center gap-2 border-t px-3 py-1 text-[10px] whitespace-nowrap text-muted-foreground"
      >
        <span className={(tasksOn || !typed) && !currentAI ? 'sr-only' : undefined}>
          {currentAI
            ? t('AI: {0}/{1} items', [currentAI.considered, currentAI.total])
            : t('{0}{1} results', [results.length, local.length === 80 ? '+' : ''])}
        </span>
        {/* The shortcut adds what is typed, so it is named once there is something to add. */}
        {tasksOn && typed && !currentAI && (
          <span className="flex min-w-0 items-center gap-1">
            {filter === 'habits' ? t('Add habit') : t('Add task')} <Key k="Ctrl" />
            <Key k="↵" />
          </span>
        )}
        {!aiReady && (
          <Button
            size="xs"
            variant="ghost"
            className="ml-auto h-6 px-1 text-2xs text-muted-foreground"
            title={t('Set up AI in Settings → AI to search by meaning.')}
            onClick={() => setSettingsOpen(true)}
          >
            <Sparkles className="size-3" />
            {t('Set up AI')}
          </Button>
        )}
        {aiReady && (
          <Button
            size="xs"
            variant="ghost"
            className="ml-auto h-6 px-1 text-2xs"
            disabled={busy || query.trim().length < 2 || filter === 'tasks' || filter === 'habits'}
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
        )}
        {aiReady && (
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t('AI search settings')}
            onClick={() => setSettingsOpen(true)}
          >
            <Settings2 className="size-3.5" />
          </Button>
        )}
      </div>
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="compact-dialog flex max-h-[85vh] flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle>{t('AI search settings')}</DialogTitle>
            <DialogDescription>{t('Optional semantic search with Gemini.')}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 min-w-0 overflow-x-hidden overflow-y-auto">
            <AISettings />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
