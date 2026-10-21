import { useState, type ReactNode } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Grid2X2 } from 'lucide-react';
import { pinLayout, gridConfig, type Tile } from '../core/pin-grid';
import { workspace, type State, type TreeNode } from '../core/model';
import type { Command } from '../core/engine';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
function Cell({ x, y }: { x: number; y: number }) {
  const drop = useDroppable({ id: `pin-cell:${x}:${y}` });
  return (
    <div
      ref={drop.setNodeRef}
      data-pin-cell={`${x}:${y}`}
      className={`aspect-square min-w-0 rounded-lg border border-dashed ${drop.isOver ? 'border-primary bg-primary/20' : 'border-border/25 bg-muted/10'}`}
      style={{ gridColumn: x + 1, gridRow: y + 1 }}
    />
  );
}
export function PinGrid({
  state,
  workspaceId,
  children,
}: {
  state: State;
  workspaceId: string;
  children: ReactNode;
}) {
  const layout = pinLayout(state, workspaceId);
  return (
    <div
      className="max-h-[40vh] min-h-0 overflow-y-auto overflow-x-hidden p-0.5"
      aria-label="Pinned grid"
    >
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${layout.columns},minmax(0,1fr))` }}
      >
        {Array.from({ length: layout.columns * layout.totalRows }, (_, i) => (
          <Cell key={i} x={i % layout.columns} y={Math.floor(i / layout.columns)} />
        ))}
        {children}
      </div>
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
  const [columns, setColumns] = useState(config.columns),
    [rows, setRows] = useState(config.rows),
    [busy, setBusy] = useState(false);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Configure pinned grid"
          title="Configure pinned grid"
          className="ml-auto size-5"
        >
          <Grid2X2 className="size-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 max-w-[calc(100vw-16px)] space-y-3 p-3 text-xs">
        <p className="font-medium">Pinned grid</p>
        <p className="text-[10px] text-muted-foreground">
          Drag tiles to any cell. Right-click a tile to change its size or icon. Extra rows appear
          when needed.
        </p>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await run({ type: 'pinGrid', id: node.id, columns, rows });
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <label>
              Columns
              <Input
                aria-label="Pinned grid columns"
                type="number"
                min={2}
                max={12}
                required
                value={columns}
                onChange={(e) => setColumns(Number(e.target.value))}
                className="mt-1 h-7"
              />
            </label>
            <label>
              Rows
              <Input
                aria-label="Pinned grid rows"
                type="number"
                min={1}
                max={24}
                required
                value={rows}
                onChange={(e) => setRows(Number(e.target.value))}
                className="mt-1 h-7"
              />
            </label>
          </div>
          <Button size="xs" type="submit" disabled={busy}>
            Apply grid
          </Button>
        </form>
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
    <div className="space-y-2 border-t pt-2 text-[11px]">
      <p className="font-medium">Pinned tile size</p>
      <div className="grid grid-cols-2 gap-2">
        {(['w', 'h'] as const).map((key) => (
          <label key={key} className="min-w-0">
            {key === 'w' ? 'Columns' : 'Rows'}
            <Select value={String(tile[key])} onValueChange={(v) => resize(key, Number(v))}>
              <SelectTrigger
                size="sm"
                aria-label={key === 'w' ? 'Tile columns' : 'Tile rows'}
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
    </div>
  );
}
