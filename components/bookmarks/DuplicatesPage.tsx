import { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, Sparkles, Trash2 } from 'lucide-react';
import { removeWithUndo } from '../../components/bookmarks/actions';
import { Page } from '../../components/bookmarks/page';
import { toast } from '../../components/bookmarks/toaster';
import { Button } from '../../components/bookmarks/ui/button';
import { ConfirmDialog } from '../../components/bookmarks/ui/dialog';
import { Badge, EmptyState, Favicon, Segmented } from '../../components/bookmarks/ui/misc';
import { resolveDuplicates, type DuplicateDecision } from '../../lib/bookmarks/ai';
import {
  displayUrl,
  readable,
  openUrl,
  PATH_SEPARATOR,
  type Bookmark,
  type BookmarkIndex,
} from '../../lib/bookmarks/bookmarks';
import {
  findDuplicates,
  redundantCount,
  type DuplicateGroup,
  type DuplicateKind,
} from '../../lib/bookmarks/duplicates';
import { AIError, errorMessage } from '../../lib/bookmarks/gemini';
import type { Settings } from '../../lib/bookmarks/settings';
import { cn } from '../../lib/bookmarks/utils';
import { errorText, t } from '../../lib/i18n';

const KIND_INFO: Record<DuplicateKind, { label: () => string; description: () => string }> = {
  exact: {
    label: () => t('Exact'),
    description: () =>
      t('Same page, ignoring http/https, www, trailing slashes and tracking parameters.'),
  },
  similar: {
    label: () => t('Similar'),
    description: () =>
      t('Same address with different query parameters. Often the same page, sometimes not.'),
  },
  site: {
    label: () => t('Same site'),
    description: () =>
      t('Many bookmarks from one website. Not duplicates, but worth a look when cleaning up.'),
  },
};

const COLLAPSED_ITEMS = 6;
/** The folder a copy is in; the whole path only when another copy's folder has the same name. */
const placeOf = (b: Bookmark, all: Bookmark[]) => {
  const leaf = (path: string) => path.split(PATH_SEPARATOR).at(-1)!;
  return all.some((x) => x.path !== b.path && leaf(x.path) === leaf(b.path))
    ? b.path
    : leaf(b.path);
};

export function DuplicatesPage({
  index,
  settings,
  onOpenSettings,
}: {
  index: BookmarkIndex;
  settings: Settings;
  onOpenSettings?: () => void;
}) {
  const groups = useMemo(() => findDuplicates(index.bookmarks), [index]);
  const [kind, setKind] = useState<DuplicateKind>('exact');
  const [confirmAll, setConfirmAll] = useState(false);
  const counts = useMemo(
    () => ({
      exact: groups.filter((g) => g.kind === 'exact').length,
      similar: groups.filter((g) => g.kind === 'similar').length,
      site: groups.filter((g) => g.kind === 'site').length,
    }),
    [groups],
  );
  const visible = groups.filter((g) => g.kind === kind);
  const kinds = (Object.keys(KIND_INFO) as DuplicateKind[]).filter(
    (k) => k === kind || k === 'exact' || counts[k] > 0,
  );
  const redundant = redundantCount(groups);

  // Keep the oldest copy of each exact duplicate.
  const removeAllExact = () =>
    removeWithUndo(
      groups.filter((g) => g.kind === 'exact').flatMap((g) => g.items.slice(1).map((b) => b.id)),
    );

  return (
    <>
      <Page
        title={t('Duplicates')}
        description={t('Find bookmarks saved more than once and keep just one copy.')}
      >
        <div className="space-y-2 empty:hidden [&:not(:empty)]:mb-3">
          {/* A choice of one is no choice: the switch shows only when there is somewhere to go. */}
          {kinds.length > 1 ? (
            <Segmented
              wrap
              label={t('Duplicate type')}
              value={kind}
              onChange={setKind}
              options={kinds.map((k) => ({
                value: k,
                label: `${KIND_INFO[k].label()} · ${counts[k]}`,
              }))}
            />
          ) : null}
          {/* The bulk action sits with the list it acts on, worded as its outcome. */}
          {/* With one kind there is nothing to tell apart, so the page description is enough. */}
          {kinds.length > 1 ? (
            <p className="text-xs text-muted-foreground">{KIND_INFO[kind].description()}</p>
          ) : null}
          {kind === 'exact' && redundant > 0 ? (
            <Button size="sm" onClick={() => setConfirmAll(true)}>
              {t('Keep the oldest copies')}
            </Button>
          ) : null}
        </div>

        {visible.length ? (
          <div className="space-y-3">
            {visible.map((g) => (
              <GroupCard
                key={g.key}
                group={g}
                settings={settings}
                index={index}
                onOpenSettings={onOpenSettings}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-border">
            <EmptyState className="py-16" icon={<CheckCircle2 />} title={t('No duplicates here')}>
              {kind === 'exact'
                ? t('Every bookmark points to a unique page.')
                : t('Nothing to review here.')}
            </EmptyState>
          </div>
        )}
      </Page>

      <ConfirmDialog
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title={t('Keep the oldest copy of each page?')}
        description={
          redundant === 1
            ? t('1 newer copy will be deleted. You can undo right after.')
            : t('{0} newer copies will be deleted. You can undo right after.', [redundant])
        }
        confirmLabel={redundant === 1 ? t('Delete 1 copy') : t('Delete {0} copies', [redundant])}
        destructive
        onConfirm={removeAllExact}
      />
    </>
  );
}

function GroupCard({
  group,
  settings,
  index,
  onOpenSettings,
}: {
  group: DuplicateGroup;
  settings: Settings;
  index: BookmarkIndex;
  onOpenSettings?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [decision, setDecision] = useState<DuplicateDecision | null>(null);
  const [asking, setAsking] = useState(false);
  const items = expanded ? group.items : group.items.slice(0, COLLAPSED_ITEMS);
  const hidden = group.items.length - items.length;
  // Only exact groups are safe to collapse to one copy without reading each link.
  const exact = group.kind === 'exact';

  const keepOnly = (keep: Bookmark) =>
    removeWithUndo(group.items.filter((b) => b.id !== keep.id).map((b) => b.id));

  const askAI = async () => {
    if (!settings.apiKey) {
      toast.error(t('Ask AI needs a Gemini key.'), {
        action: onOpenSettings
          ? { label: t('Add Gemini key'), onClick: onOpenSettings }
          : undefined,
      });
      return;
    }
    setAsking(true);
    try {
      setDecision(await resolveDuplicates({ settings, index }, group.items));
    } catch (err) {
      if (!(err instanceof AIError && err.kind === 'aborted'))
        toast.error(t('AI couldn’t decide'), { description: errorText(errorMessage(err)) });
    } finally {
      setAsking(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-xl border border-border">
      <header className="flex min-h-10 items-center gap-2 border-b border-border bg-card py-1.5 pr-1.5 pl-3">
        <Favicon url={group.items[0]!.url} />
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={group.label}>
          {readable(group.label)}
        </span>
        {group.kind !== 'site' && settings.apiKey ? (
          <Button
            size="sm"
            variant="ghost"
            icon
            onClick={askAI}
            loading={asking}
            aria-label={t('Ask AI which copy to keep')}
            title={t('Ask AI which copy to keep')}
          >
            <Sparkles />
          </Button>
        ) : null}
      </header>

      {decision ? (
        <div className="flex flex-wrap items-start gap-x-3 gap-y-2 border-b border-border bg-primary/10 px-3 py-2.5 text-sm animate-in">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 basis-40">
            <p>
              {decision.removeIds.length === 1
                ? t('Keep “{0}” and remove the other copy.', [
                    index.bookmarkById.get(decision.keepId)?.title || t('one copy'),
                  ])
                : decision.removeIds.length
                  ? t('Keep “{0}” and remove {1} others.', [
                      index.bookmarkById.get(decision.keepId)?.title || t('one copy'),
                      decision.removeIds.length,
                    ])
                  : t('Keep “{0}”. Nothing to remove.', [
                      index.bookmarkById.get(decision.keepId)?.title || t('one copy'),
                    ])}
            </p>
            {decision.reason ? (
              <p className="mt-0.5 text-xs text-muted-foreground">{decision.reason}</p>
            ) : null}
          </div>
          <Button size="sm" onClick={() => setDecision(null)}>
            {t('Dismiss')}
          </Button>
          {decision.removeIds.length ? (
            <Button
              size="sm"
              variant="primary"
              onClick={() => removeWithUndo(decision.removeIds).then(() => setDecision(null))}
            >
              {t('Apply')}
            </Button>
          ) : null}
        </div>
      ) : null}

      <ul>
        {items.map((b) => {
          const keep = decision?.keepId === b.id;
          const remove = decision?.removeIds.includes(b.id);
          return (
            <li
              key={b.id}
              className={cn(
                'group flex items-center gap-2 border-b border-border py-1.5 pr-1.5 pl-3 last:border-b-0',
                remove && 'opacity-50',
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm">{b.title || displayUrl(b.url)}</span>
                  {keep ? (
                    <Badge tone="success">{t('Keep')}</Badge>
                  ) : remove ? (
                    <Badge>{t('Remove')}</Badge>
                  ) : null}
                </div>
                <p className="truncate text-xs text-muted-foreground" title={`${b.path}\n${b.url}`}>
                  {exact && !decision && b.id === group.items[0]!.id ? (
                    <span className="text-foreground">{t('Oldest')} · </span>
                  ) : null}
                  {/* The full path is in the tooltip. */}
                  {placeOf(b, group.items)}
                  {group.kind !== 'exact' ? <> · {displayUrl(b.url)}</> : null}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-0.5 text-muted-foreground">
                {exact ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-foreground"
                    onClick={() => keepOnly(b)}
                  >
                    {t('Keep only this')}
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  icon
                  title={t('Open')}
                  aria-label={t('Open')}
                  onClick={() => openUrl(b.url)}
                >
                  <ExternalLink />
                </Button>
                {/* With two copies, Keep only this on the other one already deletes this one. */}
                {!(exact && group.items.length === 2) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon
                    title={t('Delete')}
                    aria-label={t('Delete')}
                    className="hover:text-destructive-text"
                    onClick={() => removeWithUndo([b.id])}
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="w-full border-t border-border px-4 py-2 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {t('Show {0} more', [hidden])}
        </button>
      ) : null}
    </section>
  );
}
