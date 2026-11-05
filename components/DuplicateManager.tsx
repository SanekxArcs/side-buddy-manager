import { useEffect, useMemo, useState } from 'react';
import {
  duplicatePreview,
  type DuplicateGroup,
  type DuplicateItem,
  type DuplicateMode,
} from '../core/duplicates';
import { uid, type State } from '../core/model';
import type { Command } from '../core/engine';
import { featureRequest } from '../shared/features';
import { t, errorText } from '../lib/i18n';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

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
              : '';

function Group({
  group,
  keeper,
  selected,
  busy,
  onKeep,
  onSelect,
}: {
  group: DuplicateGroup;
  keeper: string;
  selected: Set<string>;
  busy: boolean;
  onKeep: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  const [page, setPage] = useState(0);
  const count = Math.ceil(group.members.length / 20);
  return (
    <section
      aria-label={t('Duplicate address {0}', [group.url])}
      className="min-w-0 space-y-2 rounded border p-2"
    >
      <p className="break-all text-[11px] text-muted-foreground">{group.url}</p>
      <p className="text-[11px]">{t('{0} copies', [group.members.length])}</p>
      {group.members.slice(page * 20, (page + 1) * 20).map((item) => (
        <div
          key={item.node.id}
          className="min-w-0 space-y-1 border-t pt-2"
          data-duplicate-id={item.node.id}
        >
          <label className="flex min-w-0 items-start gap-2">
            <input
              type="checkbox"
              className="mt-0.5 shrink-0"
              aria-label={t('Clean up copy {0}', [item.node.title])}
              disabled={
                busy ||
                !!item.protected ||
                keeper === item.node.id ||
                (!selected.has(item.node.id) && selected.size >= 100)
              }
              checked={selected.has(item.node.id)}
              onChange={() => onSelect(item.node.id)}
            />
            <span className="min-w-0 break-words text-[11px]" title={item.node.title}>
              {item.node.title}
            </span>
          </label>
          <p className="break-words text-[11px] text-muted-foreground">
            {item.path}
            {item.binding ? ` · ${t('Window')} ${item.binding.windowId}` : ''}
          </p>
          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            <label className="flex items-center gap-1">
              <input
                type="radio"
                name={`keep-${group.id}`}
                aria-label={t('Keep copy {0}', [item.node.title])}
                checked={keeper === item.node.id}
                disabled={busy}
                onChange={() => onKeep(item.node.id)}
              />
              {t('Keep this copy')}
            </label>
            {item.protected && <span className="text-primary">{protectionLabel(item)}</span>}
            {item.node.home && <span>{t('Saved address')}</span>}
            {item.node.favorite && <span>{t('Favorite')}</span>}
            {item.archived && <span>{t('Archived copy')}</span>}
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
      ))}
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

type Preview = ReturnType<typeof duplicatePreview> & { mode: DuplicateMode; workspaceId?: string };
export function DuplicateManager({
  state,
  activeWorkspace,
  run,
}: {
  state: State;
  activeWorkspace: string;
  run: (c: Command) => Promise<boolean>;
}) {
  const [scope, setScope] = useState(activeWorkspace),
    [mode, setMode] = useState<DuplicateMode>('open');
  const [preview, setPreview] = useState<Preview>();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [keepers, setKeepers] = useState<Record<string, string>>({});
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
  }, [scope, mode]);
  const revision = state.revision ?? 0;
  // Only a new engine revision can change the duplicate set; skip the scan on unrelated renders.
  const stale = useMemo(() => {
    if (!preview || revision < preview.revision) return false;
    try {
      return (
        duplicatePreview(state, preview.mode, preview.workspaceId).fingerprint !==
        preview.fingerprint
      );
    } catch {
      return true;
    }
  }, [revision, preview]);
  const selectedItems =
    preview?.groups.flatMap((g) => g.members.filter((m) => selected.has(m.node.id))) ?? [];
  const report = state.lastDuplicateReport?.id === resultId ? state.lastDuplicateReport : undefined;
  const scan = async () => {
    setBusy(true);
    setError('');
    setConfirm(false);
    try {
      const fresh = await featureRequest<State>({ type: 'reconcile' });
      const workspaceId = scope === '__all__' ? undefined : scope;
      const result = duplicatePreview(fresh, mode, workspaceId);
      setPreview({ ...result, mode, workspaceId });
      setKeepers(Object.fromEntries(result.groups.map((g) => [g.id, g.keeperId])));
      setSelected(new Set());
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
          'Only identical HTTP(S) addresses match, including query parameters and fragments. Open tabs and saved copies are reviewed separately. Nothing changes during scanning.',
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
      <div role="group" aria-label={t('Duplicate type')} className="flex flex-wrap gap-1">
        <Button
          size="xs"
          disabled={busy}
          aria-pressed={mode === 'open'}
          variant={mode === 'open' ? 'secondary' : 'outline'}
          onClick={() => setMode('open')}
        >
          {t('Open duplicates')}
        </Button>
        <Button
          size="xs"
          disabled={busy}
          aria-pressed={mode === 'saved'}
          variant={mode === 'saved' ? 'secondary' : 'outline'}
          onClick={() => setMode('saved')}
        >
          {t('Saved duplicates')}
        </Button>
      </div>
      <Button size="xs" disabled={busy} onClick={() => void scan()}>
        {busy ? t('Working…') : t('Scan duplicates')}
      </Button>
      {error && (
        <p role="alert" className="break-words text-[11px] text-destructive">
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
          <p>
            {t(
              'Closed tabs remain saved. Removed saved copies are in Recently removed. Scan again before another cleanup.',
            )}
          </p>
        </div>
      )}
      {preview && (
        <>
          <p role="status" className="text-[11px]">
            {t('{0} duplicate groups · {1} selected (maximum 100)', [
              preview.groups.length,
              selected.size,
            ])}
          </p>
          {stale && (
            <p role="alert" className="text-[11px] text-destructive">
              {t('Duplicates changed since this review. Scan again before applying.')}
            </p>
          )}
          {mode === 'open' && (
            <p className="text-[11px] text-muted-foreground">
              {t(
                'Active, pinned, audible, essential and away-from-home tabs are protected. Safe selection also leaves copies with saved metadata untouched.',
              )}
            </p>
          )}
          <div className="flex flex-wrap gap-1">
            {mode === 'open' && (
              <Button
                size="xs"
                variant="outline"
                disabled={busy || stale || confirm}
                onClick={() =>
                  setSelected(
                    new Set(
                      preview.groups
                        .flatMap((g) =>
                          g.members
                            .filter(
                              (m) => m.node.id !== keepers[g.id] && !m.protected && !m.metadata,
                            )
                            .map((m) => m.node.id),
                        )
                        .slice(0, 100),
                    ),
                  )
                }
              >
                {t('Select safe extras')}
              </Button>
            )}
            <Button
              size="xs"
              variant="ghost"
              disabled={busy || confirm}
              onClick={() => setSelected(new Set())}
            >
              {t('Clear selection')}
            </Button>
          </div>
          {!preview.groups.length && <p>{t('No duplicate addresses in this scope.')}</p>}
          {!confirm &&
            preview.groups.slice(page * 10, (page + 1) * 10).map((group) => (
              <Group
                key={`${preview.fingerprint}:${group.id}`}
                group={group}
                selected={selected}
                keeper={keepers[group.id]!}
                busy={busy || stale}
                onSelect={(id) =>
                  setSelected((old) => {
                    const next = new Set(old);
                    if (next.has(id)) next.delete(id);
                    else if (next.size < 100) next.add(id);
                    return next;
                  })
                }
                onKeep={(id) => {
                  setKeepers((old) => ({ ...old, [group.id]: id }));
                  setSelected((old) => {
                    const next = new Set(old);
                    next.delete(id);
                    return next;
                  });
                }}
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
          {!confirm && (
            <Button
              size="xs"
              disabled={busy || stale || !selected.size}
              onClick={() => setConfirm(true)}
            >
              {t('Review selected copies')}
            </Button>
          )}
          {confirm && (
            <section
              aria-label={t('Confirm duplicate cleanup')}
              className="space-y-2 rounded border p-2"
            >
              <h4 className="font-medium">
                {mode === 'open'
                  ? t('Save and close selected duplicates')
                  : t('Remove selected saved copies')}
              </h4>
              <p className="text-[11px]">
                {mode === 'open'
                  ? t(
                      'Links and extension metadata are saved before closing. Forms, navigation history and page sessions cannot be restored from a saved link.',
                    )
                  : t(
                      'Each selected saved copy and its metadata go to Recently removed: up to 100 entries for 30 days.',
                    )}
              </p>
              <div className="max-h-48 space-y-2 overflow-y-auto text-[10px]">
                {selectedItems.map((item) => (
                  <div key={item.node.id} className="break-words">
                    <p className="font-medium">{item.node.title}</p>
                    <p>{item.path}</p>
                    <p className="break-all">
                      {mode === 'open' ? item.node.url : (item.node.home?.url ?? item.node.url)}
                    </p>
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
                          mode: preview.mode,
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
                          'Cleanup could not finish. Scan again and review the remaining copies.',
                        );
                    } catch (e) {
                      setError(String(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {mode === 'open' ? t('Confirm save and close') : t('Confirm removal')}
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
