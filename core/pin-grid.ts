import { getNode, pinnedNodes, workspace, type State, type TreeNode } from './model';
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
  const pins = pinnedNodes(s).filter(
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
function persistLayout(s: State, id: string, priority?: string) {
  const layout = pinLayout(s, id, priority);
  for (const [id, tile] of layout.tiles) getNode(s, id).pinTile = tile;
}
export function placeTile(s: State, id: string, tile: Tile) {
  const n = getNode(s, id),
    ws = workspace(s, id),
    config = gridConfig(ws);
  if (!pinnedNodes(s).some((p) => p.id === id)) throw Error('Choose a pinned tab.');
  if (
    !integer(tile.w, 1, config.columns) ||
    !integer(tile.h, 1, 8) ||
    !integer(tile.x, 0, config.columns - tile.w) ||
    !integer(tile.y, 0, 9999)
  )
    throw Error('Choose a tile size and position inside the grid.');
  n.pinTile = { ...tile };
  persistLayout(s, ws.id, id);
}
