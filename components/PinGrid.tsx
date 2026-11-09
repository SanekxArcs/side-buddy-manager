import { t } from '../lib/i18n';
import { useState, type ReactNode } from 'react';
import { useDndContext, useDroppable } from '@dnd-kit/core';
import { Grid2X2, Minus, Plus, RotateCcw } from 'lucide-react';
import { pinLayout, gridConfig, type Tile } from '../core/pin-grid';
import { workspace, type State, type TreeNode } from '../core/model';
import type { Command } from '../core/engine';
import { Button } from './ui/button';
import { Switch } from './ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { m } from './motion';
function Cell({
  x,
  y,
  visible,
  keepAspect,
}: {
  x: number;
  y: number;
  visible: boolean;
  keepAspect: boolean;
}) {
  const drop = useDroppable({ id: `pin-cell:${x}:${y}` });
  return (
    <div
      ref={drop.setNodeRef}
      data-pin-cell={`${x}:${y}`}
      className={`${keepAspect ? 'aspect-square' : 'h-12'} min-w-0 rounded-xl border transition-colors duration-150 ${
        visible ? 'border-dashed border-border/60' : 'border-transparent'
      }`}
      style={{ gridColumn: x + 1, gridRow: y + 1 }}
    />
  );
}
export function PinGrid({
  state,
  workspaceId,
  dragging = false,
  draggedId,
  nativeTarget,
  children,
}: {
  state: State;
  workspaceId: string;
  /** A tile is being dragged natively; dnd-kit drags are read from its context. */
  dragging?: boolean;
  draggedId?: string;
  nativeTarget?: string;
  children: ReactNode;
}) {
  const layout = pinLayout(state, workspaceId);
  const { active, over } = useDndContext();
  const draggedTile = active
    ? layout.tiles.get(String(active.data.current?.nodeId ?? active.id))
    : draggedId
      ? layout.tiles.get(draggedId)
      : undefined;
  const cell = String(over?.id ?? nativeTarget ?? '').match(/^pin-cell:(\d+):(\d+)$/);
  const preview =
    draggedTile && cell
      ? {
          ...draggedTile,
          x: Math.min(Number(cell[1]), layout.columns - draggedTile.w),
          y: Number(cell[2]),
        }
      : undefined;
  const placing = dragging || !!active;
  // Empty cells show only while placing a tile; otherwise the grid ends at the last tile.
  const usedRows = Math.max(1, ...[...layout.tiles.values()].map((tile) => tile.y + tile.h));
  const rows = placing
    ? Math.max(layout.totalRows + (draggedTile?.h ?? 1) - 1, (preview?.y ?? 0) + (preview?.h ?? 0))
    : usedRows;
  return (
    <m.div
      layoutScroll
      className="max-h-[40vh] min-h-0 overflow-y-auto overflow-x-hidden p-0.5"
      aria-label={t('Pinned grid')}
    >
      <div
        className="grid w-full gap-1.5"
        style={{ gridTemplateColumns: `repeat(${layout.columns},minmax(0,1fr))` }}
      >
        {Array.from({ length: layout.columns * rows }, (_, i) => (
          <Cell
            key={i}
            x={i % layout.columns}
            y={Math.floor(i / layout.columns)}
            visible={placing}
            keepAspect={layout.keepAspect}
          />
        ))}
        {children}
        {preview && (
          <div
            data-pin-preview
            aria-hidden="true"
            className="pointer-events-none z-20 rounded-xl border-2 border-dashed border-primary bg-primary/15"
            style={{
              gridColumn: `${preview.x + 1} / span ${preview.w}`,
              gridRow: `${preview.y + 1} / span ${preview.h}`,
            }}
          />
        )}
      </div>
    </m.div>
  );
}
export function PinGridSettings({
  node,
  run,
}: {
  node: TreeNode;
  run: (c: Command) => Promise<boolean>;
}) {
  const config = gridConfig(node);
  const [draft, setDraft] = useState(config);
  const [original, setOriginal] = useState(config);
  const [busy, setBusy] = useState(false);
  const changed =
    draft.columns !== original.columns ||
    draft.rows !== original.rows ||
    draft.keepAspect !== original.keepAspect;
  const save = async (next: typeof config) => {
    setBusy(true);
    try {
      if (await run({ type: 'pinGrid', id: node.id, ...next })) setDraft(next);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Popover
      onOpenChange={(open) => {
        if (open) {
          setOriginal(config);
          setDraft(config);
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t('Configure pinned grid')}
          title={t('Configure pinned grid')}
          className="size-6 text-muted-foreground hover:text-foreground"
        >
          <Grid2X2 className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 max-w-[calc(100vw-16px)] space-y-3 p-3 text-xs">
        <p className="font-medium">{t('Pinned grid')}</p>
        <p className="text-[11px] text-muted-foreground">
          {t(
            'Drag tiles to any cell. Right-click a tile to change its size or icon. Extra rows appear when needed.',
          )}
        </p>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(['columns', 'rows'] as const).map((key) => {
              const min = key === 'columns' ? 2 : 1;
              const max = key === 'columns' ? 12 : 24;
              return (
                <div
                  key={key}
                  role="group"
                  aria-label={t(key === 'columns' ? 'Columns' : 'Rows')}
                  className="space-y-1"
                >
                  <p>{t(key === 'columns' ? 'Columns' : 'Rows')}</p>
                  <div className="flex items-center justify-between gap-1 rounded-md border border-input p-0.5">
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      disabled={busy || draft[key] <= min}
                      aria-label={t(key === 'columns' ? 'Decrease columns' : 'Decrease rows')}
                      onClick={() => void save({ ...draft, [key]: draft[key] - 1 })}
                    >
                      <Minus className="size-3.5" />
                    </Button>
                    <output className="min-w-5 text-center tabular-nums" aria-live="polite">
                      {draft[key]}
                    </output>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      disabled={busy || draft[key] >= max}
                      aria-label={t(key === 'columns' ? 'Increase columns' : 'Increase rows')}
                      onClick={() => void save({ ...draft, [key]: draft[key] + 1 })}
                    >
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="space-y-1">
            <label className="flex items-center justify-between gap-2">
              {t('Keep square cells')}
              <Switch
                size="sm"
                checked={draft.keepAspect}
                disabled={busy}
                onCheckedChange={(keepAspect) => void save({ ...draft, keepAspect })}
                aria-label={t('Keep square cells')}
              />
            </label>
            <p className="text-[11px] text-muted-foreground">
              {t('Off: stretch cells across the panel with a fixed height.')}
            </p>
          </div>
          <Button
            size="xs"
            variant="outline"
            className="h-auto w-full py-1.5 whitespace-normal"
            disabled={busy || !changed}
            onClick={() => void save(original)}
          >
            <RotateCcw className="size-3 shrink-0" />
            {t('Restore previous settings')}
          </Button>
          <p className="text-[11px] text-muted-foreground">
            {t(
              'Changes save automatically. Restore returns to the settings from when this menu opened.',
            )}
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
export function PinTileSettings({
  node,
  state,
  run,
}: {
  node: TreeNode;
  state: State;
  run: (c: Command) => Promise<boolean>;
}) {
  const ws = workspace(state, node.id),
    layout = pinLayout(state, ws.id),
    tile = layout.tiles.get(node.id);
  if (!tile) return null;
  const resize = (key: 'w' | 'h', value: number) => {
    const next: Tile = { ...tile, [key]: value };
    next.x = Math.min(next.x, layout.columns - next.w);
    void run({ type: 'pinTile', id: node.id, tile: next });
  };
  return (
    <div className="grid grid-cols-2 gap-2">
      {(['w', 'h'] as const).map((key) => (
        <label key={key} className="min-w-0">
          {key === 'w' ? t('Columns') : t('Rows')}
          <Select value={String(tile[key])} onValueChange={(v) => resize(key, Number(v))}>
            <SelectTrigger
              size="sm"
              aria-label={key === 'w' ? t('Tile columns') : t('Tile rows')}
              className="mt-1 h-7! w-full text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: key === 'w' ? layout.columns : 8 }, (_, i) => (
                <SelectItem key={i} value={String(i + 1)}>
                  {i + 1}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      ))}
    </div>
  );
}
