import { useMemo } from 'react';
import { Archive, FolderClock, X } from 'lucide-react';
import { t } from '../lib/i18n';
import { ARCHIVE_AFTER_DAYS, archiveSuggestions } from '../core/folder-archive';
import type { treeIndex } from '../core/tree-index';
import type { PanelState } from '../core/model';
import type { Command } from '../core/engine';
import { CompactSelect } from './CompactControls';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { AnimatePresence, ListItem, Ticker } from './motion';

/** Folders unused for the configured days, offered for archiving or a status from a small counter above the tree. */
export function ArchiveHints({
  state,
  workspaceId,
  index,
  busy,
  run,
  onReveal,
}: {
  state: PanelState;
  workspaceId: string;
  index: ReturnType<typeof treeIndex>;
  busy: boolean;
  run: (command: Command) => Promise<boolean>;
  onReveal: (id: string) => void;
}) {
  const hints = useMemo(
    () => archiveSuggestions(state, workspaceId, Date.now(), index),
    [state, workspaceId, index],
  );
  if (!hints.length) return null;
  const days = state.archiveAfterDays ?? ARCHIVE_AFTER_DAYS;
  const statuses = state.statuses ?? [];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="xs"
          variant="ghost"
          className="h-6 shrink-0 gap-1 px-1.5 text-2xs text-muted-foreground hover:text-foreground"
          aria-label={`${t('Archive suggestions')}: ${hints.length}`}
          title={t('Archive suggestions')}
        >
          <FolderClock className="size-3.5" />
          <span className="tabular-nums">
            <Ticker value={hints.length} />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={8}
        role="region"
        aria-label={t('Archive suggestions')}
        className="max-h-[min(28rem,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-16px)] overflow-y-auto p-3"
      >
        <h2 className="text-[13px] leading-tight font-semibold">{t('Archive suggestions')}</h2>
        <p className="mt-1 mb-2 text-2xs text-muted-foreground">
          {t(
            'No tab in these folders was opened for {0}+ days. Archive them, set a status, or keep them for now.',
            [days],
          )}
        </p>
        <AnimatePresence initial={false}>
          {hints.map(({ n, idleDays }) => (
            <ListItem key={n.id} className="flex items-center gap-1 py-0.5">
              <button
                type="button"
                className="min-w-0 flex-1 truncate text-left text-xs hover:underline"
                title={t('Show {0} in the tree', [n.title])}
                onClick={() => onReveal(n.id)}
              >
                {n.title}
              </button>
              <span
                className="shrink-0 text-2xs tabular-nums text-muted-foreground"
                title={t('Last used {0} days ago', [idleDays])}
              >
                {t('{0} d', [idleDays])}
              </span>
              {statuses.length > 0 && (
                <CompactSelect
                  label={t('Set status for {0}', [n.title])}
                  value={statuses.find((v) => v.name === n.status)?.id ?? '__none__'}
                  className="h-6! max-w-24 text-2xs"
                  disabled={busy}
                  onChange={(value) => {
                    const status = statuses.find((v) => v.id === value);
                    if (status)
                      void run({
                        type: 'edit',
                        id: n.id,
                        status: status.name,
                        colorByStatus: n.colorByStatus ?? true,
                      });
                  }}
                  items={[
                    { id: '__none__', label: t('Status') },
                    ...statuses.map((v) => ({ id: v.id, label: v.name })),
                  ]}
                />
              )}
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-6 text-muted-foreground hover:text-primary"
                aria-label={t('Archive folder {0}', [n.title])}
                title={t('Archive folder')}
                disabled={busy}
                onClick={() => void run({ type: 'edit', id: n.id, archived: true })}
              >
                <Archive className="size-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-6 text-muted-foreground"
                aria-label={t('Keep {0}', [n.title])}
                title={t('Keep · ask again in {0} days', [days])}
                disabled={busy}
                onClick={() => void run({ type: 'dismissArchiveHint', id: n.id })}
              >
                <X className="size-3" />
              </Button>
            </ListItem>
          ))}
        </AnimatePresence>
      </PopoverContent>
    </Popover>
  );
}
