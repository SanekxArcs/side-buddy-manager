import { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  GripVertical,
  Merge,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { t, errorText } from '../lib/i18n';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Switch } from './ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { COLOR_HEX, INBOX, children, type Color, type State, type TreeNode } from '../core/model';
import { treeIndex } from '../core/tree-index';
import type { Command } from '../core/engine';
import { DropLine } from './StatusSettings';
import { cn } from '../lib/utils';

type Run = (command: Command) => Promise<boolean>;
const LAST_USED = '__last__';
const DELETE = '__delete__';

/** Folders, saved tabs and open tabs in each workspace. */
function useCounts(state: State) {
  return useMemo(() => {
    const index = treeIndex(state);
    const counts = new Map<string, { folders: number; tabs: number; open: number }>();
    for (const n of state.nodes) {
      if (n.type === 'workspace') continue;
      const id = index.workspace.get(n.id);
      if (!id) continue;
      const c = counts.get(id) ?? { folders: 0, tabs: 0, open: 0 };
      if (n.type === 'folder') c.folders++;
      else {
        c.tabs++;
        if (index.bindings.has(n.id)) c.open++;
      }
      counts.set(id, c);
    }
    return counts;
  }, [state]);
}

function ColorPicker({
  value,
  onChange,
  disabled,
}: {
  value: Color;
  onChange: (color: Color) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={t('Workspace color')} className="flex flex-wrap gap-1">
      {(Object.keys(COLOR_HEX) as Color[]).map((color) => (
        <button
          key={color}
          type="button"
          title={t(color)}
          aria-label={t('Workspace color {0}', [t(color)])}
          aria-pressed={value === color}
          disabled={disabled}
          onClick={() => onChange(color)}
          className={cn(
            'flex size-6 shrink-0 items-center justify-center rounded-md border',
            value === color ? 'border-primary ring-1 ring-primary/50' : 'border-transparent',
          )}
        >
          <span
            className="flex size-4 items-center justify-center rounded-full"
            style={{ backgroundColor: COLOR_HEX[color] }}
          >
            {value === color && <Check className="size-3 text-black drop-shadow-[0_0_1px_white]" />}
          </span>
        </button>
      ))}
    </div>
  );
}

function Toggle({
  id,
  label,
  summary,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  summary: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="settings-row space-y-1">
      <div className="setting-line">
        <label htmlFor={id} className="text-xs leading-tight font-medium">
          {label}
        </label>
        <Switch
          id={id}
          size="sm"
          checked={checked}
          disabled={disabled}
          onCheckedChange={onChange}
        />
      </div>
      <p className="text-2xs leading-snug text-muted-foreground">{summary}</p>
    </div>
  );
}

/**
 * Settings → Workspaces: where the panel opens, where new tabs land, and the list of
 * workspaces to add, rename, reorder, merge and delete. Inbox is the main workspace and
 * always stays, so removing every other one leaves a single shared workspace.
 */
export function WorkspaceSettings({
  state,
  run,
  activeWorkspace,
  onOpen,
}: {
  state: State;
  run: Run;
  activeWorkspace: string;
  /** Shows a workspace in the panel and closes settings; absent when settings are a tab. */
  onOpen?: (id: string) => void;
}) {
  const workspaces = children(state, null);
  const counts = useCounts(state);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [color, setColor] = useState<Color>('blue');
  const [editing, setEditing] = useState<string>();
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState<Color>('blue');
  const [removing, setRemoving] = useState<string>();
  const [moveTo, setMoveTo] = useState<string>(INBOX);
  const [mergeAll, setMergeAll] = useState(false);
  const [dragging, setDragging] = useState<string>();
  const [gap, setGap] = useState<number>();
  const rows = useRef<HTMLDivElement>(null);
  const main = workspaces.find((n) => n.id === INBOX);
  const others = workspaces.filter((n) => n.id !== INBOX);
  const start = workspaces.some((n) => n.id === state.startWorkspace)
    ? state.startWorkspace!
    : LAST_USED;

  const act = async (command: Command) => {
    setBusy(true);
    setError('');
    try {
      return await run(command);
    } finally {
      setBusy(false);
    }
  };
  const counted = (n: TreeNode) => {
    const c = counts.get(n.id) ?? { folders: 0, tabs: 0, open: 0 };
    return t('{0} folders · {1} tabs · {2} open', [c.folders, c.tabs, c.open]);
  };
  const endDrag = () => {
    setDragging(undefined);
    setGap(undefined);
  };
  const drop = () => {
    const from = workspaces.findIndex((n) => n.id === dragging);
    if (from >= 0 && gap !== undefined) {
      const to = gap > from ? gap - 1 : gap;
      if (to !== from) void act({ type: 'reorderWorkspace', id: dragging!, to });
    }
    endDrag();
  };
  const startRemove = (n: TreeNode) => {
    setEditing(undefined);
    setMergeAll(false);
    setRemoving(removing === n.id ? undefined : n.id);
    setMoveTo(INBOX);
  };

  return (
    <section aria-label={t('Workspace management')} className="space-y-3 text-xs">
      <p className="text-2xs leading-relaxed text-muted-foreground">
        {t(
          'A workspace is a separate set of folders, saved links and pinned tabs. {0} is the main workspace: it always stays, and a deleted workspace can hand everything over to it.',
          [main?.title ?? 'Inbox'],
        )}
      </p>

      <div className="settings-card">
        <div className="settings-row space-y-1">
          <div className="setting-line">
            <label htmlFor="settings-start-workspace" className="text-xs font-medium">
              {t('Open the panel in')}
            </label>
            <Select
              value={start}
              disabled={busy}
              onValueChange={(value) =>
                void act({
                  type: 'preferences',
                  startWorkspace: value === LAST_USED ? '' : value,
                })
              }
            >
              <SelectTrigger
                id="settings-start-workspace"
                aria-label={t('Open the panel in')}
                className="compact-select w-40 max-w-full min-w-0"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={LAST_USED}>{t('The last used workspace')}</SelectItem>
                {workspaces.map((n) => (
                  <SelectItem key={n.id} value={n.id}>
                    {n.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-2xs leading-snug text-muted-foreground">
            {t(
              'The panel remembers the workspace you used last, or always opens the one you choose here.',
            )}
          </p>
        </div>
        <Toggle
          id="settings-new-tabs-current"
          label={t('New tabs join the current workspace')}
          summary={t(
            'A new tab opened outside any folder lands in the workspace shown in the panel. Off: it always lands in {0}.',
            [main?.title ?? 'Inbox'],
          )}
          checked={state.newTabsToCurrent !== false}
          disabled={busy}
          onChange={(value) => void act({ type: 'preferences', newTabsToCurrent: value })}
        />
        <Toggle
          id="settings-follow-workspaces"
          label={t('Follow the active tab to other workspaces')}
          summary={t(
            'On: switching to a Chrome tab saved in another workspace opens that workspace in the panel. Off: the panel stays in the workspace you chose.',
          )}
          checked={!!state.followAcrossWorkspaces}
          disabled={busy}
          onChange={(value) => void act({ type: 'preferences', followAcrossWorkspaces: value })}
        />
      </div>

      <form
        className="space-y-2 rounded-xl bg-card p-3 ring-1 ring-foreground/[0.08]"
        onSubmit={async (e) => {
          e.preventDefault();
          const title = name.trim();
          if (!title) return;
          if (await act({ type: 'create', kind: 'workspace', title, color })) {
            setName('');
            setColor('blue');
          } else setError('Could not create the workspace. Try again.');
        }}
      >
        <label className="block space-y-1">
          {t('New workspace')}
          <Input
            aria-label={t('Workspace name')}
            className="h-7 text-xs!"
            placeholder={t('Work')}
            value={name}
            maxLength={500}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <ColorPicker value={color} onChange={setColor} disabled={busy} />
        <Button type="submit" size="xs" disabled={busy || !name.trim()}>
          <Plus className="size-3" />
          {t('Add workspace')}
        </Button>
      </form>

      {error && (
        <p role="alert" className="text-2xs text-destructive-text">
          {errorText(error)}
        </p>
      )}

      <div
        ref={rows}
        className="space-y-1"
        aria-label={t('Workspaces')}
        role="list"
        onDragOver={(e) => {
          if (!dragging) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          const items = [
            ...(rows.current?.querySelectorAll<HTMLElement>('[data-workspace-row]') ?? []),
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
        {workspaces.map((n, index) => {
          const c = counts.get(n.id);
          const empty = !c || c.folders + c.tabs === 0;
          const targets = workspaces.filter((x) => x.id !== n.id);
          return (
            <div
              key={n.id}
              role="listitem"
              data-workspace-row
              className={cn(
                'relative min-w-0 rounded-lg bg-card p-2 ring-1 ring-foreground/[0.08] transition-opacity',
                dragging === n.id && 'opacity-40',
              )}
            >
              {dragging && gap === index && <DropLine at="top" />}
              {dragging && gap === workspaces.length && index === workspaces.length - 1 && (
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
                    e.dataTransfer.setData('text/plain', n.title);
                    const row = e.currentTarget.closest<HTMLElement>('[data-workspace-row]');
                    if (row) e.dataTransfer.setDragImage(row, 16, row.offsetHeight / 2);
                    setDragging(n.id);
                  }}
                  onDragEnd={endDrag}
                >
                  <GripVertical className="size-3.5" />
                </span>
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: COLOR_HEX[n.color] }}
                />
                <div className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1 text-2xs font-medium">
                    <span className="truncate">{n.title}</span>
                    {n.id === INBOX && (
                      <span className="shrink-0 rounded bg-muted px-1 text-[9px] font-normal text-muted-foreground">
                        {t('Main')}
                      </span>
                    )}
                    {n.id === activeWorkspace && (
                      <span className="shrink-0 rounded bg-primary/15 px-1 text-[9px] font-normal text-foreground">
                        {t('Current')}
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-[10px] text-muted-foreground">
                    {counted(n)}
                  </span>
                </div>
                {(['up', 'down'] as const).map((direction) => (
                  <Button
                    key={direction}
                    variant="ghost"
                    size="icon-xs"
                    className="size-5 shrink-0"
                    title={direction === 'up' ? t('Move up') : t('Move down')}
                    aria-label={
                      direction === 'up'
                        ? t('Move workspace {0} up', [n.title])
                        : t('Move workspace {0} down', [n.title])
                    }
                    disabled={
                      busy || (direction === 'up' ? index === 0 : index === workspaces.length - 1)
                    }
                    onClick={() =>
                      void act({
                        type: 'reorderWorkspace',
                        id: n.id,
                        to: index + (direction === 'up' ? -1 : 1),
                      })
                    }
                  >
                    {direction === 'up' ? (
                      <ArrowUp className="size-3" />
                    ) : (
                      <ArrowDown className="size-3" />
                    )}
                  </Button>
                ))}
                {onOpen && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className="size-5 shrink-0"
                    title={t('Show in the panel')}
                    aria-label={t('Show workspace {0} in the panel', [n.title])}
                    onClick={() => onOpen(n.id)}
                  >
                    <ArrowRight className="size-3" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="size-5 shrink-0"
                  title={t('Rename')}
                  aria-label={t('Edit workspace {0}', [n.title])}
                  disabled={busy}
                  onClick={() => {
                    setRemoving(undefined);
                    setEditing(editing === n.id ? undefined : n.id);
                    setEditName(n.title);
                    setEditColor(n.color);
                  }}
                >
                  <Pencil className="size-3" />
                </Button>
                {n.id !== INBOX && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className="size-5 shrink-0"
                    title={t('Delete or merge')}
                    aria-label={t('Delete or merge workspace {0}', [n.title])}
                    disabled={busy}
                    onClick={() => startRemove(n)}
                  >
                    <Trash2 className="size-3" />
                  </Button>
                )}
              </div>

              {editing === n.id && (
                <form
                  className="mt-2 space-y-2 border-t pt-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const title = editName.trim();
                    if (!title) return;
                    if (await act({ type: 'edit', id: n.id, title, color: editColor }))
                      setEditing(undefined);
                  }}
                >
                  <Input
                    aria-label={t('Workspace name')}
                    className="h-7 text-xs!"
                    value={editName}
                    maxLength={500}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                  <ColorPicker value={editColor} onChange={setEditColor} disabled={busy} />
                  <div className="flex gap-1">
                    <Button type="submit" size="xs" disabled={busy || !editName.trim()}>
                      {t('Save')}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => setEditing(undefined)}
                    >
                      {t('Cancel')}
                    </Button>
                  </div>
                </form>
              )}

              {removing === n.id && (
                <div className="mt-2 space-y-2 border-t pt-2 text-2xs">
                  {empty ? (
                    <p className="text-muted-foreground">{t('This workspace is empty.')}</p>
                  ) : (
                    <>
                      <p className="text-muted-foreground">
                        {t('Where should its folders and tabs go?')}
                      </p>
                      <Select value={moveTo} onValueChange={setMoveTo} disabled={busy}>
                        <SelectTrigger
                          aria-label={t('Move its folders and tabs to')}
                          className="compact-select w-full"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {targets.map((x) => (
                            <SelectItem key={x.id} value={x.id}>
                              {t('Merge into {0}', [x.title])}
                            </SelectItem>
                          ))}
                          <SelectItem value={DELETE}>{t('Delete them too')}</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-[10px] text-muted-foreground">
                        {moveTo !== DELETE
                          ? t('Everything moves over, open tabs stay open. Undo puts it back.')
                          : t(
                              'Open tabs inside close; saved links go to Recently removed. Undo restores the tree, but closed Chrome tabs stay closed.',
                            )}
                      </p>
                    </>
                  )}
                  <div className="flex flex-wrap gap-1">
                    <Button
                      variant={moveTo !== DELETE && !empty ? 'default' : 'destructive'}
                      size="xs"
                      disabled={busy}
                      onClick={async () => {
                        const into = empty || moveTo === DELETE ? undefined : moveTo;
                        if (
                          await act({
                            type: 'removeWorkspaces',
                            ids: [n.id],
                            ...(into ? { moveTo: into } : {}),
                          })
                        )
                          setRemoving(undefined);
                      }}
                    >
                      {empty || moveTo === DELETE ? (
                        <Trash2 className="size-3" />
                      ) : (
                        <Merge className="size-3" />
                      )}
                      {empty || moveTo === DELETE ? t('Delete workspace') : t('Merge and delete')}
                    </Button>
                    <Button variant="ghost" size="xs" onClick={() => setRemoving(undefined)}>
                      {t('Cancel')}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {others.length > 0 && (
        <div className="settings-card">
          <div className="settings-row space-y-2">
            <div className="space-y-1">
              <h3 className="text-xs font-medium">{t('Keep a single workspace')}</h3>
              <p className="text-2xs leading-snug text-muted-foreground">
                {t(
                  'Merges every other workspace into {0}. Folders, saved links and open tabs move there; nothing is deleted, and Undo puts the workspaces back.',
                  [main?.title ?? 'Inbox'],
                )}
              </p>
            </div>
            {mergeAll ? (
              <div className="flex flex-wrap gap-1">
                <Button
                  size="xs"
                  variant="destructive"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await act({
                        type: 'removeWorkspaces',
                        ids: others.map((n) => n.id),
                        moveTo: INBOX,
                      })
                    )
                      setMergeAll(false);
                  }}
                >
                  <Merge className="size-3" />
                  {t('Merge {0} workspaces', [others.length])}
                </Button>
                <Button variant="ghost" size="xs" onClick={() => setMergeAll(false)}>
                  {t('Cancel')}
                </Button>
              </div>
            ) : (
              <Button
                size="xs"
                variant="outline"
                className="h-auto min-h-6 max-w-full py-0.5 whitespace-normal"
                disabled={busy}
                onClick={() => {
                  setRemoving(undefined);
                  setMergeAll(true);
                }}
              >
                <Merge className="size-3" />
                {t('Merge all into {0}', [main?.title ?? 'Inbox'])}
              </Button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
