export type ClosePolicy = 'ask' | 'save' | 'remove';
export type Color =
  | 'grey'
  | 'blue'
  | 'red'
  | 'yellow'
  | 'green'
  | 'pink'
  | 'purple'
  | 'cyan'
  | 'orange';
export interface TreeNode {
  id: string;
  parentId: string | null;
  type: 'workspace' | 'folder' | 'tab';
  title: string;
  position: number;
  pinOrder?: number;
  pinTile?: { x: number; y: number; w: number; h: number };
  pinGrid?: { columns: number; rows: number; keepAspect?: boolean };
  expanded: boolean;
  color: Color;
  nativeEnabled: boolean;
  importedGroup?: boolean;
  closePolicy: ClosePolicy;
  url?: string;
  pageTitle?: string;
  customTitle?: string;
  home?: {
    url: string;
    title: string;
    pinned: boolean;
    at: number;
    allowTemporary?: boolean;
    /** Kept only because the tab closed in Chrome; the user never saved this link. */
    auto?: boolean;
  };
  icon?: string;
  status?: string;
  colorByStatus?: boolean;
  notes?: string;
  favorite?: boolean;
  essential?: boolean;
  /** Bulk close, save & close all and duplicate cleanup leave this tab open. */
  keepOpen?: boolean;
  /** Sleep all skips this tab, and Chrome's own memory saver may not discard it. */
  keepAwake?: boolean;
  archived?: boolean;
  /** Folders: listed under Agents (true) or kept in the tree (false); unset follows the title. */
  agentGroup?: boolean;
  /**
   * Tabs an agent pulled into its Chrome group: the folder the tab came from and the
   * entry it sat before, so closing the agent group puts the tab back instead.
   */
  borrowedFrom?: { parentId: string; beforeId?: string };
  autoRouteDisabled?: boolean;
  /** Parent the user dropped this tab into; with folders on top it may sit between folders there. */
  placedIn?: string;
  lastAccessed?: number;
  /** The entry this tab was opened from (a link or Chrome's Duplicate); shown as nesting. */
  openedFrom?: string;
  /** Folders: created for tabs opened from this pinned entry; the row links back to the pin. */
  pinSource?: string;
  /** Folders: shown as a tile in the pinned grid that opens into the folder's tabs. */
  pinnedFolder?: boolean;
  /** A folder's archive suggestion was kept or answered with a status; restarts its idle clock. */
  reviewedAt?: number;
  pending?: boolean;
  updatedAt: number;
}
export interface Binding {
  nodeId: string;
  tabId: number;
  windowId: number;
  groupId: number;
  index: number;
  pinned: boolean;
  active?: boolean;
  discarded?: boolean;
  audible?: boolean;
  /** Chrome's tab mute; it stays on through reloads and new playback until unmuted. */
  muted?: boolean;
}
export interface FolderRule {
  id: string;
  folderId: string;
  kind: 'domain' | 'url';
  pattern: string;
  enabled: boolean;
  priority: number;
}
export interface TreeSnapshot {
  id: string;
  title: string;
  at: number;
  workspaceId?: string;
  nodes: TreeNode[];
  rules: FolderRule[];
  liveNodeIds?: string[];
  /** Undo/redo entries only: nodes that going back to this copy takes away. */
  dropIds?: string[];
  /** Taken by the timer, not the user; kept as a short ring buffer for crash recovery. */
  automatic?: boolean;
}
export interface TrashItem {
  id: string;
  at: number;
  node: TreeNode;
}
export interface Mapping {
  folderId: string;
  windowId: number;
  groupId: number;
  title: string;
  color: Color;
  collapsed: boolean;
}
export interface StatusDefinition {
  id: string;
  name: string;
  color: Color;
}
export const CLOSED_IN_CHROME = ['workspace', 'unsaved', 'all'] as const;
export type ClosedInChrome = (typeof CLOSED_IN_CHROME)[number];
export interface State {
  revision?: number;
  statuses?: StatusDefinition[];
  version: 1;
  nodes: TreeNode[];
  bindings: Binding[];
  mappings: Mapping[];
  session: string;
  recoveryIds?: string[];
  recoveryUntil?: number;
  /** Where each recovering entry sat in Chrome before the restart; cleared with the window. */
  recoveryBindings?: Binding[];
  /**
   * Tabs that closed together with their window, with the entries removed on that occasion.
   * Chrome quitting looks just like that; when it brings the tabs back, they return here.
   */
  lastClosed?: { at: number; bindings: Binding[]; nodes: TreeNode[] };
  error?: string;
  rules?: FolderRule[];
  history?: TreeSnapshot[];
  redo?: TreeSnapshot[];
  snapshots?: TreeSnapshot[];
  trash?: TrashItem[];
  lastAIReport?: import('./ai').AIReport;
  lastDuplicateReport?: import('./duplicates').DuplicateReport;
  backupOpenTabs?: {
    nodeId: string;
    window: string;
    index: number;
    pinned: boolean;
    active: boolean;
  }[];
  /** `at` orders requests that arrive out of sequence; a reveal does not bump the revision. */
  focusRequest?: { id: string; token: string; at?: number; follow?: boolean };
  foldersFirst?: boolean;
  /** Suggest archiving folders unused for this many days; 0 turns it off. Default 30. */
  archiveAfterDays?: number;
  /** Put open tabs to sleep after this many idle minutes; 0 (default) turns it off. */
  sleepAfterMinutes?: number;
  /** Save and close open tabs untouched for this many days; 0 (default) turns it off. */
  staleTabDays?: number;
  /** List tab groups opened by agents in their own section. Default on. */
  agentGroups?: boolean;
  /** Close agent tab groups idle for this many minutes; 0 (default) turns it off. */
  agentCloseAfterMinutes?: number;
  /** Per agent group: a fingerprint of its title and addresses, and when it last changed. */
  agentActivity?: Record<string, { key: string; at: number }>;
  /** Opening a saved link whose address is already open switches to that tab. Default on. */
  switchToExisting?: boolean;
  /** A tab opened at an address already open or saved goes to that entry instead. Default on. */
  preventDuplicates?: boolean;
  /**
   * What happens to a tab closed in Chrome itself: the workspace's own On close choice
   * (default), removal unless its link was saved on purpose, or removal in any case.
   */
  closedInChrome?: ClosedInChrome;
  /** Close background about:blank tabs and all but one New Tab per window. Default on. */
  closeBlankTabs?: boolean;
  /** Indent tabs under the tab they were opened from. Default off. */
  nestByOpener?: boolean;
  /** Tabs opened from a pinned tab gather in a folder named after the pin. Default on. */
  groupFromPins?: boolean;
  /** Show the workspace picker row at the top of the panel. Default on. */
  showWorkspacePicker?: boolean;
  /** The workspace the panel opens in; unset reopens the one used last. */
  startWorkspace?: string;
  /** Switching to a Chrome tab saved in another workspace switches the panel too. Default off. */
  followAcrossWorkspaces?: boolean;
  /** New tabs without a folder land in the current workspace (true, default) or in Inbox. */
  newTabsToCurrent?: boolean;
  showCloseButton?: boolean;
  /** The workspace the panel shows; the last panel to switch sets it. */
  activeWorkspace?: string;
  /** The last stale-tab sweep: when it closed something and how much. */
  lastAutoClose?: { at: number; count: number; agents?: boolean };
  /** When the stale-tab sweep last ran; it runs at most once an hour. */
  staleCheckedAt?: number;
}
export const PREFERENCE_KEYS = [
  'foldersFirst',
  'archiveAfterDays',
  'sleepAfterMinutes',
  'staleTabDays',
  'agentGroups',
  'agentCloseAfterMinutes',
  'switchToExisting',
  'preventDuplicates',
  'closeBlankTabs',
  'closedInChrome',
  'nestByOpener',
  'groupFromPins',
  'showWorkspacePicker',
  'startWorkspace',
  'followAcrossWorkspaces',
  'newTabsToCurrent',
  'showCloseButton',
] as const;
/** Chrome's own URL length limit (kMaxURLChars); saved URLs may be this long. */
export const MAX_URL_CHARS = 2 * 1024 * 1024;
/** How many manual snapshots are kept. */
export const MANUAL_SNAPSHOT_LIMIT = 30;
/** How many timer snapshots are kept; older ones roll off. */
export const AUTO_SNAPSHOT_LIMIT = 8;
/** How many steps can be undone; older ones roll off. */
export const HISTORY_LIMIT = 30;
/** How many links Recently removed keeps; older ones roll off. */
export const TRASH_LIMIT = 100;
/** A saved copy as panels list it; the copied nodes stay in the background. */
export interface SnapshotSummary {
  id: string;
  title: string;
  at: number;
  workspaceId?: string;
  tabs: number;
  automatic?: boolean;
}
/**
 * What panels receive: undo/redo as counts and saved copies as summaries. Every response
 * used to carry 30+ full tree copies; panels only ever showed their counts and titles.
 */
export type PanelState = Omit<State, 'history' | 'redo' | 'snapshots'> & {
  historyCount: number;
  redoCount: number;
  savedCopies: SnapshotSummary[];
};
export function panelState(s: State): PanelState {
  const { history, redo, snapshots, ...rest } = s;
  return {
    ...rest,
    historyCount: history?.length ?? 0,
    redoCount: redo?.length ?? 0,
    savedCopies: (snapshots ?? []).map((x) => ({
      id: x.id,
      title: x.title,
      at: x.at,
      workspaceId: x.workspaceId,
      tabs: x.nodes.filter((n) => n.type === 'tab').length,
      ...(x.automatic ? { automatic: true } : {}),
    })),
  };
}
/**
 * Undo copies reuse the previous copy's node objects when a node is unchanged.
 * IndexedDB and structuredClone keep shared references, so 30 copies of a mostly
 * unchanged tree are stored about once. Copies are only ever edited by idempotent,
 * content-based updates (status rename/delete), which keep shared nodes consistent.
 */
export function shareUnchanged(nodes: TreeNode[], previous?: TreeSnapshot): TreeNode[] {
  if (!previous) return nodes;
  const prior = new Map(previous.nodes.map((n) => [n.id, n]));
  return nodes.map((n) => {
    const p = prior.get(n.id);
    return p && JSON.stringify(p) === JSON.stringify(n) ? p : n;
  });
}
export const INBOX = 'inbox';
export const uid = () => crypto.randomUUID();
export function makeNode(
  type: TreeNode['type'],
  title: string,
  parentId: string | null,
  position = 0,
): TreeNode {
  return {
    id: uid(),
    type,
    title,
    parentId,
    position,
    expanded: true,
    color: 'blue',
    nativeEnabled: false,
    closePolicy: 'save',
    updatedAt: Date.now(),
  };
}
export function initialState(): State {
  return {
    version: 1,
    nodes: [{ ...makeNode('workspace', 'Inbox', null), id: INBOX }],
    bindings: [],
    mappings: [],
    session: '',
  };
}
export const children = (s: State, id: string | null) =>
  s.nodes
    .filter((n) => n.parentId === id)
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
export function getNode(s: State, id: string): TreeNode {
  const n = s.nodes.find((n) => n.id === id);
  if (!n) throw new Error('This item no longer exists.');
  return n;
}
export function ancestors(s: State, id: string): TreeNode[] {
  const byId = new Map(s.nodes.map((n) => [n.id, n]));
  const out: TreeNode[] = [];
  const seen = new Set<string>();
  let n: TreeNode | undefined = byId.get(id);
  if (!n) throw Error('This item no longer exists.');
  while (n) {
    if (seen.has(n.id)) throw new Error('Cyclic tree.');
    seen.add(n.id);
    out.push(n);
    const parent: string | null = n.parentId;
    n = parent ? byId.get(parent) : undefined;
    if (parent && !n) throw Error('This item no longer exists.');
  }
  return out;
}
export const workspace = (s: State, id: string) =>
  ancestors(s, id).find((n) => n.type === 'workspace')!;
export function subtree(s: State, id: string): TreeNode[] {
  const byId = new Map(s.nodes.map((n) => [n.id, n]));
  const byParent = new Map<string | null, TreeNode[]>();
  for (const n of s.nodes) {
    const siblings = byParent.get(n.parentId) ?? [];
    siblings.push(n);
    byParent.set(n.parentId, siblings);
  }
  for (const siblings of byParent.values())
    siblings.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const out: TreeNode[] = [];
  const todo = [id];
  const seen = new Set<string>();
  while (todo.length) {
    const current = todo.pop()!;
    if (seen.has(current)) throw Error('Cyclic tree.');
    seen.add(current);
    const n = byId.get(current);
    if (!n) throw Error('This item no longer exists.');
    out.push(n);
    for (const child of byParent.get(current) ?? []) todo.push(child.id);
  }
  return out;
}
export function moveNode(s: State, id: string, parentId: string, beforeId?: string): void {
  const n = getNode(s, id);
  const parent = getNode(s, parentId);
  if (n.type === 'workspace' || parent.type === 'tab')
    throw new Error('Workspaces stay at the root; tabs cannot contain items.');
  if (ancestors(s, parentId).some((a) => a.id === id))
    throw new Error('A folder cannot be moved into itself or its descendants.');
  if (beforeId === id) return;
  const siblings = children(s, parentId).filter((a) => a.id !== id);
  const index = beforeId ? siblings.findIndex((a) => a.id === beforeId) : siblings.length;
  if (index < 0) throw new Error('Invalid drop target.');
  n.parentId = parentId;
  siblings.splice(index, 0, n);
  siblings.forEach((a, i) => {
    a.position = i;
    a.updatedAt = Date.now();
  });
}
/**
 * Folders on top: in every container, active folders form the top block. A tab stays
 * between them only while the user placed it there and a folder still follows it.
 * Folder order and the order inside each block are never changed.
 */
export function arrangeFoldersFirst(s: State): void {
  if (!s.foldersFirst) return;
  const byParent = new Map<string, TreeNode[]>();
  for (const n of s.nodes)
    if (n.parentId) {
      const siblings = byParent.get(n.parentId) ?? [];
      siblings.push(n);
      byParent.set(n.parentId, siblings);
    }
  for (const siblings of byParent.values()) {
    siblings.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
    const last = siblings.findLastIndex((n) => n.type === 'folder' && !n.archived);
    const head: TreeNode[] = [],
      tail: TreeNode[] = [];
    siblings.forEach((n, i) => {
      if (n.type !== 'tab') (i <= last ? head : tail).push(n);
      else if (i < last && n.placedIn === n.parentId) head.push(n);
      else {
        delete n.placedIn;
        tail.push(n);
      }
    });
    const ordered = [...head, ...tail];
    if (ordered.every((n, i) => n === siblings[i])) continue;
    ordered.forEach((n, i) => {
      n.position = i;
      n.updatedAt = Date.now();
    });
  }
}
/** The user marked this entry in some way, so automatic cleanup leaves it alone. */
export const userKept = (n: TreeNode) =>
  !!(n.notes || n.customTitle || n.status || n.icon || n.favorite || n.essential || n.keepOpen);
/** Puts copies of `nodes` at the top of Recently removed; the oldest entries roll off. */
export function addToTrash(s: State, nodes: TreeNode[]): void {
  s.trash = [
    ...nodes.map((n) => ({ id: uid(), at: Date.now(), node: structuredClone(n) })),
    ...(s.trash ?? []),
  ].slice(0, TRASH_LIMIT);
}
export function closeNode(
  s: State,
  id: string,
  explicit?: 'save' | 'remove' | 'removeSaved',
): void {
  const n = getNode(s, id);
  const policy = explicit === 'removeSaved' ? 'remove' : (explicit ?? workspace(s, id).closePolicy);
  if (policy === 'save' && !n.home && n.url && reopenable(n.url))
    n.home = {
      url: n.url,
      title: n.title,
      pinned: s.bindings.find((b) => b.nodeId === id)?.pinned ?? false,
      at: Date.now(),
      ...(explicit ? {} : { auto: true }),
    };
  else if (explicit === 'save' && n.home) delete n.home.auto;
  s.bindings = s.bindings.filter((b) => b.nodeId !== id);
  // A link nobody saved on purpose does not hold back a removal; a pin always does.
  const disposable = policy === 'remove' && !!n.home?.auto && !n.home.pinned;
  if (n.home && explicit !== 'removeSaved' && !disposable) {
    n.pending = false;
    n.updatedAt = Date.now();
  } else if (policy === 'remove') {
    addToTrash(s, [n]);
    s.nodes = s.nodes.filter((a) => a.id !== id);
  } else {
    n.pending = policy === 'ask';
    n.updatedAt = Date.now();
  }
}
export const STATUS_COLORS: Record<string, Color> = {
  'Not started': 'grey',
  'In progress': 'blue',
  Waiting: 'orange',
  Done: 'green',
  'On hold': 'purple',
};
export const COLOR_HEX: Record<Color, string> = {
  grey: '#94a3b8',
  blue: '#6b91d0',
  red: '#d77676',
  yellow: '#d1b35d',
  green: '#7caa86',
  pink: '#cf90b8',
  purple: '#a18acb',
  cyan: '#71b2ba',
  orange: '#cf9a6b',
};
export function* statusNodes(s: State): Generator<TreeNode> {
  yield* s.nodes;
  for (const item of s.trash ?? []) yield item.node;
  for (const snapshot of [...(s.history ?? []), ...(s.redo ?? []), ...(s.snapshots ?? [])])
    yield* snapshot.nodes;
}
export function ensureStatuses(s: State): void {
  s.statuses ??= Object.entries(STATUS_COLORS).map(([name, color]) => ({ id: uid(), name, color }));
  for (const n of statusNodes(s))
    if (n.status) {
      const existing = s.statuses.find(
        (v) => v.name.toLocaleLowerCase() === n.status!.toLocaleLowerCase(),
      );
      if (existing) n.status = existing.name;
      else
        s.statuses.push({
          id: uid(),
          name: n.status,
          color: Object.hasOwn(STATUS_COLORS, n.status) ? STATUS_COLORS[n.status]! : n.color,
        });
    }
}
export function statusColor(s: State, name: string): Color | undefined {
  return (
    s.statuses?.find((v) => v.name === name)?.color ??
    (Object.hasOwn(STATUS_COLORS, name) ? STATUS_COLORS[name] : undefined)
  );
}
export function normalizeState(s: State): State {
  ensureStatuses(s);
  s.rules ??= [];
  s.history ??= [];
  s.redo ??= [];
  s.snapshots ??= [];
  s.trash ??= [];
  // Titles longer than the backup schema allows would make every export fail.
  // Covers undo/redo entries, saved copies and Recently removed too, since all of them are exported.
  for (const n of statusNodes(s)) {
    n.title = n.title.slice(0, 500);
    if (n.customTitle) n.customTitle = n.customTitle.slice(0, 500);
    if (n.home) n.home.title = n.home.title.slice(0, 500);
  }
  for (const snap of [...s.history, ...s.redo, ...s.snapshots])
    snap.title = snap.title.slice(0, 500);
  // Existing saved links become protected homes; live/undecided items stay transient.
  for (const n of s.nodes)
    if (
      n.type === 'tab' &&
      n.url &&
      !n.home &&
      !n.pending &&
      !s.bindings.some((b) => b.nodeId === n.id)
    ) {
      n.home = { url: n.url, title: n.title, pinned: false, at: n.updatedAt };
      n.customTitle ??= n.title;
    }
  s.trash = s.trash.filter((item) => Date.now() - item.at < 30 * 86400000);
  return s;
}
export function displayPath(s: State, id: string): string {
  return ancestors(s, id)
    .reverse()
    .map((n) => n.title)
    .join(' / ');
}
export function reopenable(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      ['http:', 'https:', 'file:'].includes(new URL(url).protocol) ||
      ['chrome://newtab/', 'about:blank'].includes(url) ||
      (parsed.protocol === 'chrome:' &&
        ['settings', 'extensions', 'history', 'downloads', 'bookmarks'].includes(parsed.hostname))
    );
  } catch {
    return false;
  }
}

/** Empty pages that are not worth keeping as saved links. */
const BLANK_PAGES = new Set([
  'chrome://newtab/',
  'chrome://new-tab-page/',
  'chrome-search://local-ntp/local-ntp.html',
  'about:blank',
  'about:newtab',
  'edge://newtab/',
]);
/** A new tab or blank page with nothing on it. */
export function blankPage(n: Pick<TreeNode, 'type' | 'url' | 'home'>): boolean {
  return n.type === 'tab' && !n.home && (!n.url || BLANK_PAGES.has(n.url));
}
/**
 * A tab with nothing to save: a new tab or blank page, or an address Chrome cannot reopen.
 * Save & close just closes it instead of leaving a saved link behind.
 */
export function throwaway(n: Pick<TreeNode, 'type' | 'url' | 'home'>): boolean {
  return n.type === 'tab' && !n.home && (!n.url || BLANK_PAGES.has(n.url) || !reopenable(n.url));
}

/** The window holding the most live tabs (oldest on a tie); separated tabs return there. */
export function mainWindowId(s: State): number | undefined {
  const counts = new Map<number, number>();
  for (const b of s.bindings) counts.set(b.windowId, (counts.get(b.windowId) ?? 0) + 1);
  let main: number | undefined;
  for (const [id, count] of counts) {
    const best = main === undefined ? -1 : counts.get(main)!;
    if (count > best || (count === best && id < main!)) main = id;
  }
  return main;
}

/** Stable extension order for live and closed pinned places, across native windows. */
export function pinnedNodes(s: State): TreeNode[] {
  const bindings = new Map(s.bindings.map((b) => [b.nodeId, b]));
  return s.nodes
    .filter((n) => n.type === 'tab' && (bindings.get(n.id)?.pinned ?? n.home?.pinned))
    .sort(
      (a, b) =>
        (a.pinOrder ?? Number.MAX_SAFE_INTEGER) - (b.pinOrder ?? Number.MAX_SAFE_INTEGER) ||
        a.position - b.position ||
        a.id.localeCompare(b.id),
    );
}
/** Pinned tabs plus pinned folders, in grid order: everything that takes a pinned tile. */
export function pinEntries(s: State): TreeNode[] {
  const bindings = new Map(s.bindings.map((b) => [b.nodeId, b]));
  return s.nodes
    .filter((n) =>
      n.type === 'folder'
        ? !!n.pinnedFolder
        : n.type === 'tab' && (bindings.get(n.id)?.pinned ?? n.home?.pinned),
    )
    .sort(
      (a, b) =>
        (a.pinOrder ?? Number.MAX_SAFE_INTEGER) - (b.pinOrder ?? Number.MAX_SAFE_INTEGER) ||
        a.position - b.position ||
        a.id.localeCompare(b.id),
    );
}
/** Pins or unpins a folder; a new pin goes after the last pinned tile. */
export function setFolderPinned(s: State, id: string, pinned: boolean): void {
  const n = getNode(s, id);
  if (n.type !== 'folder') throw Error('Choose a folder.');
  if (pinned) {
    if (n.pinnedFolder) return;
    n.pinnedFolder = true;
    n.pinOrder = s.nodes.reduce((max, x) => Math.max(max, x.pinOrder ?? -1), -1) + 1;
    delete n.pinTile;
  } else {
    delete n.pinnedFolder;
    delete n.pinOrder;
    delete n.pinTile;
  }
}
export function initializePinOrder(s: State): void {
  const pins = pinnedNodes(s);
  let next = s.nodes.reduce((max, n) => Math.max(max, n.pinOrder ?? -1), -1) + 1;
  const bindings = new Map(s.bindings.map((b) => [b.nodeId, b]));
  // One-time migration follows the old strip order. Existing ranks are never reset.
  pins
    .filter((n) => n.pinOrder === undefined)
    .sort(
      (a, b) =>
        (bindings.get(a.id)?.windowId ?? Number.MAX_SAFE_INTEGER) -
          (bindings.get(b.id)?.windowId ?? Number.MAX_SAFE_INTEGER) ||
        (bindings.get(a.id)?.index ?? a.position) - (bindings.get(b.id)?.index ?? b.position),
    )
    .forEach((n) => {
      n.pinOrder = next++;
    });
}
export function reorderPin(
  s: State,
  id: string,
  targetId: string,
  placement: 'before' | 'after',
): void {
  const pins = pinEntries(s),
    source = pins.find((n) => n.id === id),
    target = pins.find((n) => n.id === targetId);
  if (!source || !target) throw Error('Choose two pinned tabs.');
  if (workspace(s, id).id !== workspace(s, targetId).id)
    throw Error('Reorder pins within the same workspace.');
  if (id === targetId) return;
  const ordered = pins.filter((n) => n.id !== id),
    index = ordered.findIndex((n) => n.id === targetId);
  ordered.splice(index + (placement === 'after' ? 1 : 0), 0, source);
  ordered.forEach((n, i) => {
    n.pinOrder = i;
  });
}
