import { readLanguage, t } from '../../lib/i18n';
import { useEffect, useMemo, useState } from 'react';
import { Activity, CheckCircle2, ExternalLink, House, Info, RotateCw, ShieldCheck, Square, Trash2, Undo2, X } from 'lucide-react';
import { closeReviewTabs, openForReview, useReviewTabs } from '../../lib/bookmarks/review-tabs';
import { cn } from '../../lib/utils';
import { removeWithUndo } from '../../components/bookmarks/actions';
import { Explainer, Page } from '../../components/bookmarks/page';
import { toast } from '../../components/bookmarks/toaster';
import { Button } from '../../components/bookmarks/ui/button';
import { ConfirmDialog } from '../../components/bookmarks/ui/dialog';
import { Badge, Callout, EmptyState, Favicon, Segmented } from '../../components/bookmarks/ui/misc';
import { Checkbox } from '../../components/bookmarks/ui/field';
import { displayUrl, type Bookmark, type BookmarkIndex } from '../../lib/bookmarks/bookmarks';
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
        description: t('Every link that failed. Check them yourself, or trust the result and delete.'),
        empty: t('Every checked link still works.'),
      };
    case 'moved':
      return {
        label: t('Page changed'),
        description: t('The site responds, but this exact page doesn’t, or it redirects to the home page.'),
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
        description: t('New since the last check, or not a web link (file:, javascript: and so on).'),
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
  const deleting = selectedRows.length ? selectedRows : visible;

  const checkable = index.bookmarks.filter((b) => isCheckable(b.url));
  const hasResults = checker.results.size > 0;
  const canDelete = filter !== 'ok' && filter !== 'unchecked' && visible.length > 0 && !checker.running;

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
        : rows.filter((r) => (scope === 'problems' ? r.verdict === 'moved' || r.verdict === 'down' : r.verdict === 'unchecked')).map((r) => r.bookmark);
    const result = await runCheck(targets, full, { replace: scope === 'all' });
    if (result?.stopped)
      toast(t('Check stopped'), { description: t('Results so far are kept.') });
    else if (result) toast.success(t('Check finished'));
  };

  const deleteChosen = () => {
    const ids = deleting.map((r) => r.bookmark.id);
    void closeReviewTabs(ids);
    setSelected(new Set());
    return removeWithUndo(ids);
  };

  return (
    <div className="overflow-y-auto h-full">
      <Page
        title={t('Site check')}
        description={t('Opens every bookmark quietly in the background and tells you which links are dead, so you can clean them up.')}
        actions={
          canDelete ? (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 />{' '}
              {selectedRows.length
                ? t('Delete selected ({0})', [selectedRows.length])
                : t('Delete {0} bookmarks', [visible.length])}
            </Button>
          ) : null
        }
      >
        {!checker.loaded ? null : !hasResults && !checker.running ? (
          <div className="rounded-xl border border-border">
            <EmptyState className="py-16" icon={<Activity />} title={t('Check your links')}>
              <p>
                {t(
                  'Each bookmark is opened twice in the background: the exact saved link and its bare domain. That tells a page that moved apart from a site that’s gone.',
                )}
              </p>
              <div className="mt-3 text-left">
                <SiteCheckExplainer />
              </div>
              <Button variant="primary" className="mt-1" onClick={() => start('all')} disabled={!checkable.length}>
                {t('Check {0} links', [checkable.length])}
              </Button>
            </EmptyState>
          </div>
        ) : (
          <>
            <SiteCheckExplainer />
            <Toolbar
              checker={checker}
              counts={counts}
              onStart={start}
              uncheckedCheckable={rows.some((r) => r.verdict === 'unchecked' && isCheckable(r.bookmark.url))}
            />

            {checker.basic && !checker.running ? (
              <div className="mb-4">
                <Callout
                  tone="warning"
                  icon={<Info />}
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

            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Segmented
                value={filter}
                onChange={setFilter}
                options={FILTER_KEYS.map((f) => ({ value: f, label: `${filterText(f).label} · ${counts[f]}` }))}
              />
              <Button
                size="sm"
                variant="ghost"
                disabled={!visible.length}
                onClick={() =>
                  setSelected(new Set(visible.map((r) => r.bookmark.id)))
                }
              >
                {t('Select visible')}
              </Button>
              {selected.size > 0 && (
                <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                  {t('Clear selection')}
                </Button>
              )}
            </div>
            <p className="mb-3 text-xs text-muted-foreground">{filterText(filter).description}</p>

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
                  className="py-16"
                  icon={<CheckCircle2 />}
                  title={t('No bookmarks in “{0}”', [filterText(filter).label])}
                >
                  {checker.running
                    ? t('Results appear here as the check runs.')
                    : filterText(filter).empty}
                </EmptyState>
              </div>
            )}
          </>
        )}
      </Page>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={
          selectedRows.length
            ? t('Delete {0} selected bookmarks?', [selectedRows.length])
            : t('Delete {0} bookmarks?', [deleting.length])
        }
        description={
          selectedRows.length
            ? t('The selected bookmarks will be deleted. You can undo this right after.')
            : t('Everything listed under “{0}” will be deleted. You can undo this right after.', [
                filterText(filter).label,
              ])
        }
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
  onStart: (scope: 'all' | 'problems' | 'unchecked') => void;
  uncheckedCheckable: boolean;
}) {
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
          <Button size="sm" onClick={stopCheck}>
            <Square /> {t('Stop')}
          </Button>
        </div>
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <p className="mr-auto basis-full text-xs text-muted-foreground">
        {checker.finishedAt
          ? t('Last checked {0}', [new Date(checker.finishedAt).toLocaleString(readLanguage())])
          : t('Last check didn’t finish.')}
      </p>
      {uncheckedCheckable ? (
        <Button size="sm" onClick={() => onStart('unchecked')}>
          {t('Check new')}
        </Button>
      ) : null}
      {counts.problems ? (
        <Button
          size="sm"
          onClick={() => onStart('problems')}
          title={t('Sites are sometimes down for a moment. Check failed links again.')}
        >
          <RotateCw /> {t('Recheck {0} problems', [counts.problems])}
        </Button>
      ) : null}
      <Button size="sm" onClick={() => onStart('all')}>
        <RotateCw /> {t('Check all again')}
      </Button>
    </div>
  );
}

function statusChip(result: CheckResult | undefined, url?: string): { label: string; tone: 'success' | 'danger' | 'warning' | 'neutral' } {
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

const DOT: Record<'success' | 'danger' | 'warning' | 'neutral', string> = {
  success: 'bg-success',
  danger: 'bg-destructive',
  warning: 'bg-warning',
  neutral: 'bg-muted-foreground/50',
};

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
        'group relative flex flex-wrap items-start gap-x-2.5 gap-y-1 border-b border-border px-3 py-2 transition-colors duration-150 last:border-b-0',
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
      {(opened || dead) && (
        <span aria-hidden="true" className={cn('absolute inset-y-1.5 left-0 w-0.5 rounded-full', opened ? 'bg-primary' : 'bg-destructive/70')} />
      )}
      <Favicon url={b.url} className="mt-0.5" />
      <div className="min-w-0 flex-1 basis-40">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm">{b.title || displayUrl(b.url)}</span>
          {kept ? <Badge tone="accent">{t('Marked fine')}</Badge> : null}
        </div>
        <p className="truncate text-xs text-muted-foreground" title={b.url}>
          {b.path} · {displayUrl(b.url)}
        </p>
        {checkable ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              {t('Page')} <Badge tone={page.tone}>{page.label}</Badge>
            </span>
            <span className="flex items-center gap-1.5">
              {t('Site')} <Badge tone={site.tone}>{site.label}</Badge>
            </span>
          </div>
        ) : (
          <p className="mt-1 text-2xs text-muted-foreground">{t('Only http and https links can be checked.')}</p>
        )}
        {dead ? (
          <p className="mt-1 text-xs font-medium text-destructive">{t('Page and site are both unreachable — safe to delete.')}</p>
        ) : problem && report ? (
          <p className="mt-1 text-xs text-muted-foreground">{verdictHint(b.url, report)}</p>
        ) : null}
        {opened ? (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-primary">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
            </span>
            {t('Open in a tab for review. It closes when you mark or delete the bookmark.')}
          </p>
        ) : null}
      </div>
      <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-0.5 text-muted-foreground">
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
            title={t('Check again')}
            aria-label={t('Check again')}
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
            className="relative"
            onClick={() => void openForReview(b.id, root)}
          >
            <House />
            {report?.domain ? (
              <span className={cn('absolute right-1 bottom-1 size-1.5 rounded-full ring-2 ring-background', DOT[site.tone])} />
            ) : null}
          </Button>
        ) : null}
        {opened ? (
          <Button size="sm" variant="ghost" icon title={t('Close tab')} aria-label={t('Close tab')} onClick={done}>
            <X />
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          icon
          title={t('Delete')}
          aria-label={t('Delete')}
          className="hover:text-destructive"
          onClick={() => {
            done();
            void removeWithUndo([b.id]);
          }}
        >
          <Trash2 />
        </Button>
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
          text: t('blog.example.com/2019/post returns 404, but blog.example.com still works. The article moved or was removed; search the site for it or delete the bookmark.'),
        },
        { label: t('Site down'), text: t('old-startup.io does not answer at all. The whole site is gone, so the bookmark is safe to delete.') },
        { label: t('Not checked'), text: t('Bookmarks added after the last check, or links like javascript: and file: that cannot be opened.') },
      ]}
    >
      {t('Nothing is deleted automatically. Use “Mark as fine” to keep a link that is reported by mistake (for example a page behind a login).')}
    </Explainer>
  );
}
