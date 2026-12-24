import { readLanguage, t } from '../../lib/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  House,
  Info,
  RotateCw,
  ShieldCheck,
  Square,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { exactTime, relativeTime } from '../../lib/bookmarks/time';
import { closeReviewTabs, openForReview, useReviewTabs } from '../../lib/bookmarks/review-tabs';
import { cn } from '../../lib/utils';
import { removeWithUndo } from '../../components/bookmarks/actions';
import { Explainer, Page } from '../../components/bookmarks/page';
import { toast } from '../../components/bookmarks/toaster';
import { Button } from '../../components/bookmarks/ui/button';
import { ConfirmDialog } from '../../components/bookmarks/ui/dialog';
import { Badge, Callout, EmptyState, Favicon, Segmented } from '../../components/bookmarks/ui/misc';
import { Checkbox } from '../../components/bookmarks/ui/field';
import {
  displayUrl,
  PATH_SEPARATOR,
  type Bookmark,
  type BookmarkIndex,
} from '../../lib/bookmarks/bookmarks';
import {
  HOST_PERMISSION,
  domainUrl,
  isCheckable,
  recheckOne,
  redirectsHome,
  requestFullAccess,
  runCheck,
  setKept,
  stopCheck,
  useSiteChecker,
  verdictHint,
  verdictOf,
  type CheckResult,
  type SiteReport,
  type Verdict,
} from '../../lib/bookmarks/site-check';

const FILTER_KEYS = ['problems', 'moved', 'down', 'ok', 'unchecked'] as const;

type Filter = (typeof FILTER_KEYS)[number];

/** Filter texts, computed at render time so a language switch applies. */
function filterText(f: Filter): { label: string; description: string; empty: string } {
  switch (f) {
    case 'problems':
      return {
        label: t('Problems'),
        description: t(
          'Every link that failed. Check them yourself, or trust the result and delete.',
        ),
        empty: t('Every checked link still works.'),
      };
    case 'moved':
      return {
        label: t('Page changed'),
        description: t(
          'The site responds, but this exact page doesn’t, or it redirects to the home page.',
        ),
        empty: t('No moved or removed pages.'),
      };
    case 'down':
      return {
        label: t('Site down'),
        description: t('Neither the page nor its domain responds.'),
        empty: t('Every site responds.'),
      };
    case 'ok':
      return {
        label: t('Alive'),
        description: t('The page loads, or you marked it as fine.'),
        empty: t('Nothing here yet.'),
      };
    case 'unchecked':
      return {
        label: t('Not checked'),
        description: t(
          'New since the last check, or not a web link (file:, javascript: and so on).',
        ),
        empty: t('Every bookmark has been checked.'),
      };
  }
}

const PAGE_SIZE = 100;

interface Row {
  bookmark: Bookmark;
  report?: SiteReport;
  verdict: Verdict;
  kept: boolean;
}

function matches(filter: Filter, verdict: Verdict) {
  return filter === 'problems' ? verdict === 'moved' || verdict === 'down' : filter === verdict;
}

function useFullAccess() {
  const [granted, setGranted] = useState(false);
  useEffect(() => {
    const refresh = () => browser.permissions.contains(HOST_PERMISSION).then(setGranted);
    refresh();
    browser.permissions.onAdded.addListener(refresh);
    browser.permissions.onRemoved.addListener(refresh);
    return () => {
      browser.permissions.onAdded.removeListener(refresh);
      browser.permissions.onRemoved.removeListener(refresh);
    };
  }, []);
  return granted;
}

export function SiteCheckPage({ index }: { index: BookmarkIndex }) {
  const checker = useSiteChecker();
  const fullAccess = useFullAccess();
  const [filter, setFilter] = useState<Filter>('problems');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // The list bar swaps its buttons when a selection starts or ends; focus follows to the new one.
  const barFocus = useRef<'delete' | 'select' | 'clear' | null>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const selectButton = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const rows = useMemo<Row[]>(
    () =>
      index.bookmarks.map((b) => {
        const report = checker.results.get(b.url);
        const kept = checker.kept.has(b.url);
        return { bookmark: b, report, kept, verdict: verdictOf(b.url, report, kept) };
      }),
    // `checker` changes on every progress update while results are filled in place.
    [index, checker],
  );

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { problems: 0, moved: 0, down: 0, ok: 0, unchecked: 0 };
    for (const r of rows) {
      c[r.verdict as Filter]++;
      if (r.verdict === 'moved' || r.verdict === 'down') c.problems++;
    }
    return c;
  }, [rows]);

  const visible = useMemo(
    () =>
      rows
        .filter((r) => matches(filter, r.verdict))
        .sort((a, b) => displayUrl(a.bookmark.url).localeCompare(displayUrl(b.bookmark.url))),
    [rows, filter],
  );

  useEffect(() => setLimit(PAGE_SIZE), [filter]);
  // Selection never silently applies to a different list than the one on screen.
  useEffect(() => setSelected(new Set()), [filter]);

  const selectedRows = visible.filter((r) => selected.has(r.bookmark.id));
  const deleting = selectedRows;

  const checkable = index.bookmarks.filter((b) => isCheckable(b.url));
  const hasResults = checker.results.size > 0;

  const start = async (scope: 'all' | 'problems' | 'unchecked') => {
    if (!navigator.onLine) {
      toast.error(t('You’re offline'), {
        description: t('Connect to the internet and try again.'),
      });
      return;
    }
    // Ask first, while we still have the click's user gesture.
    const full = await requestFullAccess();
    if (!full) {
      toast(t('Running a basic check'), {
        description: t(
          'Without access to sites, 404 pages and server errors look alive. Only links that don’t respond are found.',
        ),
        duration: 8000,
      });
    }
    const targets =
      scope === 'all'
        ? checkable
        : rows
            .filter((r) =>
              scope === 'problems'
                ? r.verdict === 'moved' || r.verdict === 'down'
                : r.verdict === 'unchecked',
            )
            .map((r) => r.bookmark);
    const result = await runCheck(targets, full, { replace: scope === 'all' });
    if (result?.stopped) toast(t('Check stopped'), { description: t('Results so far are kept.') });
    else if (result) toast.success(t('Check finished'));
  };

  const deleteChosen = () => {
    const ids = deleting.map((r) => r.bookmark.id);
    void closeReviewTabs(ids);
    setSelected(new Set());
    // The Delete button that opened the dialog is gone. Focus lands once the list has reloaded (below).
    afterDelete.current = ids;
    return removeWithUndo(ids).catch((e: unknown) => {
      afterDelete.current = null;
      throw e;
    });
  };
  // After a bulk delete: Select all if rows are left, otherwise the active filter chip, which is always shown.
  const afterDelete = useRef<string[] | null>(null);
  useEffect(() => {
    if (!afterDelete.current || confirmDelete) return;
    const gone = afterDelete.current;
    if (visible.some((r) => gone.includes(r.bookmark.id))) return;

    afterDelete.current = null;
    (
      selectButton.current ??
      document.querySelector<HTMLElement>('[data-site-filter] [aria-checked="true"]')
    )?.focus();
  });

  return (
    <div className="overflow-y-auto h-full">
      <Page
        title={t('Site check')}
        // The first screen explains itself in the card.
        description={
          hasResults || checker.running
            ? t(
                'Opens every bookmark quietly in the background and tells you which links are dead, so you can clean them up.',
              )
            : undefined
        }
      >
        {!checker.loaded ? null : !hasResults && !checker.running ? (
          <div className="rounded-xl border border-border">
            <EmptyState className="py-12" icon={<Activity />} title={t('Check your links')}>
              <p>
                {t(
                  'Each bookmark is opened twice in the background: the exact saved link and its bare domain. That tells a page that moved apart from a site that’s gone.',
                )}
              </p>
              <Button
                variant="primary"
                className="mt-3"
                onClick={() => start('all')}
                disabled={!checkable.length}
              >
                {t('Check {0} links', [checkable.length])}
              </Button>
            </EmptyState>
          </div>
        ) : (
          <>
            <Toolbar
              checker={checker}
              counts={counts}
              onStart={start}
              uncheckedCheckable={rows.some(
                (r) => r.verdict === 'unchecked' && isCheckable(r.bookmark.url),
              )}
            />

            {checker.basic && !checker.running ? (
              <div className="mb-4">
                <Callout
                  tone="warning"
                  icon={<Info />}
                  actionBelow
                  action={
                    fullAccess ? null : (
                      <Button size="sm" onClick={() => start('all')}>
                        {t('Allow and recheck')}
                      </Button>
                    )
                  }
                >
                  {t(
                    'The last check was basic: it ran without access to sites, so it only found links that don’t respond at all. Pages that return 404 or a server error show as alive.',
                  )}
                </Callout>
              </div>
            ) : null}

            {/* Filter and selection share one row: choose a list, then act on it. */}
            <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-2">
              {/* Problems already holds changed pages and dead sites (each row's badges tell them apart),
                so the filter offers only lists that don't overlap. Empty ones are left out. */}
              <Segmented
                wrap
                label={t('Show')}
                data-site-filter
                value={filter}
                onChange={setFilter}
                options={FILTER_KEYS.filter(
                  (f) =>
                    f === filter ||
                    f === 'problems' ||
                    (f !== 'moved' && f !== 'down' && counts[f] > 0),
                ).map((f) => ({
                  value: f,
                  label: `${filterText(f).label} · ${counts[f]}`,
                }))}
              />
              <div className="ml-auto flex min-h-7 items-center gap-1">
                {selectedRows.length ? (
                  <>
                    <span className="mr-1 text-xs text-muted-foreground tabular-nums">
                      {t('{0} selected', [selectedRows.length])}
                    </span>
                    <Button
                      ref={(el) => {
                        deleteButton.current = el;
                        if (el && barFocus.current === 'delete') {
                          barFocus.current = null;
                          el.focus();
                        }
                      }}
                      size="sm"
                      variant="ghost"
                      className="text-destructive-text hover:text-destructive-text"
                      disabled={checker.running}
                      onClick={() => setConfirmDelete(true)}
                    >
                      {t('Delete')}
                    </Button>
                    <Button
                      ref={(el) => {
                        if (el && barFocus.current === 'clear') {
                          barFocus.current = null;
                          el.focus();
                        }
                      }}
                      size="sm"
                      variant="ghost"
                      icon
                      aria-label={t('Clear selection')}
                      title={t('Clear selection')}
                      onClick={() => {
                        barFocus.current = 'select';
                        setSelected(new Set());
                      }}
                    >
                      <X />
                    </Button>
                  </>
                ) : (
                  <>
                    {visible.length > 0 && (
                      <Button
                        ref={(el) => {
                          selectButton.current = el;
                          if (el && barFocus.current === 'select') {
                            barFocus.current = null;
                            el.focus();
                          }
                        }}
                        size="sm"
                        variant="ghost"
                        className="-mr-1.5 text-foreground"
                        onClick={() => {
                          // Delete is disabled while a check runs, so focus the clear button then.
                          barFocus.current = checker.running ? 'clear' : 'delete';
                          setSelected(new Set(visible.map((r) => r.bookmark.id)));
                        }}
                      >
                        {t('Select all')}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>

            {visible.length ? (
              <div className="overflow-hidden rounded-xl border border-border">
                <ul>
                  {visible.slice(0, limit).map((r) => (
                    <ResultRow
                      key={r.bookmark.id}
                      row={r}
                      pending={checker.pending.has(r.bookmark.url)}
                      disabled={checker.running}
                      fullAccess={fullAccess}
                      selected={selected.has(r.bookmark.id)}
                      onSelect={(value) =>
                        setSelected((prev) => {
                          const next = new Set(prev);
                          if (value) next.add(r.bookmark.id);
                          else next.delete(r.bookmark.id);
                          return next;
                        })
                      }
                    />
                  ))}
                </ul>
                {visible.length > limit ? (
                  <button
                    type="button"
                    onClick={() => setLimit((l) => l + PAGE_SIZE)}
                    className="w-full border-t border-border px-4 py-2 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    {t('Show {0} more of {1}', [
                      Math.min(PAGE_SIZE, visible.length - limit),
                      visible.length - limit,
                    ])}
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="rounded-xl border border-border">
                <EmptyState
                  className="py-12"
                  icon={<CheckCircle2 />}
                  title={t('No bookmarks in “{0}”', [filterText(filter).label])}
                >
                  {checker.running
                    ? t('Results appear here as the check runs.')
                    : filterText(filter).empty}
                </EmptyState>
              </div>
            )}
            <div className="mt-4">
              <SiteCheckExplainer />
            </div>
          </>
        )}
      </Page>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={
          deleting.length === 1
            ? t('Delete “{0}”?', [
                deleting[0]!.bookmark.title || displayUrl(deleting[0]!.bookmark.url),
              ])
            : t('Delete {0} bookmarks?', [deleting.length])
        }
        description={t('You can undo right after.')}
        confirmLabel={t('Delete')}
        destructive
        onConfirm={deleteChosen}
      />
    </div>
  );
}

function Toolbar({
  checker,
  counts,
  onStart,
  uncheckedCheckable,
}: {
  checker: ReturnType<typeof useSiteChecker>;
  counts: Record<Filter, number>;
  onStart: (scope: 'all' | 'problems' | 'unchecked') => unknown;
  uncheckedCheckable: boolean;
}) {
  const [open, setOpen] = useState(false);
  // Starting a check swaps the menu button for Stop, and finishing swaps it back; focus follows.
  const focusStop = useRef(false);
  const stopFocused = useRef(false);
  if (checker.running) {
    const pct = checker.total ? Math.round((checker.done / checker.total) * 100) : 0;
    return (
      <div className="mb-5 rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-3">
          <p className="flex-1 text-sm">
            {t('Checking {0} of {1} links…', [
              checker.done.toLocaleString(readLanguage()),
              checker.total.toLocaleString(readLanguage()),
            ])}
          </p>
          <Button
            ref={(el) => {
              if (el && focusStop.current) {
                focusStop.current = false;
                el.focus();
              }
            }}
            size="sm"
            onFocus={() => (stopFocused.current = true)}
            onBlur={() => (stopFocused.current = false)}
            onClick={stopCheck}
          >
            <Square /> {t('Stop')}
          </Button>
        </div>
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  }

  const choose = (scope: 'all' | 'problems' | 'unchecked') => {
    // Offline, no check starts, so focus returns to this button as usual.
    focusStop.current = navigator.onLine;
    setOpen(false);
    void Promise.resolve(onStart(scope)).finally(() => (focusStop.current = false));
  };
  return (
    <div className="mb-3 flex items-center gap-2">
      <p
        className="mr-auto min-w-0 truncate text-xs text-muted-foreground"
        title={checker.finishedAt ? exactTime(checker.finishedAt) : undefined}
      >
        {checker.finishedAt
          ? t('Checked {0}', [relativeTime(checker.finishedAt)])
          : t('Last check didn’t finish.')}
      </p>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            ref={(el) => {
              if (el && stopFocused.current) {
                stopFocused.current = false;
                el.focus();
              }
            }}
            size="sm"
          >
            <RotateCw /> {t('Check again')}
            <ChevronDown className="-mr-0.5 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-56 space-y-0.5 p-1.5"
          onCloseAutoFocus={(e) => focusStop.current && e.preventDefault()}
        >
          {counts.problems ? (
            <button
              type="button"
              className="menu-action"
              title={t('Sites are sometimes down for a moment. Check failed links again.')}
              onClick={() => choose('problems')}
            >
              <RotateCw />
              {counts.problems === 1
                ? t('Recheck 1 problem')
                : t('Recheck {0} problems', [counts.problems])}
            </button>
          ) : null}
          {uncheckedCheckable ? (
            <button type="button" className="menu-action" onClick={() => choose('unchecked')}>
              <Activity />
              {t('Check new links')}
            </button>
          ) : null}
          <button type="button" className="menu-action" onClick={() => choose('all')}>
            <RotateCw />
            {t('Check all links')}
          </button>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function statusChip(
  result: CheckResult | undefined,
  url?: string,
): { label: string; tone: 'success' | 'danger' | 'warning' | 'neutral' } {
  if (!result) return { label: t('Not checked'), tone: 'neutral' };
  switch (result.status) {
    case 'alive':
      if (url && redirectsHome(url, result)) {
        return { label: t('Redirects home'), tone: 'warning' };
      }
      return {
        label: result.code && result.code !== 200 ? t('Alive · {0}', [result.code]) : t('Alive'),
        tone: 'success',
      };
    case 'http-error':
      return {
        label:
          result.code === 404
            ? t('Not found · 404')
            : result.code === 410
              ? t('Gone · 410')
              : t('Error · {0}', [result.code]),
        tone: 'danger',
      };
    case 'timeout':
      return { label: t('Timed out'), tone: 'warning' };
    case 'no-response':
      return { label: t('No response'), tone: 'danger' };
  }
}

function ResultRow({
  row,
  pending,
  disabled,
  fullAccess,
  selected,
  onSelect,
}: {
  row: Row;
  pending: boolean;
  disabled: boolean;
  fullAccess: boolean;
  selected: boolean;
  onSelect: (selected: boolean) => void;
}) {
  const { bookmark: b, report, verdict, kept } = row;
  const checkable = isCheckable(b.url);
  const page = statusChip(report?.page, b.url);
  const site = statusChip(report?.domain);
  const problem = verdict === 'moved' || verdict === 'down';
  const dead = verdict === 'down';
  const root = domainUrl(b.url);
  const opened = (useReviewTabs()[b.id]?.length ?? 0) > 0;
  const done = () => void closeReviewTabs([b.id]);

  return (
    <li
      data-review-open={opened || undefined}
      className={cn(
        'group relative flex items-start gap-2.5 border-b border-border px-3 py-2 transition-colors duration-150 last:border-b-0',
        opened && 'bg-primary/5',
        selected && 'bg-muted/60',
      )}
    >
      <Checkbox
        checked={selected}
        onChange={(e) => onSelect(e.target.checked)}
        aria-label={t('Select {0}', [b.title || displayUrl(b.url)])}
        className="mt-1"
      />
      {opened && (
        <span
          aria-hidden="true"
          className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-primary"
        />
      )}
      <Favicon url={b.url} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm">{b.title || displayUrl(b.url)}</span>
          {kept ? <Badge tone="accent">{t('Marked fine')}</Badge> : null}
        </div>
        {/* The link, then the folder it sits in. Only one part is ever cut; the full path is in the tooltip. */}
        <p className="flex min-w-0 text-xs text-muted-foreground" title={`${b.url}\n${b.path}`}>
          <span className="min-w-0 truncate">{displayUrl(b.url)}</span>
          <span className="max-w-[40%] shrink-0 truncate">{` · ${b.path.split(PATH_SEPARATOR).at(-1)}`}</span>
        </p>
        {/* Status always on the line under the link; a hint, when there is one, sits under the status and above the actions. */}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          {checkable ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                {t('Page')} <Badge tone={page.tone}>{page.label}</Badge>
              </span>
              <span className="flex items-center gap-1.5">
                {t('Site')} <Badge tone={site.tone}>{site.label}</Badge>
              </span>
            </div>
          ) : (
            <p className="text-2xs text-muted-foreground">
              {t('Only http and https links can be checked.')}
            </p>
          )}
          {dead ? (
            <p className="basis-full text-xs text-pretty text-muted-foreground">
              {t('Page and site are both unreachable — safe to delete.')}
            </p>
          ) : problem &&
            report &&
            (report.page.status === 'timeout' || report.page.status === 'alive') ? (
            // A plain 404 says it all in its badges; slow and redirected pages need a word.
            <p className="basis-full text-xs text-pretty text-muted-foreground">
              {verdictHint(b.url, report)}
            </p>
          ) : null}
          {opened ? (
            <p className="flex basis-full items-center gap-1.5 text-xs text-primary">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
              </span>
              {t('Open in a tab for review. It closes when you mark or delete the bookmark.')}
            </p>
          ) : null}
          <div className="-mr-1.5 flex grow basis-full items-center justify-end gap-0.5 text-muted-foreground">
            {problem ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  void setKept(b.url, true);
                  done();
                }}
                title={t('Keep this bookmark out of the problem lists')}
              >
                <ShieldCheck /> {t('Mark as fine')}
              </Button>
            ) : kept ? (
              <Button size="sm" variant="ghost" onClick={() => setKept(b.url, false)}>
                <Undo2 /> {t('Unmark')}
              </Button>
            ) : null}
            {checkable ? (
              <Button
                size="sm"
                variant="ghost"
                icon
                title={t('Check this link again')}
                aria-label={t('Check this link again')}
                loading={pending}
                disabled={disabled}
                onClick={() => recheckOne(b.url, fullAccess)}
              >
                <RotateCw />
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              icon
              title={opened ? t('Switch to the open page') : t('Open page')}
              aria-label={t('Open page')}
              className={cn(opened && 'text-primary')}
              onClick={() => void openForReview(b.id, b.url)}
            >
              <ExternalLink />
            </Button>
            {checkable && root !== b.url ? (
              <Button
                size="sm"
                variant="ghost"
                icon
                title={`${t('Open home page')} ${displayUrl(root)} · ${site.label}`}
                aria-label={`${t('Open home page')} · ${site.label}`}
                onClick={() => void openForReview(b.id, root)}
              >
                <House />
              </Button>
            ) : null}
            {opened ? (
              <Button
                size="sm"
                variant="ghost"
                icon
                title={t('Close tab')}
                aria-label={t('Close tab')}
                onClick={done}
              >
                <X />
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              icon
              title={t('Delete')}
              aria-label={t('Delete')}
              className="hover:text-destructive-text"
              onClick={() => {
                done();
                void removeWithUndo([b.id]);
              }}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      </div>
    </li>
  );
}

function SiteCheckExplainer() {
  return (
    <Explainer
      title={t('How to read the results')}
      examples={[
        { label: t('Alive'), text: t('example.com/docs loads normally. Nothing to do.') },
        {
          label: t('Page changed'),
          text: t(
            'blog.example.com/2019/post returns 404, but blog.example.com still works. The article moved or was removed; search the site for it or delete the bookmark.',
          ),
        },
        {
          label: t('Site down'),
          text: t(
            'old-startup.io does not answer at all. The whole site is gone, so the bookmark is safe to delete.',
          ),
        },
        {
          label: t('Not checked'),
          text: t(
            'Bookmarks added after the last check, or links like javascript: and file: that cannot be opened.',
          ),
        },
      ]}
    >
      {t(
        'Nothing is deleted automatically. Use “Mark as fine” to keep a link that is reported by mistake (for example a page behind a login).',
      )}
    </Explainer>
  );
}
