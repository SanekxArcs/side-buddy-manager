import { t, errorText } from '../lib/i18n';
import { useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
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
import { menuKeys } from './menu-keys';
import { cn } from '../lib/utils';
type Run = (command: Command) => Promise<boolean>;
/** The status pill's own menu: one click on a status sets it. */
export function FolderStatusMenu({
  node,
  state,
  run,
  onManage,
  onClose,
}: {
  node: TreeNode;
  state: State;
  run: Run;
  onManage: () => void;
  onClose: () => void;
}) {
  const item = (id: string, name: string, on: boolean, color?: string) => (
    <button
      key={id}
      type="button"
      role="menuitemradio"
      aria-checked={on}
      className="menu-action"
      onClick={() => {
        onClose();
        if (!on)
          void run({
            type: 'edit',
            id: node.id,
            status: id ? name : '',
            ...(id ? { colorByStatus: node.colorByStatus ?? true } : {}),
          });
      }}
    >
      <span className="grid size-4 flex-none! place-items-center">
        <span
          className="size-2 rounded-full border border-muted-foreground/60"
          style={color ? { backgroundColor: color, borderColor: color } : undefined}
        />
      </span>
      <span>{name}</span>
      {on && <Check aria-hidden="true" className="size-3.5!" />}
    </button>
  );
  return (
    <div role="menu" aria-label={t('Folder status')} onKeyDown={menuKeys}>
      {(state.statuses ?? []).map((status) =>
        item(status.id, status.name, status.name === node.status, COLOR_HEX[status.color]),
      )}
      {item('', t('No status'), !node.status)}
      <div className="my-1 border-t border-border/60" />
      <button
        type="button"
        role="menuitem"
        className="menu-action"
        onClick={() => {
          onClose();
          onManage();
        }}
      >
        <Settings2 />
        <span>{t('Manage statuses')}</span>
      </button>
    </div>
  );
}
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
    <section aria-label={t('Folder status controls')} className="text-xs">
      <div className="menu-field">
        <label htmlFor={'folder-status-' + node.id}>{t('Status')}</label>
        <div className="flex min-w-0 items-center gap-1">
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
              className="compact-select min-w-0 flex-1"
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
            className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={t('Manage statuses')}
            title={t('Manage statuses')}
            onClick={onManage}
          >
            <Settings2 className="size-3.5" />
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
  // Drag and drop: the status being dragged and the gap (0…n) it would land in.
  const [dragging, setDragging] = useState<string>();
  const [gap, setGap] = useState<number>();
  const rows = useRef<HTMLDivElement>(null);
  const statuses = state.statuses ?? [];
  const move = async (command: Extract<Command, { type: 'statusMove' }>) => {
    setBusy(true);
    setError('');
    try {
      if (!(await run(command))) setError('Could not change the status order.');
    } finally {
      setBusy(false);
    }
  };
  const endDrag = () => {
    setDragging(undefined);
    setGap(undefined);
  };
  const drop = () => {
    const from = statuses.findIndex((s) => s.id === dragging);
    if (from >= 0 && gap !== undefined) {
      const to = gap > from ? gap - 1 : gap;
      if (to !== from) void move({ type: 'statusMove', id: dragging!, to });
    }
    endDrag();
  };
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
          'Shared across all folders and workspaces. Drag a status by its handle, or use ↑ / ↓, to set the order shown in folder selectors. Choose a status in a folder’s menu. Colors match Chrome’s group palette; enable Color follows status to also color its folder icon and mapped Chrome groups.',
        )}
      </p>
      <form
        className="space-y-2 rounded-xl bg-card p-3 ring-1 ring-foreground/[0.08]"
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
          <p role="alert" className="text-[11px] text-destructive-text">
            {errorText(error)}
          </p>
        )}
      </form>
      {statuses.length === 0 && (
        <p className="text-[11px] text-muted-foreground">
          {t('No statuses yet. Add your first one above.')}
        </p>
      )}
      <div
        ref={rows}
        className="space-y-1"
        onDragOver={(e) => {
          if (!dragging) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          // The gap is the first row whose middle is below the pointer.
          const items = [
            ...(rows.current?.querySelectorAll<HTMLElement>('[data-status-row]') ?? []),
          ];
          const index = items.findIndex((item) => {
            const r = item.getBoundingClientRect();
            return e.clientY < r.top + r.height / 2;
          });
          setGap(index < 0 ? items.length : index);
        }}
        onDrop={(e) => {
          e.preventDefault();
          drop();
        }}
      >
        {statuses.map((status, index) => {
          const count = state.nodes.filter((n) => n.status === status.name).length;
          return (
            <div
              key={status.id}
              data-status-row
              className={cn(
                'relative min-w-0 rounded-lg bg-card p-2 ring-1 ring-foreground/[0.08] transition-opacity',
                dragging === status.id && 'opacity-40',
              )}
            >
              {dragging && gap === index && <DropLine at="top" />}
              {dragging && gap === statuses.length && index === statuses.length - 1 && (
                <DropLine at="bottom" />
              )}
              <div className="flex min-w-0 items-center gap-1">
                <span
                  draggable={!busy}
                  role="img"
                  aria-label={t('Drag to reorder')}
                  title={t('Drag to reorder')}
                  className="-ml-1 flex h-6 w-4 shrink-0 cursor-grab items-center justify-center text-muted-foreground hover:text-foreground active:cursor-grabbing"
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', status.name);
                    const row = e.currentTarget.closest<HTMLElement>('[data-status-row]');
                    if (row) e.dataTransfer.setDragImage(row, 16, row.offsetHeight / 2);
                    setDragging(status.id);
                  }}
                  onDragEnd={endDrag}
                >
                  <GripVertical className="size-3.5" />
                </span>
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
                    onClick={() => void move({ type: 'statusMove', id: status.id, direction })}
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

/** Where a dragged status will land: a line in the gap above or below a row. */
export function DropLine({ at }: { at: 'top' | 'bottom' }) {
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded-full bg-primary',
        at === 'top' ? '-top-[3px]' : '-bottom-[3px]',
      )}
    />
  );
}
