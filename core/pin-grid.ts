import { getNode, pinEntries, workspace, type State, type TreeNode } from './model';
import { treeIndex } from './tree-index';
export type Tile = { x: number; y: number; w: number; h: number };
export const DEFAULT_GRID = { columns: 7, rows: 2 };
export function gridConfig(node: TreeNode) {
  return { ...DEFAULT_GRID, ...node.pinGrid, keepAspect: node.pinGrid?.keepAspect ?? true };
}
export function overlaps(a: Tile, b: Tile) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
// Explicit positions reserve space first. Legacy/new pins fill the remaining cells.
// Collisions (including a smaller grid or a moved workspace) flow to free cells.
export function pinLayout(s: State, workspaceId: string, priority?: string, index = treeIndex(s)) {
  const config = gridConfig(getNode(s, workspaceId));
  const pins = pinEntries(s).filter(
    (n) => index.workspace.get(n.id) === workspaceId && !index.archived.has(n.id),
  );
  const ordered = [...pins].sort(
    (a, b) =>
      Number(b.id === priority) - Number(a.id === priority) ||
      Number(!!b.pinTile) - Number(!!a.pinTile),
  );
  const tiles = new Map<string, Tile>();
  const free = (t: Tile) => ![...tiles.values()].some((other) => overlaps(t, other));
  for (const n of ordered) {
    const w = Math.min(n.pinTile?.w ?? 1, config.columns),
      h = n.pinTile?.h ?? 1;
    let tile: Tile = {
      x: Math.min(n.pinTile?.x ?? 0, config.columns - w),
      y: n.pinTile?.y ?? 0,
      w,
      h,
    };
    if (!n.pinTile || !free(tile)) {
      let index = 0;
      do {
        tile = { x: index % config.columns, y: Math.floor(index / config.columns), w, h };
        index++;
      } while (tile.x + w > config.columns || !free(tile));
    }
    tiles.set(n.id, tile);
  }
  return {
    ...config,
    tiles,
    totalRows: Math.max(config.rows, ...[...tiles.values()].map((t) => t.y + t.h)),
  };
}
function integer(v: number, min: number, max: number) {
  return Number.isInteger(v) && v >= min && v <= max;
}
export function configureGrid(
  s: State,
  id: string,
  columns: number,
  rows: number,
  keepAspect?: boolean,
) {
  const node = getNode(s, id);
  if (node.type !== 'workspace') throw Error('Choose a workspace.');
  if (!integer(columns, 2, 12) || !integer(rows, 1, 24))
    throw Error('Use 2–12 columns and 1–24 rows.');
  const aspect = keepAspect ?? node.pinGrid?.keepAspect;
  node.pinGrid = { columns, rows, ...(aspect !== undefined ? { keepAspect: aspect } : {}) };
  persistLayout(s, id);
}
/** Free spot for `tile` closest to where it is, preferring the same row, then reading order. */
function nearestFree(tile: Tile, taken: Tile[], columns: number) {
  const w = Math.min(tile.w, columns),
    rows = Math.max(tile.y + tile.h, ...taken.map((t) => t.y + t.h)) + tile.h;
  let best: Tile | undefined,
    score = Infinity;
  for (let y = 0; y <= rows; y++)
    for (let x = 0; x + w <= columns; x++) {
      const spot = { x, y, w, h: tile.h };
      if (taken.some((t) => overlaps(spot, t))) continue;
      const d = (x - tile.x) ** 2 + 2 * (y - tile.y) ** 2;
      if (d < score) ((best = spot), (score = d));
    }
  return best!;
}
/**
 * Moves (or resizes) one tile to `to`. Tiles it lands on trade places with it: they take
 * the spot it left, keeping their arrangement. One that does not fit there goes to the
 * nearest free spot, so the rest of the grid stays where it was.
 */
export function arrangeTiles(tiles: Map<string, Tile>, columns: number, id: string, to: Tile) {
  const from = tiles.get(id);
  const next = new Map(tiles);
  next.set(id, { ...to });
  if (!from) return next;
  const displaced = [...tiles].filter(([o, t]) => o !== id && overlaps(t, to));
  if (!displaced.length) return next;
  for (const [o] of displaced) next.delete(o);
  const minX = Math.min(...displaced.map(([, t]) => t.x)),
    minY = Math.min(...displaced.map(([, t]) => t.y));
  const swapped = displaced.map(([o, t]) => {
    const w = Math.min(t.w, columns);
    return [
      o,
      {
        x: Math.max(0, Math.min(from.x + t.x - minX, columns - w)),
        y: Math.max(0, from.y + t.y - minY),
        w,
        h: t.h,
      },
    ] as const;
  });
  const fits = swapped.every(([, t]) => ![...next.values()].some((u) => overlaps(t, u)));
  if (fits) for (const [o, t] of swapped) next.set(o, t);
  else
    // Each one as close to the spot the moved tile left as the grid allows.
    for (const [o, t] of swapped.sort(([, a], [, b]) => a.y - b.y || a.x - b.x))
      next.set(o, nearestFree(t, [...next.values()], columns));
  return next;
}
function persistLayout(s: State, id: string, priority?: string) {
  const layout = pinLayout(s, id, priority);
  for (const [id, tile] of layout.tiles) getNode(s, id).pinTile = tile;
}
/**
 * Places one tile. `arranged` is the whole layout the panel showed while the tile was dragged
 * or resized; when it is valid it is saved exactly, so the grid ends up as previewed. Without
 * it (or when it no longer matches the pins) the same swap is worked out here.
 */
export function placeTile(s: State, id: string, tile: Tile, arranged?: Record<string, Tile>) {
  const n = getNode(s, id),
    ws = workspace(s, id),
    config = gridConfig(ws);
  if (!pinEntries(s).some((p) => p.id === id)) throw Error('Choose a pinned tab.');
  const inside = (t: Tile) =>
    integer(t.w, 1, config.columns) &&
    integer(t.h, 1, 8) &&
    integer(t.x, 0, config.columns - t.w) &&
    integer(t.y, 0, 9999);
  if (!inside(tile)) throw Error('Choose a tile size and position inside the grid.');
  const layout = pinLayout(s, ws.id);
  let next: Map<string, Tile> | undefined;
  if (arranged) {
    const given = new Map(Object.entries(arranged));
    given.set(id, tile);
    const list = [...given.values()];
    const valid =
      [...given.keys()].every((k) => layout.tiles.has(k)) &&
      list.every(inside) &&
      list.every((a, i) => list.slice(i + 1).every((b) => !overlaps(a, b)));
    // Pins the panel did not know about keep their place if it is still free.
    if (valid) next = given;
  }
  next ??= arrangeTiles(layout.tiles, config.columns, id, tile);
  for (const [other, t] of next) getNode(s, other).pinTile = { ...t };
  n.pinTile = { ...tile };
  // Moved tiles first, so a pin the panel did not include is the one that makes room.
  const moved = new Set(next.keys());
  for (const [other] of layout.tiles) if (!moved.has(other)) delete getNode(s, other).pinTile;
  for (const [other, t] of layout.tiles)
    if (!moved.has(other) && ![...next.values()].some((u) => overlaps(t, u)))
      getNode(s, other).pinTile = t;
  persistLayout(s, ws.id, id);
}
