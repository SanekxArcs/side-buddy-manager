import { useMemo, useState } from 'react';
import { looseTabs } from '../core/tidy';
import type { Command } from '../core/engine';
import type { State } from '../core/model';
import { t } from '../lib/i18n';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

/** Clears every tab and link that sits in no folder, leaving pins and marked entries. */
export function LooseTabs({ state, run }: { state: State; run: (c: Command) => Promise<boolean> }) {
  const [scope, setScope] = useState('__all__');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const workspaces = state.nodes.filter((n) => n.type === 'workspace');
  const found = useMemo(
    () =>
      looseTabs(
        state,
        workspaces.some((w) => w.id === scope) ? scope : undefined,
        // The extension's own page may be open as a tab; it does not close itself.
        location.origin,
      ),
    [state, scope],
  );
  const count = found.remove.length;
  return (
    <section
      aria-label={t('Clear tabs without a folder')}
      className="min-w-0 space-y-2 border-t pt-3 text-xs"
    >
      <h3 className="font-medium">{t('Clear tabs without a folder')}</h3>
      <p className="text-[11px] text-muted-foreground">
        {t(
          'Closes open tabs and removes saved links that are in no folder or subfolder. Pinned tabs, folders and everything in them stay.',
        )}
      </p>
      {workspaces.length > 1 && (
        <Select
          value={scope}
          disabled={busy}
          onValueChange={(value) => {
            setScope(value);
            setConfirm(false);
          }}
        >
          <SelectTrigger aria-label={t('Where to clear')} className="compact-select w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" className="max-h-60">
            <SelectItem value="__all__">{t('All workspaces')}</SelectItem>
            {workspaces.map((n) => (
              <SelectItem key={n.id} value={n.id}>
                <span className="truncate">{n.title}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <p role="status" className="text-[11px]">
        {done > 0 && !count
          ? t('Removed: {0}. Undo in the panel brings the links back.', [done])
          : count
            ? t('Open tabs: {0} · saved links: {1}', [found.open, count - found.open])
            : t('No tabs without a folder.')}
        {found.kept > 0 && (
          <span className="block text-muted-foreground">
            {t('Marked entries that stay: {0} (notes, name, icon, status, favorite, Keep open).', [
              found.kept,
            ])}
          </span>
        )}
      </p>
      {count > 0 && !confirm && (
        <Button size="xs" variant="outline" disabled={busy} onClick={() => setConfirm(true)}>
          {t('Clear {0}…', [count])}
        </Button>
      )}
      {count > 0 && confirm && (
        <div className="space-y-2 rounded border p-2">
          <div className="max-h-40 space-y-0.5 overflow-y-auto text-[11px]">
            {found.remove.map((n) => (
              <p key={n.id} className="truncate" title={n.url}>
                {n.title}
              </p>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {t(
              'Undo brings all of them back as saved links. Forms and page history of closed tabs cannot be restored.',
            )}
          </p>
          <div className="flex flex-wrap gap-1">
            <Button
              size="xs"
              variant="destructive"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const ids = found.remove.map((n) => n.id);
                if (await run({ type: 'bulk', action: 'removeTabs', ids })) setDone(ids.length);
                setConfirm(false);
                setBusy(false);
              }}
            >
              {t('Clear {0}', [count])}
            </Button>
            <Button size="xs" variant="outline" disabled={busy} onClick={() => setConfirm(false)}>
              {t('Cancel')}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
