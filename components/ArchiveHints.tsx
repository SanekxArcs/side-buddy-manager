import { useMemo, useState } from 'react';
import { Archive, ChevronDown, X } from 'lucide-react';
import { t } from '../lib/i18n';
import { cn } from '../lib/utils';
import { ARCHIVE_AFTER_DAYS, archiveSuggestions } from '../core/folder-archive';
import type { treeIndex } from '../core/tree-index';
import type { PanelState } from '../core/model';
import type { Command } from '../core/engine';
import { CompactSelect } from './CompactControls';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { AnimatePresence, Collapse, ListItem, Ticker } from './motion';

/** Folders unused for the configured days, offered for archiving or a status above the tree. */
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
  const [open, setOpen] = useState(false);
  const hints = useMemo(
    () => archiveSuggestions(state, workspaceId, Date.now(), index),
    [state, workspaceId, index],
  );
  if (!hints.length) return null;
  const days = state.archiveAfterDays ?? ARCHIVE_AFTER_DAYS;
  const statuses = state.statuses ?? [];
  return (
    <section
      aria-label={t('Archive suggestions')}
      className="mx-2 mb-1 shrink-0 overflow-hidden rounded-md border bg-muted/40"
    >
      <button
        type="button"
        className="flex h-7 w-full items-center gap-1.5 px-2 text-[11px] text-muted-foreground"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Archive className="size-3" />
        {t('Archive suggestions')}
        <Badge variant="secondary" className="h-4 rounded px-1 text-[10px]">
          <Ticker value={hints.length} />
        </Badge>
        <ChevronDown
          className={cn('ml-auto size-3 transition-transform duration-200', open && 'rotate-180')}
        />
      </button>
      <Collapse open={open}>
        <div className="max-h-56 overflow-y-auto border-t p-1.5">
          <p className="px-0.5 pb-1 text-[11px] text-muted-foreground">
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
                  className="min-w-0 flex-1 truncate text-left text-[11px] hover:underline"
                  title={t('Show {0} in the tree', [n.title])}
                  onClick={() => onReveal(n.id)}
                >
                  {n.title}
                </button>
                <span
                  className="shrink-0 text-[10px] tabular-nums text-muted-foreground"
                  title={t('Last used {0} days ago', [idleDays])}
                >
                  {t('{0} d', [idleDays])}
                </span>
                {statuses.length > 0 && (
                  <CompactSelect
                    label={t('Set status for {0}', [n.title])}
                    value={statuses.find((v) => v.name === n.status)?.id ?? '__none__'}
                    className="h-5 max-w-20 text-[10px]"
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
                  className="size-5 text-muted-foreground hover:text-primary"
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
                  className="size-5 text-muted-foreground"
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
        </div>
      </Collapse>
    </section>
  );
}
