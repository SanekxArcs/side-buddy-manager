import { t } from '../lib/i18n';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useDndContext, useDroppable } from '@dnd-kit/core';
import { Grid2X2, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { arrangeTiles, pinLayout, gridConfig, type Tile } from '../core/pin-grid';
import { workspace, type State, type TreeNode } from '../core/model';
import type { Command } from '../core/engine';
import { Button } from './ui/button';
import { Switch } from './ui/switch';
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
      className={`${keepAspect ? 'aspect-square' : 'h-12'} min-w-0 rounded-[var(--pin-radius,0.75rem)] border transition-colors duration-150 ${
        visible ? 'border-dashed border-border/60' : 'border-transparent'
      }`}
      style={{ gridColumn: x + 1, gridRow: y + 1 }}
    />
  );
}
/** What the grid tells its tiles: where to show them right now, and edit-mode actions. */
type PinGridContextValue = {
  /** Positions while a tile is dragged or resized: the target and what trades places with it. */
  arranged?: Map<string, Tile>;
  editing: boolean;
  columns: number;
  startResize: (id: string, tile: Tile) => void;
  resizeTo: (tile: Tile) => void;
  endResize: (commit: boolean) => void;
  /** Resizes in one step, for the keyboard. */
  place: (id: string, tile: Tile) => void;
  unpin?: (id: string) => void;
};
const PinGridContext = createContext<PinGridContextValue | null>(null);

/** The cell size and gap of the grid a tile sits in, read from the rendered cells. */
function gridMetrics(element: HTMLElement) {
  const grid = element.closest<HTMLElement>('[data-pin-grid]');
  const cell = grid?.querySelector<HTMLElement>('[data-pin-cell]');
  if (!grid || !cell) return;
  const style = getComputedStyle(grid);
  return {
    rect: grid.getBoundingClientRect(),
    cell: cell.getBoundingClientRect(),
    gapX: parseFloat(style.columnGap) || 0,
    gapY: parseFloat(style.rowGap) || 0,
  };
}

const RESIZE_KEYS: Record<string, [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
};

/**
 * Where a grid tile is drawn and its edit-mode controls. Tiles inside an opened folder
 * are not on the grid and get neither.
 */
export function useGridTile(id: string, tile: Tile, title: string, disabled?: boolean) {
  const grid = useContext(PinGridContext);
  if (!grid || disabled) return { tile, editing: false, handles: null };
  const shown = grid.arranged?.get(id) ?? tile;
  const handles = grid.editing ? (
    <>
      {grid.unpin && (
        <button
          type="button"
          data-pin-unpin
          className="absolute -top-0.5 -left-0.5 z-30 flex size-4 items-center justify-center rounded-full border border-border bg-popover text-muted-foreground shadow-sm transition-[color,background-color,opacity] hover:bg-destructive hover:text-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={t('Unpin {0}', [title])}
          title={t('Unpin')}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            grid.unpin!(id);
          }}
        >
          <X className="size-2.5" />
        </button>
      )}
      <button
        type="button"
        data-pin-resize
        className="absolute -right-0.5 -bottom-0.5 z-30 flex size-4 cursor-nwse-resize touch-none items-end justify-end rounded-br-[var(--pin-radius,0.75rem)] p-0.5 transition-opacity text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        aria-label={t('Resize {0}', [title])}
        title={t('Drag to resize · arrow keys change size')}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          e.preventDefault();
          const metrics = gridMetrics(e.currentTarget);
          if (!metrics) return;
          const { rect, cell, gapX, gapY } = metrics;
          const stepX = cell.width + gapX,
            stepY = cell.height + gapY;
          const left = rect.left + tile.x * stepX,
            top = rect.top + tile.y * stepY;
          const handle = e.currentTarget;
          handle.setPointerCapture(e.pointerId);
          grid.startResize(id, tile);
          const move = (event: PointerEvent) => {
            const w = Math.round((event.clientX - left + gapX) / stepX),
              h = Math.round((event.clientY - top + gapY) / stepY);
            grid.resizeTo({
              ...tile,
              w: Math.max(1, Math.min(w, grid.columns - tile.x)),
              h: Math.max(1, Math.min(h, 8)),
            });
          };
          const stop = (event: PointerEvent) => {
            handle.removeEventListener('pointermove', move);
            handle.removeEventListener('pointerup', stop);
            handle.removeEventListener('pointercancel', stop);
            grid.endResize(event.type === 'pointerup');
          };
          handle.addEventListener('pointermove', move);
          handle.addEventListener('pointerup', stop);
          handle.addEventListener('pointercancel', stop);
        }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          const step = RESIZE_KEYS[e.key];
          if (!step) return;
          e.preventDefault();
          e.stopPropagation();
          // From the pending layout, so presses faster than a save still add up.
          const w = Math.max(1, Math.min(shown.w + step[0], grid.columns - shown.x)),
            h = Math.max(1, Math.min(shown.h + step[1], 8));
          if (w !== shown.w || h !== shown.h) grid.place(id, { ...shown, w, h });
        }}
      >
        <svg viewBox="0 0 8 8" className="size-2" aria-hidden="true">
          <path
            d="M7 1v6H1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </>
  ) : null;
  return { tile: shown, editing: grid.editing, handles };
}

export function PinGrid({
  state,
  workspaceId,
  dragging = false,
  draggedId,
  nativeTarget,
  editing = false,
  pending,
  onPlace,
  onUnpin,
  children,
}: {
  state: State;
  workspaceId: string;
  /** A tile is being dragged natively; dnd-kit drags are read from its context. */
  dragging?: boolean;
  draggedId?: string;
  nativeTarget?: string;
  /** Edit mode: cells always show, tiles get resize and unpin handles. */
  editing?: boolean;
  /** A dropped or resized layout on its way to being saved; shown instead of the old one. */
  pending?: Map<string, Tile>;
  onPlace: (id: string, tile: Tile) => Promise<unknown>;
  onUnpin?: (id: string) => void;
  children: ReactNode;
}) {
  const layout = pinLayout(state, workspaceId);
  const { active, over } = useDndContext();
  // Narrow cells (many columns in a narrow panel): smaller corners, and the edit handles
  // show only on the tile being pointed at or focused, so they do not cover neighbours.
  const gridRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measure = () => {
      const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
      const cell = (grid.clientWidth - gap * (layout.columns - 1)) / layout.columns;
      setCompact(cell > 0 && (cell < 40 || layout.columns >= 10));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [layout.columns]);
  const [resizing, setResizingState] = useState<{ id: string; tile: Tile; saving?: boolean }>();
  // Pointer handlers outlive the render that started them; they read the latest value here.
  const resizingRef = useRef(resizing);
  const setResizing = (next: typeof resizing) => {
    resizingRef.current = next;
    setResizingState(next);
  };
  // A tile that leaves the grid mid-resize (unpinned, closed, moved), or edit mode ending,
  // removes the handle and its pointer handlers, so nothing would end the resize: end it here.
  const resizeGone =
    !!resizing && (!layout.tiles.has(resizing.id) || (!editing && !resizing.saving));
  useEffect(() => {
    if (resizeGone) setResizing(undefined);
  }, [resizeGone]);
  const draggedKey = active ? String(active.data.current?.nodeId ?? active.id) : draggedId;
  const draggedTile = draggedKey ? layout.tiles.get(draggedKey) : undefined;
  // A tree row dragged over the grid: it would be pinned as a 1×1 tile in that cell.
  const moving = draggedTile ?? (draggedKey ? { x: 0, y: 0, w: 1, h: 1 } : undefined);
  const cell = String(over?.id ?? nativeTarget ?? '').match(/^pin-cell:(\d+):(\d+)$/);
  const preview = resizing
    ? resizing.tile
    : moving && cell
      ? {
          ...moving,
          x: Math.min(Number(cell[1]), layout.columns - moving.w),
          y: Number(cell[2]),
        }
      : undefined;
  const movingId = resizing?.id ?? draggedKey;
  // Tiles move live: the dragged tile to its target, what it lands on to where it came from.
  const arranged =
    preview && movingId && layout.tiles.has(movingId)
      ? arrangeTiles(layout.tiles, layout.columns, movingId, preview)
      : pending;
  const placing = dragging || !!active || editing || !!resizing;
  // Empty cells show only while placing a tile; otherwise the grid ends at the last tile.
  const bottom = (tiles: Iterable<Tile>) => Math.max(1, ...[...tiles].map((t) => t.y + t.h));
  const usedRows = bottom(layout.tiles.values());
  const rows = placing
    ? Math.max(
        layout.totalRows + (draggedTile?.h ?? 1) - 1,
        arranged ? bottom(arranged.values()) : 0,
      )
    : usedRows;
  const context: PinGridContextValue = {
    arranged,
    editing,
    columns: layout.columns,
    startResize: (id, tile) => setResizing({ id, tile }),
    resizeTo: (tile) => {
      const r = resizingRef.current;
      if (r && !r.saving && (r.tile.w !== tile.w || r.tile.h !== tile.h))
        setResizing({ ...r, tile });
    },
    endResize: (commit) => {
      const r = resizingRef.current;
      const original = r && layout.tiles.get(r.id);
      if (!commit || !r || !original || (original.w === r.tile.w && original.h === r.tile.h)) {
        setResizing(undefined);
        return;
      }
      // Keep the new size on screen until the saved layout arrives.
      setResizing({ ...r, saving: true });
      void onPlace(r.id, r.tile).finally(() => setResizing(undefined));
    },
    place: (id, tile) => void onPlace(id, tile),
    unpin: onUnpin,
  };
  return (
    <PinGridContext.Provider value={context}>
      <m.div
        layoutScroll
        className="max-h-[40vh] min-h-0 overflow-y-auto overflow-x-hidden p-1"
        aria-label={t('Pinned grid')}
      >
        <div
          ref={gridRef}
          data-pin-grid
          data-editing={editing || undefined}
          data-compact={compact || undefined}
          className="grid w-full gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${layout.columns},minmax(0,1fr))`,
            // On a wide panel square tiles stop growing: the icon inside them does not grow either.
            maxWidth: layout.keepAspect ? `${layout.columns * 4.25}rem` : undefined,
            ['--pin-radius' as string]: compact ? '0.375rem' : undefined,
          }}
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
              className="pointer-events-none z-20 rounded-[var(--pin-radius,0.75rem)] border-2 border-dashed border-primary bg-primary/15"
              style={{
                gridColumn: `${preview.x + 1} / span ${preview.w}`,
                gridRow: `${preview.y + 1} / span ${preview.h}`,
              }}
            />
          )}
        </div>
      </m.div>
    </PinGridContext.Provider>
  );
}

/** Columns, rows and cell shape, edited in place while the pinned grid is in edit mode. */
export function PinGridToolbar({
  node,
  run,
  busy,
}: {
  node: TreeNode;
  run: (c: Command) => Promise<boolean>;
  busy?: boolean;
}) {
  const config = gridConfig(node);
  const save = (next: Partial<typeof config>) =>
    void run({ type: 'pinGrid', id: node.id, ...config, ...next });
  const stepper = (key: 'columns' | 'rows', min: number, max: number) => {
    const label = key === 'columns' ? t('Columns') : t('Rows');
    return (
      <div role="group" aria-label={label} className="flex items-center gap-0.5">
        <span className="pr-0.5 text-muted-foreground">{label}</span>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          className="size-6 disabled:opacity-30"
          disabled={busy || config[key] <= min}
          aria-label={t(key === 'columns' ? 'Decrease columns' : 'Decrease rows')}
          onClick={() => save({ [key]: config[key] - 1 })}
        >
          <Minus className="size-3.5" />
        </Button>
        <output className="min-w-4 text-center tabular-nums" aria-live="polite">
          {config[key]}
        </output>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          className="size-6 disabled:opacity-30"
          disabled={busy || config[key] >= max}
          aria-label={t(key === 'columns' ? 'Increase columns' : 'Increase rows')}
          onClick={() => save({ [key]: config[key] + 1 })}
        >
          <Plus className="size-3.5" />
        </Button>
      </div>
    );
  };
  return (
    <div
      role="toolbar"
      aria-label={t('Pinned grid layout')}
      className="mx-1 mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted/60 px-2 py-1 text-xs"
    >
      {stepper('columns', 2, 12)}
      {stepper('rows', 1, 24)}
      <label className="flex items-center gap-1.5 text-muted-foreground">
        {t('Square')}
        <Switch
          size="sm"
          checked={config.keepAspect}
          disabled={busy}
          onCheckedChange={(keepAspect) => save({ keepAspect })}
          aria-label={t('Keep square cells')}
        />
      </label>
      <p className="w-full text-2xs text-muted-foreground">
        <span className="pin-hint-wide">
          {t('Drag a tile onto another to swap them. Drag the corner to resize.')}
        </span>
        {/* Small cells hide the handles until a tile is hovered. */}
        <span className="pin-hint-compact">
          {t('Drag a tile onto another to swap them. Hover a tile to unpin or resize it.')}
        </span>
      </p>
    </div>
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
          {t('Drag tiles to any cell. Right-click a tile to change its size or icon.')}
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
  busy,
}: {
  node: TreeNode;
  state: State;
  run: (c: Command) => Promise<boolean>;
  busy?: boolean;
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
      {(['w', 'h'] as const).map((key) => {
        const max = key === 'w' ? layout.columns : 8;
        return (
          <div
            key={key}
            role="group"
            aria-label={key === 'w' ? t('Tile columns') : t('Tile rows')}
            className="min-w-0 space-y-1"
          >
            <p>{key === 'w' ? t('Columns') : t('Rows')}</p>
            <div className="flex items-center justify-between gap-1 rounded-md border border-input p-0.5">
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                disabled={busy || tile[key] <= 1}
                aria-label={t(key === 'w' ? 'Decrease columns' : 'Decrease rows')}
                onClick={() => resize(key, tile[key] - 1)}
              >
                <Minus className="size-3.5" />
              </Button>
              <output className="min-w-5 text-center tabular-nums" aria-live="polite">
                {tile[key]}
              </output>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                disabled={busy || tile[key] >= max}
                aria-label={t(key === 'w' ? 'Increase columns' : 'Increase rows')}
                onClick={() => resize(key, tile[key] + 1)}
              >
                <Plus className="size-3.5" />
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
