import { useEffect, useMemo, useState } from 'react';
import { duplicatePreview, type DuplicateGroup, type DuplicateItem } from '../core/duplicates';
import { uid, type State } from '../core/model';
import type { Command } from '../core/engine';
import { featureRequest } from '../shared/features';
import { t, errorText } from '../lib/i18n';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

const MAX = 100;

const protectionLabel = (item: DuplicateItem) =>
  item.protected === 'active'
    ? t('Active tab')
    : item.protected === 'pinned'
      ? t('Pinned')
      : item.protected === 'audible'
        ? t('Playing audio')
        : item.protected === 'away'
          ? t('Away from saved address')
          : item.protected === 'essential'
            ? t('Essential')
            : item.protected === 'keepOpen'
              ? t('Kept open')
              : item.protected === 'nested'
                ? t('Has items inside')
                : '';

function Group({
  group,
  selected,
  busy,
  onToggle,
  onKeepOnly,
}: {
  group: DuplicateGroup;
  selected: Set<string>;
  busy: boolean;
  onToggle: (id: string) => void;
  onKeepOnly: (id: string) => void;
}) {
  const [page, setPage] = useState(0);
  const count = Math.ceil(group.members.length / 20);
  const staying = group.members.filter((m) => !selected.has(m.node.id)).length;
  return (
    <section
      aria-label={t('Duplicate address {0}', [group.url])}
      className="min-w-0 space-y-2 rounded border p-2"
    >
      <p className="break-all text-[11px] text-muted-foreground">{group.url}</p>
      <p className="text-[11px]">{t('{0} copies · {1} stay', [group.members.length, staying])}</p>
      {group.members.slice(page * 20, (page + 1) * 20).map((item) => {
        const removing = selected.has(item.node.id);
        const last = !removing && staying <= 1;
        const blocked = busy || !!item.protected || last || (!removing && selected.size >= MAX);
        return (
          <div
            key={item.node.id}
            // The whole copy is one click target; its buttons and notes keep their own clicks.
            onClick={(e) => {
              if (blocked || (e.target as HTMLElement).closest('button, input, summary, details'))
                return;
              onToggle(item.node.id);
            }}
            className={cn(
              '-mx-1 min-w-0 space-y-1 rounded border-t px-1 pt-2 pb-1',
              blocked ? 'cursor-default' : 'cursor-pointer hover:bg-accent/60',
              removing && 'bg-destructive/5',
            )}
            data-duplicate-id={item.node.id}
          >
            <div className="flex min-w-0 items-start gap-2">
              <input
                type="checkbox"
                className="select-check mt-px size-3.5"
                aria-label={t('Remove copy {0}', [item.node.title])}
                disabled={blocked}
                checked={removing}
                onChange={() => onToggle(item.node.id)}
              />
              <span
                className={cn(
                  'min-w-0 break-words text-[11px]',
                  removing && 'text-muted-foreground line-through',
                )}
                title={item.node.title}
              >
                {item.node.title}
              </span>
            </div>
            <p className="break-words text-[11px] text-muted-foreground">{item.path}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px]">
              <span className={removing ? 'text-destructive-text' : 'font-medium text-primary'}>
                {removing ? t('Will be removed') : t('Stays')}
              </span>
              {item.node.id === group.keeperId && !removing && (
                <span className="text-primary">{t('Best copy')}</span>
              )}
              <span>{item.binding ? t('Open tab') : t('Saved link')}</span>
              {item.protected && <span className="text-primary">{protectionLabel(item)}</span>}
              {item.extraPin && <span>{t('Pinned')}</span>}
              {last && !item.protected && <span>{t('At least one copy stays')}</span>}
              {item.node.favorite && <span>{t('Favorite')}</span>}
              {item.archived && <span>{t('Archived copy')}</span>}
              {group.members.some((m) => m.node.id !== item.node.id && !m.protected) && (
                <Button
                  size="xs"
                  variant="ghost"
                  className="h-5 px-1 text-[10px]"
                  disabled={busy}
                  onClick={() => onKeepOnly(item.node.id)}
                >
                  {t('Keep only this one')}
                </Button>
              )}
            </div>
            {(item.node.notes || item.node.icon || item.node.customTitle) && (
              <details className="text-[10px] text-muted-foreground">
                <summary className="cursor-pointer">{t('Saved metadata')}</summary>
                {item.node.customTitle && (
                  <p className="break-words">
                    {t('Custom name')}: {item.node.customTitle}
                  </p>
                )}
                {item.node.icon && <p>{t('Custom icon')}</p>}
                {item.node.notes && (
                  <p className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words">
                    {item.node.notes}
                  </p>
                )}
              </details>
            )}
          </div>
        );
      })}
      {count > 1 && (
        <div className="flex items-center justify-between gap-1 text-[10px]">
          <Button
            size="xs"
            variant="outline"
            disabled={busy || page === 0}
            onClick={() => setPage(page - 1)}
          >
            {t('Previous copies')}
          </Button>
          <span>
            {page + 1}/{count}
          </span>
          <Button
            size="xs"
            variant="outline"
            disabled={busy || page + 1 >= count}
            onClick={() => setPage(page + 1)}
          >
            {t('Next copies')}
          </Button>
        </div>
      )}
    </section>
  );
}

/** Copies the scan suggests removing: every unprotected copy without user data but the first. */
const suggestion = (groups: DuplicateGroup[]) =>
  new Set(groups.flatMap((g) => g.suggested).slice(0, MAX));

type Preview = ReturnType<typeof duplicatePreview> & { workspaceId?: string };
export function DuplicateManager({
  state,
  run,
}: {
  state: State;
  run: (c: Command) => Promise<boolean>;
}) {
  const [scope, setScope] = useState('__all__');
  const [preview, setPreview] = useState<Preview>();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(0),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(''),
    [resultId, setResultId] = useState('');
  useEffect(() => {
    setPreview(undefined);
    setSelected(new Set());
    setConfirm(false);
    setError('');
    setPage(0);
  }, [scope]);
  const revision = state.revision ?? 0;
  // Only a new engine revision can change the duplicate set; skip the scan on unrelated renders.
  const stale = useMemo(() => {
    if (!preview || revision < preview.revision) return false;
    try {
      return duplicatePreview(state, preview.workspaceId).fingerprint !== preview.fingerprint;
    } catch {
      return true;
    }
  }, [revision, preview]);
  const selectedItems =
    preview?.groups.flatMap((g) => g.members.filter((m) => selected.has(m.node.id))) ?? [];
  const closing = selectedItems.filter((m) => m.binding).length;
  const report = state.lastDuplicateReport?.id === resultId ? state.lastDuplicateReport : undefined;
  const scan = async () => {
    setBusy(true);
    setError('');
    setConfirm(false);
    try {
      const fresh = await featureRequest<State>({ type: 'reconcile' });
      const workspaceId = scope === '__all__' ? undefined : scope;
      const result = duplicatePreview(fresh, workspaceId);
      setPreview({ ...result, workspaceId });
      setSelected(suggestion(result.groups));
      setPage(0);
      setResultId('');
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-label={t('Duplicate manager')} className="min-w-0 space-y-3">
      <h3 className="font-medium">{t('Find duplicates')}</h3>
      <p className="text-[11px] text-muted-foreground">
        {t(
          'Finds open tabs and saved links with exactly the same address, including query parameters and fragments. Nothing changes until you confirm.',
        )}
      </p>
      <div className="space-y-1">
        <label htmlFor="duplicate-scope">{t('Duplicate scope')}</label>
        <Select value={scope} disabled={busy} onValueChange={setScope}>
          <SelectTrigger
            id="duplicate-scope"
            aria-label={t('Duplicate scope')}
            className="compact-select w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" className="max-h-60">
            <SelectItem value="__all__">{t('All workspaces')}</SelectItem>
            {state.nodes
              .filter((n) => n.type === 'workspace')
              .map((n) => (
                <SelectItem key={n.id} value={n.id}>
                  <span className="truncate">{n.title}</span>
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>
      <Button size="xs" disabled={busy} onClick={() => void scan()}>
        {busy ? t('Working…') : t('Scan duplicates')}
      </Button>
      {error && (
        <p role="alert" className="break-words text-[11px] text-destructive-text">
          {errorText(error)}
        </p>
      )}
      {report && (
        <div role="status" className="space-y-1 rounded border p-2 text-[11px]">
          <p>
            {t('Closed: {0} · removed: {1} · changed/skipped: {2} · unfinished: {3}', [
              report.closed,
              report.removed,
              report.skipped,
              report.failed,
            ])}
          </p>
          <p>{t('Removed copies are in Recently removed. Scan again before another cleanup.')}</p>
        </div>
      )}
      {preview && (
        <>
          <p role="status" className="text-[11px]">
            {t('{0} duplicate groups · {1} copies to remove (maximum 100)', [
              preview.groups.length,
              selected.size,
            ])}
          </p>
          {stale && (
            <p role="alert" className="text-[11px] text-destructive-text">
              {t('Duplicates changed since this review. Scan again before applying.')}
            </p>
          )}
          {!!preview.groups.length && (
            <p className="text-[11px] text-muted-foreground">
              {t(
                'The best copy of each address stays: pinned first, then one in a folder, then one in a workspace other than Inbox. The others are ticked for removal; click a copy to change that. Copies with notes, a custom name, icon or favorite are never ticked for you, and active, audible or essential tabs cannot be removed here.',
              )}
            </p>
          )}
          {!!preview.groups.length && (
            <div className="flex flex-wrap gap-1">
              <Button
                size="xs"
                variant="outline"
                disabled={busy || stale || confirm}
                onClick={() => setSelected(suggestion(preview.groups))}
              >
                {t('Tick plain extra copies')}
              </Button>
              <Button
                size="xs"
                variant="ghost"
                disabled={busy || confirm}
                onClick={() => setSelected(new Set())}
              >
                {t('Untick all')}
              </Button>
            </div>
          )}
          {!preview.groups.length && <p>{t('No duplicate addresses in this scope.')}</p>}
          {!confirm &&
            preview.groups.slice(page * 10, (page + 1) * 10).map((group) => (
              <Group
                key={`${preview.fingerprint}:${group.id}`}
                group={group}
                selected={selected}
                busy={busy || stale}
                onToggle={(id) =>
                  setSelected((old) => {
                    const next = new Set(old);
                    if (next.has(id)) next.delete(id);
                    else if (next.size < MAX) next.add(id);
                    return next;
                  })
                }
                onKeepOnly={(id) =>
                  setSelected((old) => {
                    const next = new Set(old);
                    next.delete(id);
                    for (const m of group.members)
                      if (m.node.id !== id && !m.protected && next.size < MAX) next.add(m.node.id);
                    return next;
                  })
                }
              />
            ))}
          {!confirm && preview.groups.length > 10 && (
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <Button
                size="xs"
                variant="outline"
                disabled={busy || page === 0}
                onClick={() => setPage(page - 1)}
              >
                {t('Previous groups')}
              </Button>
              <span>
                {page + 1}/{Math.ceil(preview.groups.length / 10)}
              </span>
              <Button
                size="xs"
                variant="outline"
                disabled={busy || (page + 1) * 10 >= preview.groups.length}
                onClick={() => setPage(page + 1)}
              >
                {t('Next groups')}
              </Button>
            </div>
          )}
          {!confirm && !!preview.groups.length && (
            <Button
              size="xs"
              disabled={busy || stale || !selected.size}
              onClick={() => setConfirm(true)}
            >
              {t('Remove {0} copies…', [selected.size])}
            </Button>
          )}
          {confirm && (
            <section
              aria-label={t('Confirm duplicate cleanup')}
              className="space-y-2 rounded border p-2"
            >
              <h4 className="font-medium">{t('Remove {0} copies?', [selected.size])}</h4>
              <p className="text-[11px]">
                {closing
                  ? t(
                      '{0} open tabs close. Every removed copy goes to Recently removed with its notes and settings: up to 100 entries for 30 days. Forms and page history of closed tabs cannot be restored.',
                      [closing],
                    )
                  : t(
                      'Every removed copy goes to Recently removed with its notes and settings: up to 100 entries for 30 days.',
                    )}
              </p>
              <div className="max-h-48 space-y-2 overflow-y-auto text-[10px]">
                {selectedItems.map((item) => (
                  <div key={item.node.id} className="break-words">
                    <p className="font-medium">
                      {item.node.title} · {item.binding ? t('Open tab') : t('Saved link')}
                    </p>
                    <p>{item.path}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1">
                <Button
                  size="xs"
                  disabled={busy || stale || !selected.size}
                  onClick={async () => {
                    const requestId = uid();
                    setResultId(requestId);
                    setBusy(true);
                    setError('');
                    try {
                      if (
                        await run({
                          type: 'deduplicate',
                          workspaceId: preview.workspaceId,
                          ids: [...selected],
                          expected: preview.fingerprint,
                          requestId,
                        })
                      ) {
                        setPreview(undefined);
                        setSelected(new Set());
                        setConfirm(false);
                      } else
                        setError(
                          t(
                            'Cleanup could not finish. Scan again and review the remaining copies.',
                          ),
                        );
                    } catch (e) {
                      setError(String(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {t('Confirm removal')}
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setConfirm(false)}
                >
                  {t('Back to selection')}
                </Button>
              </div>
            </section>
          )}
        </>
      )}
    </section>
  );
}
