import { t, errorText } from '../lib/i18n';
import { useState } from 'react';
import { ArrowUp, ArrowDown, Check, Pencil, Plus, Settings2, Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Switch } from './ui/switch';
import {
  COLOR_HEX,
  type Color,
  type State,
  type TreeNode,
  type StatusDefinition,
} from '../core/model';
import type { Command } from '../core/engine';
import { cn } from '../lib/utils';
type Run = (command: Command) => Promise<boolean>;
export function FolderStatusPicker({
  node,
  state,
  run,
  onManage,
}: {
  node: TreeNode;
  state: State;
  run: Run;
  onManage: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <section aria-label={t('Folder status controls')} className="text-[11px]">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <label htmlFor={'folder-status-' + node.id} className="shrink-0 text-muted-foreground">
          {t('Status')}
        </label>
        <div className="flex min-w-0 items-center gap-0.5">
          <Select
            value={state.statuses?.find((status) => status.name === node.status)?.id ?? '__none__'}
            disabled={busy}
            onValueChange={async (value) => {
              setBusy(true);
              try {
                await run({
                  type: 'edit',
                  id: node.id,
                  status:
                    value === '__none__'
                      ? ''
                      : (state.statuses?.find((status) => status.id === value)?.name ?? ''),
                  ...(value !== '__none__' ? { colorByStatus: node.colorByStatus ?? true } : {}),
                });
              } finally {
                setBusy(false);
              }
            }}
          >
            <SelectTrigger
              id={'folder-status-' + node.id}
              aria-label={t('Folder status')}
              className="compact-select min-w-0 max-w-36"
            >
              <SelectValue placeholder={t('No status')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">{t('No status')}</SelectItem>
              {(state.statuses ?? []).map((status) => (
                <SelectItem key={status.id} value={status.id}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: COLOR_HEX[status.color] }}
                    />
                    <span className="truncate">{status.name}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="icon-xs"
            variant="ghost"
            className="text-muted-foreground"
            aria-label={t('Manage statuses')}
            title={t('Manage statuses')}
            onClick={onManage}
          >
            <Settings2 className="size-3" />
          </Button>
        </div>
      </div>
      {node.status && (
        <label className="flex min-h-7 items-center justify-between gap-2 text-muted-foreground">
          {t('Color follows status')}
          <Switch
            size="sm"
            checked={!!node.colorByStatus}
            disabled={busy}
            onCheckedChange={async (value) => {
              setBusy(true);
              try {
                await run({ type: 'edit', id: node.id, colorByStatus: value });
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
      )}
    </section>
  );
}
export function StatusSettings({ state, run }: { state: State; run: Run }) {
  const [editing, setEditing] = useState<string>();
  const [name, setName] = useState(''),
    [color, setColor] = useState<Color>('blue'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [deleting, setDeleting] = useState<string>();
  const statuses = state.statuses ?? [];
  const reset = () => {
    setEditing(undefined);
    setName('');
    setColor('blue');
    setError('');
  };
  const edit = (status: StatusDefinition) => {
    setEditing(status.id);
    setName(status.name);
    setColor(status.color);
    setError('');
    setDeleting(undefined);
  };
  return (
    <section aria-label={t('Status management')} className="space-y-3 text-xs">
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {t(
          'Shared across all folders and workspaces. Use ↑ / ↓ to set the order shown in folder selectors. Choose a status in a folder’s menu. Colors match Chrome’s group palette; enable Color follows status to also color its folder icon and mapped Chrome groups.',
        )}
      </p>
      <form
        className="space-y-2 rounded-lg border p-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const value = name.trim();
          if (!value) return;
          if (
            statuses.some(
              (s) => s.id !== editing && s.name.toLocaleLowerCase() === value.toLocaleLowerCase(),
            )
          ) {
            setError('A status with this name already exists.');
            return;
          }
          setBusy(true);
          setError('');
          try {
            if (await run({ type: 'statusUpsert', id: editing, name: value, color })) reset();
            else setError('Could not save the status. Try again.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block space-y-1">
          {editing ? t('Rename status') : t('New status')}
          <Input
            aria-label={t('Status name')}
            className="h-7 text-xs!"
            placeholder={t('For review')}
            value={name}
            maxLength={40}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            required
          />
        </label>
        <div role="group" aria-label={t('Status color')} className="flex flex-wrap gap-1">
          {(Object.keys(COLOR_HEX) as Color[]).map((value) => (
            <button
              key={value}
              type="button"
              title={t(value)}
              aria-label={t('Status color {0}', [t(value)])}
              aria-pressed={color === value}
              disabled={busy}
              onClick={() => setColor(value)}
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-md border',
                color === value ? 'border-primary ring-1 ring-primary/50' : 'border-transparent',
              )}
            >
              <span
                className="flex size-4 items-center justify-center rounded-full"
                style={{ backgroundColor: COLOR_HEX[value] }}
              >
                {color === value && (
                  <Check className="size-3 text-black drop-shadow-[0_0_1px_white]" />
                )}
              </span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button type="submit" size="xs" disabled={busy || !name.trim()}>
            <Plus className="size-3" />
            {editing ? t('Save status') : t('Add status')}
          </Button>
          {editing && (
            <Button type="button" variant="ghost" size="xs" onClick={reset}>
              {t('Cancel edit')}
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-[11px] text-destructive">
            {errorText(error)}
          </p>
        )}
      </form>
      {statuses.length === 0 && (
        <p className="text-[11px] text-muted-foreground">
          {t('No statuses yet. Add your first one above.')}
        </p>
      )}
      <div className="space-y-1">
        {statuses.map((status, index) => {
          const count = state.nodes.filter((n) => n.status === status.name).length;
          return (
            <div key={status.id} className="min-w-0 rounded-lg border p-2">
              <div className="flex min-w-0 items-center gap-1">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: COLOR_HEX[status.color] }}
                />
                <button
                  title={t('{0} · {1} used', [status.name, count])}
                  className="min-w-0 flex-1 text-left text-[11px] font-medium hover:text-primary"
                  onClick={() => edit(status)}
                >
                  <span className="block truncate">{status.name}</span>
                  <span className="block text-[10px] font-normal text-muted-foreground">
                    {count} {t(' used')}
                  </span>
                </button>
                {(['up', 'down'] as const).map((direction) => (
                  <Button
                    key={direction}
                    variant="ghost"
                    size="icon-xs"
                    className="size-5 shrink-0"
                    title={direction === 'up' ? t('Move up') : t('Move down')}
                    aria-label={
                      direction === 'up'
                        ? t('Move status {0} up', [status.name])
                        : t('Move status {0} down', [status.name])
                    }
                    disabled={
                      busy || (direction === 'up' ? index === 0 : index === statuses.length - 1)
                    }
                    onClick={async () => {
                      setBusy(true);
                      setError('');
                      try {
                        if (!(await run({ type: 'statusMove', id: status.id, direction })))
                          setError('Could not change the status order.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {direction === 'up' ? (
                      <ArrowUp className="size-3" />
                    ) : (
                      <ArrowDown className="size-3" />
                    )}
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="size-5 shrink-0"
                  aria-label={t('Edit status {0}', [status.name])}
                  disabled={busy}
                  onClick={() => edit(status)}
                >
                  <Pencil className="size-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="size-5 shrink-0"
                  aria-label={t('Delete status {0}', [status.name])}
                  disabled={busy}
                  onClick={() => setDeleting(deleting === status.id ? undefined : status.id)}
                >
                  <Trash2 className="size-3" />
                </Button>
              </div>
              {deleting === status.id && (
                <div className="mt-2 space-y-2 border-t pt-2 text-[10px] text-muted-foreground">
                  <p>
                    {t(
                      'Delete “{0}”? It will be cleared from {1} current items and saved snapshots. Folders and tabs stay.',
                      [status.name, count],
                    )}
                  </p>
                  <div className="flex gap-1">
                    <Button
                      variant="destructive"
                      size="xs"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          if (await run({ type: 'statusDelete', id: status.id })) {
                            setDeleting(undefined);
                            if (editing === status.id) reset();
                          }
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {t('Delete status')}
                    </Button>
                    <Button variant="ghost" size="xs" onClick={() => setDeleting(undefined)}>
                      {t('Cancel')}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
