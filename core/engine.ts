import { configureGrid, gridConfig, placeTile, type Tile } from './pin-grid';
import { temporaryHome } from './home';
import { transientTabs } from './transient-tabs';
import {
  initializePinOrder,
  pinEntries,
  setFolderPinned,
  mainWindowId,
  reorderPin,
  children,
  closeNode,
  getNode,
  INBOX,
  arrangeFoldersFirst,
  makeNode,
  moveNode,
  panelState,
  shareUnchanged,
  type PanelState,
  reopenable,
  throwaway,
  blankPage,
  uid,
  normalizeState,
  subtree,
  ancestors,
  COLOR_HEX,
  statusNodes,
  statusColor,
  userKept,
  type Binding,
  type ClosedInChrome,
  type TreeNode,
  type TreeSnapshot,
  type FolderRule,
  type Color,
  type State,
  AUTO_SNAPSHOT_LIMIT,
  MANUAL_SNAPSHOT_LIMIT,
  PREFERENCE_KEYS,
  workspace,
} from './model';
import { exportBackup, importBackup } from './backup';
import { parseCommand } from './commands';
import { leavesHistoryUntouched } from './history-policy';
import { agentActivityKey, agentChromeGroups, agentGroups, isAgentGroup } from './agent-groups';
import { applyPlan, type AIPlan } from './ai';
import { normalizePattern, ruleDestination, routingFingerprint } from './rules';
import { duplicateExtras, validateDuplicateCleanup, type DuplicateReport } from './duplicates';
import { copiedFolders, tabsToOpen } from './tidy';
import { treeIndex } from './tree-index';
import { followChromeMoves } from './live-order';

/** Where a new tab with no folder of its own lands: the current workspace, or Inbox. */
function landing(s: State): string {
  const id = s.activeWorkspace;
  return s.newTabsToCurrent !== false &&
    id &&
    s.nodes.some((n) => n.id === id && n.type === 'workspace')
    ? id
    : INBOX;
}

/** The host of a web address, or '' for anything else. */
function siteOf(url: string) {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? u.host : '';
  } catch {
    return '';
  }
}

export type BrowserApi = Pick<typeof chrome, 'tabs' | 'tabGroups' | 'windows' | 'storage'>;
export interface Repository {
  load(): Promise<State>;
  save(s: State): Promise<void>;
}
export type Command =
  | { type: 'read' | 'reconcile' }
  | { type: 'export'; id?: string }
  | { type: 'newTab'; parentId: string }
  | {
      type: 'transferTab';
      id: string;
      expectedWindowId: number;
      windowId?: number;
      left?: number;
      top?: number;
      width?: number;
      height?: number;
    }
  | { type: 'statusUpsert'; id?: string; name: string; color: Color }
  | { type: 'statusDelete'; id: string }
  | { type: 'pinGrid'; id: string; columns: number; rows: number; keepAspect?: boolean }
  | { type: 'pinTile'; id: string; tile: Tile; layout?: Record<string, Tile> }
  | { type: 'statusMove'; id: string; direction?: 'up' | 'down'; to?: number }
  | { type: 'reorderPin'; id: string; targetId: string; placement: 'before' | 'after' }
  | {
      type: 'create';
      kind: 'folder' | 'workspace' | 'tab';
      parentId?: string;
      title: string;
      url?: string;
      color?: Color;
    }
  | {
      type: 'edit';
      id: string;
      title?: string;
      color?: Color;
      expanded?: boolean;
      closePolicy?: 'ask' | 'save' | 'remove';
      icon?: string;
      status?: string;
      colorByStatus?: boolean;
      notes?: string;
      favorite?: boolean;
      archived?: boolean;
      agentGroup?: boolean;
      autoRouteDisabled?: boolean;
      keepOpen?: boolean;
      keepAwake?: boolean;
    }
  | {
      type: 'move';
      id: string;
      parentId: string;
      beforeId?: string;
      /** Dragged out of the pinned grid: unpin first, then place it in the tree. */
      unpin?: boolean;
    }
  /** Moves everything in folder `id` into `targetId`, then removes the emptied folder. */
  | { type: 'mergeFolders'; id: string; targetId: string }
  | { type: 'native'; id: string; enabled: boolean }
  | {
      type: 'open' | 'close' | 'saveClose' | 'closeRemove' | 'remove';
      id: string;
    }
  | { type: 'deleteContainer'; id: string; withContents?: boolean }
  | { type: 'resolve'; id: string; decision: 'save' | 'remove' }
  | { type: 'replace'; added: number; removed: number }
  /** `cell` is where a row dropped onto the pinned grid lands. */
  | { type: 'pin'; id: string; pinned: boolean; cell?: { x: number; y: number } }
  | { type: 'import'; text: string }
  | { type: 'setHome'; id: string; url: string; allowTemporary?: boolean }
  | {
      type:
        | 'savePlace'
        | 'returnHome'
        | 'forgetPlace'
        | 'duplicate'
        | 'saveCloseTree'
        | 'openTree'
        | 'sleep'
        | 'openWindow'
        | 'dismissArchiveHint';
      id: string;
    }
  | { type: 'returnSeparated'; id?: string }
  /** `follow`: the panel following Chrome's active tab, not the user asking to see it. */
  | { type: 'reveal'; id: string; follow?: boolean }
  /**
   * Removes workspaces in one undoable step. With `moveTo` everything inside moves there
   * (a merge); without it the contents go too: open tabs close, saved links go to the trash.
   */
  | { type: 'removeWorkspaces'; ids: string[]; moveTo?: string }
  | { type: 'reorderWorkspace'; id: string; to: number }
  /** The workspace a panel shows; new tabs land there. Not an undoable change. */
  | { type: 'setActiveWorkspace'; id: string }
  | {
      type: 'bulk';
      ids: string[];
      action:
        | 'move'
        | 'save'
        | 'close'
        | 'open'
        | 'deleteEmptyFolders'
        | 'deleteFolders'
        | 'removeTabs'
        | 'sleep';
      parentId?: string;
      beforeId?: string;
      /** deleteFolders: close the open tabs inside and drop everything else too. */
      withContents?: boolean;
    }
  | { type: 'ruleUpsert'; rule: FolderRule; expectedRouting?: string }
  /** Several new rules at once, as one step to undo. */
  | { type: 'rulesAdd'; rules: FolderRule[] }
  /** `label` marks the copy's title, in the panel's language. */
  | { type: 'restoreSnapshot'; id: string; label?: string }
  | { type: 'ruleDelete' | 'restoreTrash' | 'deleteSnapshot'; id: string }
  | { type: 'applyRules'; expectedRouting?: string }
  /** Merges folders Chrome repeated at the top of a workspace into the ones they copy. */
  | { type: 'mergeCopies'; ids: string[] }
  | { type: 'undo' | 'redo' | 'emptyTrash' }
  | { type: 'snapshot'; id: string; title?: string }
  | {
      type: 'aiApply';
      plan: AIPlan;
      groupIds: string[];
      createRules: boolean;
      nativeGroups: boolean;
      /** Extra open copies the user reviewed for closing; rechecked here. */
      duplicateIds?: string[];
    }
  | {
      type: 'deduplicate';
      workspaceId?: string;
      ids: string[];
      expected: string;
      requestId: string;
    }
  | { type: 'sort'; id: string; by: 'title' | 'domain' }
  | {
      type: 'preferences';
      foldersFirst?: boolean;
      archiveAfterDays?: number;
      sleepAfterMinutes?: number;
      staleTabDays?: number;
      agentGroups?: boolean;
      agentCloseAfterMinutes?: number;
      switchToExisting?: boolean;
      preventDuplicates?: boolean;
      closeBlankTabs?: boolean;
      closedInChrome?: ClosedInChrome;
      nestByOpener?: boolean;
      groupFromPins?: boolean;
      showWorkspacePicker?: boolean;
      startWorkspace?: string;
      followAcrossWorkspaces?: boolean;
      newTabsToCurrent?: boolean;
      showCloseButton?: boolean;
    }
  /** Timer-driven housekeeping; each returns without changes when its setting is off. */
  | { type: 'autoSleep' | 'autoSaveClose' | 'autoSnapshot' | 'autoCloseAgents' }
  /** Closes the tabs of every agent group, of those in one workspace, or of one group. */
  | { type: 'closeAgentGroups'; id?: string }
  | { type: 'sleepWindow'; windowId: number };

/** How long after Chrome opens a tab (or it leaves a blank page) it counts as new. */
const NEW_TAB_WINDOW = 5000;
/** Chrome quitting closes all its windows within this time. */
const QUIT_TIME = 30_000;
/** A tab that appears with a last visit older than this was restored, not opened now. */
const RESTORED_AGE = 30_000;
const restoredTab = (t: chrome.tabs.Tab) =>
  t.lastAccessed !== undefined && t.lastAccessed < Date.now() - RESTORED_AGE;
/** An extension opens a tab first and groups it right after; wait that long to tell. */
const GROUPING_TIME = 1000;
interface NewTab {
  until: number;
  /** Until then the tab may still join a group. */
  settles: number;
  /** It shows an address and is checked again once settled. */
  waiting?: boolean;
  /** The entry the panel made for this tab; another entry means it is the user's. */
  nodeId?: string;
  /** The address already checked, so each is looked up once. */
  checked?: string;
}
interface Dropped {
  tabId: number;
  to: Binding;
  active: boolean;
}

export class Engine {
  private tail: Promise<unknown> = Promise.resolve();
  private state?: State;
  private fresh = false;
  private formerlyLive = new Set<string>();
  /**
   * Entries made for tabs during startup recovery. Chrome can restore a tab before it has
   * an address; once the address arrives, the tab goes back to its former entry.
   */
  private restoredNew = new Set<string>();
  /** Folders made during recovery for groups whose tabs could not tell their folder yet. */
  private provisional = new Set<string>();
  /** Where each formerly live entry sat in Chrome before this session started. */
  private formerBindings = new Map<string, Binding>();
  private dirtyGeneration = 1;
  private observedGeneration = 0;
  private savedSignature?: string;
  private savePending = true;
  private observedUrls = new Map<number, string>();
  observeTabUrl(tabId: number, url: string): void {
    if (!url) return;
    this.observedUrls.set(tabId, url);
    this.invalidate();
  }
  private observedOpeners = new Map<number, number>();
  /** Chrome drops `openerTabId` once the opener closes; remember it from onCreated. */
  observeOpener(tabId: number, openerTabId: number | undefined): void {
    if (openerTabId == null) return;
    this.observedOpeners.set(tabId, openerTabId);
    this.invalidate();
  }
  /**
   * Chrome also names the active tab as the opener of a page another app opens. With the
   * optional webNavigation permission, only a page that really opened the tab (a link or
   * window.open) counts as its opener.
   */
  private linkTargets = new Map<number, number>();
  private linkTargetsWatched = false;
  watchLinkTargets(on: boolean): void {
    this.linkTargetsWatched = on;
  }
  observeLinkTarget(tabId: number, sourceTabId: number): void {
    this.linkTargets.set(tabId, sourceTabId);
    this.invalidate();
  }
  /**
   * Tabs Chrome just opened (a link, a bookmark, another app or a blank new tab). With
   * Prevent duplicates on, each is checked once it shows a web address: an address that is
   * already open or saved in the tree goes to that entry instead of a second copy.
   */
  private newTabs = new Map<number, NewTab>();
  /** Milliseconds until a new tab left undecided should be looked at again, if any. */
  recheckIn(): number | undefined {
    const times = [...this.newTabs.values()].filter((x) => x.waiting).map((x) => x.settles);
    return times.length ? Math.max(50, Math.min(...times) - Date.now() + 50) : undefined;
  }
  /** Tabs opened now, by the user or a page, as opposed to those Chrome restored. */
  private openedNow = new Set<number>();
  observeNewTab(tabId: number, tab?: chrome.tabs.Tab): void {
    // A restored tab may still carry the time it was last looked at.
    if (tab && restoredTab(tab)) return;
    // Chrome restores tabs in the background and without an opener.
    if (!tab || tab.active || tab.openerTabId != null) this.openedNow.add(tabId);
    this.newTabs.set(tabId, {
      until: Date.now() + NEW_TAB_WINDOW,
      settles: Date.now() + GROUPING_TIME,
    });
    this.invalidate();
  }
  /** Tabs that closed together with their window; those stay as saved links. */
  private closedWithWindow = new Set<number>();
  forgetTab(tabId: number, windowClosing = false): void {
    if (windowClosing) this.closedWithWindow.add(tabId);
    this.observedUrls.delete(tabId);
    this.observedOpeners.delete(tabId);
    this.linkTargets.delete(tabId);
    this.newTabs.delete(tabId);
    this.openedNow.delete(tabId);
    this.invalidate();
  }
  /** Chrome listeners call this synchronously, before their debounced refresh. */
  invalidate(): void {
    this.dirtyGeneration++;
  }
  private signature(s: State): string {
    // Browser-only refreshes cannot change history/snapshots. Compare the live projection;
    // logical commands force persistence, including metadata inside undo snapshots.
    return JSON.stringify([
      s.nodes,
      s.bindings,
      s.mappings,
      s.session,
      s.recoveryIds,
      s.recoveryUntil,
      s.lastClosed,
      s.statuses,
      s.error,
      s.trash,
    ]);
  }
  private async persist(s: State, force = false): Promise<void> {
    const signature = this.signature(s);
    if (!force && !this.savePending && signature === this.savedSignature) return;
    const next = { ...s, revision: (s.revision ?? 0) + 1 };
    this.savePending = true;
    try {
      await this.repo.save(next);
    } catch (e) {
      const name = (e as { name?: string } | null)?.name ?? '';
      if (name === 'QuotaExceededError' || /quota/i.test(name))
        throw Error(
          'Browser storage is full. Export a backup, then empty Recently removed or delete old snapshots.',
        );
      throw e;
    }
    s.revision = next.revision;
    this.savedSignature = signature;
    this.savePending = false;
  }
  constructor(
    private api: BrowserApi,
    private repo: Repository,
  ) {}
  // Browser events and every panel share one serialized writer.
  private recoveryBlocked = false;
  blockForRecovery() {
    this.recoveryBlocked = true;
  }
  private checkRecovery() {
    if (this.recoveryBlocked) throw Error('Reopen the extension to recover the previous data.');
  }
  withBackup<T>(
    fn: (state: State, replace: (next: State) => Promise<void>) => Promise<T>,
  ): Promise<T> {
    const task = this.tail.then(async () => {
      this.checkRecovery();
      const current = (await this.run({ type: 'reconcile' })) as State;
      return fn(structuredClone(current), async (next) => {
        const value = structuredClone(next);
        value.revision = Math.max(value.revision ?? 0, this.state?.revision ?? 0);
        await this.persist(value, true);
        this.state = value;
        this.invalidate();
      });
    });
    this.tail = task.catch(() => undefined);
    return task;
  }
  execute(raw: unknown): Promise<State | string> {
    return this.enqueue(raw, (s) => structuredClone(s));
  }
  /** The same command, answered with the slim view panels receive over messaging. */
  executeForPanel(raw: unknown): Promise<PanelState | string> {
    return this.enqueue(raw, (s) => structuredClone(panelState(s)));
  }
  private enqueue<T>(raw: unknown, view: (s: State) => T): Promise<T | string> {
    let command: Command;
    try {
      command = parseCommand(raw);
    } catch (error) {
      return Promise.reject(error);
    }
    const task = this.tail.then(async () => {
      this.checkRecovery();
      const value = await this.run(command);
      return typeof value === 'string' ? value : view(value);
    });
    this.tail = task.catch(() => undefined);
    return task;
  }
  projectContext(id: string): Promise<string | null> {
    const task = this.tail.then(async () => {
      const s = (await this.run({ type: 'read' })) as State;
      const node = s.nodes.find((n) => n.id === id && n.type === 'folder');
      if (!node) return null;
      return [...ancestors(s, id)]
        .reverse()
        .map((n) => n.title)
        .join(' / ');
    });
    this.tail = task.catch(() => undefined);
    return task;
  }
  tabContext(tabId: number): Promise<{ workspace: string; folder: string; folderId?: string }> {
    const task = this.tail.then(async () => {
      const s = (await this.run({ type: 'read' })) as State;
      const binding = s.bindings.find((b) => b.tabId === tabId);
      const path = binding ? ancestors(s, binding.nodeId).slice(1).reverse() : [];
      return {
        workspace: path.find((n) => n.type === 'workspace')?.title ?? 'Inbox',
        folderId: path.filter((n) => n.type === 'folder').at(-1)?.id,
        folder: path
          .filter((n) => n.type === 'folder')
          .map((n) => n.title)
          .join(' / '),
      };
    });
    this.tail = task.catch(() => undefined);
    return task;
  }
  private async init(): Promise<State> {
    if (this.state) return this.state;
    const loaded = await this.repo.load();
    this.savedSignature = this.signature(loaded);
    this.savePending = loaded.revision === undefined;
    const s = normalizeState(loaded);
    const stored = await this.api.storage.session.get('sessionId');
    const sessionId = typeof stored.sessionId === 'string' ? stored.sessionId : uid();
    if (typeof stored.sessionId !== 'string') await this.api.storage.session.set({ sessionId });
    if (s.session !== sessionId) {
      this.fresh = true;
      this.formerlyLive = new Set(s.bindings.map((b) => b.nodeId));
      this.beginRecovery(s);
      s.bindings = [];
      s.mappings = [];
      s.session = sessionId;
    }
    this.formerBindings = new Map((s.recoveryBindings ?? []).map((b) => [b.nodeId, b]));
    this.state = s;
    return s;
  }
  /**
   * Chrome is about to bring tabs back. Persisted, so a worker restart inside the window
   * keeps the rebinding. Tabs Chrome closed on its way out count as open before the restart.
   */
  private beginRecovery(s: State) {
    const former = new Map(
      [...(s.lastClosed?.bindings ?? []), ...s.bindings].map((b) => [b.nodeId, b]),
    );
    s.recoveryBindings = [...former.values()].map((b) => ({ ...b }));
    s.recoveryIds = [...former.keys()];
    s.recoveryUntil = Date.now() + 120000;
    this.formerBindings = new Map(s.recoveryBindings.map((b) => [b.nodeId, b]));
  }
  /** Closes entries whose tabs went with their window, remembering them for a restore. */
  private closeWithWindow(s: State, b: Binding, close: () => void) {
    const now = Date.now();
    const entry = s.nodes.find((n) => n.id === b.nodeId);
    const copy = entry && structuredClone(entry);
    close();
    if (!copy || blankPage(copy)) return;
    const keep =
      s.lastClosed && (now < (s.recoveryUntil ?? 0) || now - s.lastClosed.at < QUIT_TIME)
        ? s.lastClosed
        : { at: now, bindings: [], nodes: [] };
    const removed = !s.nodes.some((n) => n.id === copy.id);
    s.lastClosed = {
      at: now,
      bindings: [...keep.bindings.filter((x) => x.nodeId !== b.nodeId), { ...b }],
      nodes: [...keep.nodes.filter((n) => n.id !== copy.id), ...(removed ? [copy] : [])],
    };
  }
  /**
   * The entry a tab Chrome brought back belongs to. Several entries can share its address:
   * the one in the folder named like the tab's group wins, then those open before.
   */
  private restoredEntry(
    s: State,
    t: chrome.tabs.Tab,
    url: string,
    used: Set<string>,
    byId: Map<string, TreeNode>,
    groupTitle: string | undefined,
    recovering: boolean,
  ): TreeNode | undefined {
    const ids = new Set(s.recoveryIds);
    const inGroup = (n: TreeNode) =>
      !!groupTitle && !!n.parentId && byId.get(n.parentId)?.title === groupTitle;
    const found = s.nodes
      .filter(
        (n) =>
          n.type === 'tab' &&
          n.url === url &&
          !used.has(n.id) &&
          ((recovering && ids.has(n.id)) ||
            // Any saved entry will do for a tab that surely comes from before the restart.
            (!n.pending && (this.fresh || restoredTab(t)))),
      )
      .sort(
        (a, b) =>
          Number(inGroup(b)) - Number(inGroup(a)) ||
          Number(this.formerlyLive.has(b.id)) - Number(this.formerlyLive.has(a.id)) ||
          Number(ids.has(b.id)) - Number(ids.has(a.id)) ||
          a.position - b.position,
      )[0];
    if (found && (inGroup(found) || ids.has(found.id))) return found;
    // The entry went to Recently removed when Chrome closed the tab; it comes back whole.
    const gone = s.lastClosed?.nodes.find((n) => n.url === url && !byId.has(n.id));
    if (!gone) return found;
    const entry = structuredClone(gone);
    if (!entry.parentId || !byId.has(entry.parentId)) entry.parentId = landing(s);
    s.nodes.push(entry);
    byId.set(entry.id, entry);
    s.lastClosed!.nodes = s.lastClosed!.nodes.filter((n) => n.id !== entry.id);
    s.trash = s.trash?.filter((x) => x.node.id !== entry.id);
    return entry;
  }
  /**
   * The folder a Chrome group belongs to, told by the folders its tabs are filed in. A group
   * named differently is someone else's (an agent grouping the folder's only tab), not this
   * folder's group coming back after a restart.
   */
  private folderOfGroup(
    s: State,
    g: chrome.tabGroups.TabGroup,
    members: Binding[],
    byId: Map<string, TreeNode>,
  ): TreeNode | undefined {
    // Tabs Chrome restored without an address got new entries at the top; the entries
    // that kept their identity tell where the group belongs.
    const known = members.filter((b) => !this.restoredNew.has(b.nodeId));
    const counts = new Map<string, number>();
    for (const b of known.length ? known : members) {
      const parentId = byId.get(b.nodeId)?.parentId;
      if (parentId) counts.set(parentId, (counts.get(parentId) ?? 0) + 1);
    }
    return [...counts]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => byId.get(id)!)
      .find(
        (n) =>
          n?.type === 'folder' &&
          n.nativeEnabled &&
          (g.title ? g.title === n.title : counts.size === 1) &&
          !s.mappings.some((m) => m.folderId === n.id && m.windowId === g.windowId),
      );
  }
  /**
   * After an update or restart, a tab whose address moved on since the last save (mail,
   * chat and other single-page apps) still belongs to its former entry on the same site,
   * so it is not duplicated. A pinned tab only takes a formerly pinned entry; among several
   * on the site, the one that sat closest in the tab strip wins.
   */
  private formerOnSameSite(
    s: State,
    t: chrome.tabs.Tab,
    url: string,
    used: Set<string>,
    exactUrls: Set<string | undefined>,
  ) {
    const host = siteOf(url);
    if (!host) return undefined;
    let best: TreeNode | undefined;
    let distance = Infinity;
    for (const n of s.nodes) {
      const former = this.formerBindings.get(n.id);
      if (
        !former ||
        n.type !== 'tab' ||
        used.has(n.id) ||
        !s.recoveryIds?.includes(n.id) ||
        former.pinned !== t.pinned ||
        exactUrls.has(n.url) ||
        siteOf(n.url ?? '') !== host
      )
        continue;
      const d = Math.abs(former.index - t.index) + (former.windowId === t.windowId ? 0 : 1000);
      if (d < distance) {
        best = n;
        distance = d;
      }
    }
    return best;
  }
  /**
   * A tab restored without an address got a new entry. Now that its address is known, it
   * goes back to the former entry at that address, unless the new entry was already changed.
   */
  private reclaimFormer(
    s: State,
    b: Binding,
    url: string,
    byId: Map<string, TreeNode>,
    used: Set<string>,
    changed: Set<string>,
  ) {
    const own = byId.get(b.nodeId);
    if (!own || own.url === url || Date.now() >= (s.recoveryUntil ?? 0)) return;
    if (
      own.notes ||
      own.customTitle ||
      own.status ||
      own.icon ||
      own.favorite ||
      own.essential ||
      own.keepOpen ||
      // Pinned tabs get a home on their own, so only an unpinned one shows the user saved it.
      (own.home && !own.home.pinned) ||
      s.nodes.some((n) => n.parentId === own.id || n.openedFrom === own.id)
    )
      return;
    const former = s.nodes
      .filter(
        (n) =>
          n.type === 'tab' && n.url === url && !used.has(n.id) && s.recoveryIds?.includes(n.id),
      )
      .sort(
        (x, y) =>
          Number(this.formerlyLive.has(y.id)) - Number(this.formerlyLive.has(x.id)) ||
          x.position - y.position,
      )[0];
    if (!former) return;
    s.nodes = s.nodes.filter((n) => n.id !== own.id);
    byId.delete(own.id);
    used.delete(own.id);
    changed.delete(own.id);
    this.restoredNew.delete(own.id);
    b.nodeId = former.id;
    used.add(former.id);
    changed.add(former.id);
    former.pending = false;
    s.recoveryIds = s.recoveryIds?.filter((id) => id !== former.id);
  }
  /**
   * A pinned tab Chrome brings back mid-session (its window reopened while Chrome kept
   * running) is the closed pin at that address, not a second tile beside it.
   */
  private closedPin(s: State, url: string, used: Set<string>, hidden: Set<string>) {
    const pins = s.nodes.filter(
      (n) => n.type === 'tab' && n.home?.pinned && !used.has(n.id) && !hidden.has(n.id),
    );
    return pins.find((n) => n.url === url) ?? pins.find((n) => n.home!.url === url);
  }
  /**
   * An open pinned tab whose saved place is a closed pin's address is that pin. Joins the
   * tiles doubled by earlier versions; the older entry keeps its place in the grid.
   * The page a closed pin was last on does not count: a pin saved there is a separate one.
   */
  private mergeDoubledPins(s: State) {
    const bound = new Set(s.bindings.map((b) => b.nodeId));
    const closed = s.nodes.filter((n) => n.type === 'tab' && n.home?.pinned && !bound.has(n.id));
    if (!closed.length) return;
    for (const b of s.bindings) {
      if (!b.pinned) continue;
      const live = s.nodes.find((n) => n.id === b.nodeId);
      const place = live?.home?.url;
      if (
        !live ||
        !place ||
        live.notes ||
        live.customTitle ||
        live.status ||
        live.icon ||
        live.favorite ||
        live.essential ||
        live.keepOpen ||
        s.nodes.some((n) => n.parentId === live.id)
      )
        continue;
      const i = closed.findIndex((p) => p.parentId === live.parentId && p.home!.url === place);
      if (i < 0) continue;
      const pin = closed.splice(i, 1)[0]!;
      s.nodes = s.nodes.filter((n) => n !== live);
      for (const n of s.nodes) {
        if (n.openedFrom === live.id) n.openedFrom = pin.id;
        if (n.pinSource === live.id) n.pinSource = pin.id;
      }
      b.nodeId = pin.id;
      pin.pending = false;
    }
  }
  private async actual() {
    const windows = await this.api.windows.getAll({ windowTypes: ['normal'] });
    const allowed = new Set(windows.filter((w) => !w.incognito).map((w) => w.id));
    return (await this.api.tabs.query({})).filter(
      (t) => t.id != null && !transientTabs.has(t.id) && allowed.has(t.windowId) && !t.incognito,
    );
  }
  private async pull(s: State): Promise<void> {
    const changed = new Set<string>();
    const inherited = new Set<string>();
    const tabs = await this.actual();
    const liveGroups = new Set(tabs.map((t) => t.groupId));
    const groups = (await this.api.tabGroups.query({})).filter((g) => liveGroups.has(g.id));
    const tabIds = new Set(tabs.map((t) => t.id!));
    const oldBindings = [...s.bindings];
    const nodeIds = new Set(s.nodes.map((n) => n.id));
    const openWindows = new Set(tabs.map((t) => t.windowId));
    for (const b of oldBindings)
      if (!tabIds.has(b.tabId) && nodeIds.has(b.nodeId)) {
        const withWindow = this.closedWithWindow.delete(b.tabId) || !openWindows.has(b.windowId);
        if (withWindow) this.closeWithWindow(s, b, () => this.closedOutside(s, b, true));
        else this.closedOutside(s, b, false);
      }
    if (s.lastClosed && !this.fresh && tabs.length) {
      // Chrome can lose its last window and keep running; the next one is a restart too.
      if (!s.bindings.length) this.beginRecovery(s);
      else if (Date.now() >= (s.recoveryUntil ?? 0) && Date.now() - s.lastClosed.at > QUIT_TIME)
        delete s.lastClosed;
    }
    if (s.recoveryBindings && !this.fresh && Date.now() >= (s.recoveryUntil ?? 0)) {
      delete s.recoveryBindings;
      this.formerBindings.clear();
    }
    s.mappings = s.mappings.filter((m) =>
      groups.some((g) => g.id === m.groupId && g.windowId === m.windowId),
    );
    this.mergeDoubledPins(s);
    const used = new Set(s.bindings.map((b) => b.nodeId));
    // Entries an unbound tab claims by exact address are not offered to same-site fallbacks.
    const exactUrls = new Set(
      tabs
        .filter((t) => !s.bindings.some((b) => b.tabId === t.id))
        .map((t) => t.pendingUrl || this.observedUrls.get(t.id!) || t.url),
    );
    const byId = new Map(s.nodes.map((n) => [n.id, n]));
    const byTab = new Map(s.bindings.map((b) => [b.tabId, b]));
    const node = (id: string) => {
      const n = byId.get(id);
      if (!n) throw Error('This item no longer exists.');
      return n;
    };
    // Session restore reopens many tabs at once; they rebind to their entries instead.
    const preventing =
      s.preventDuplicates !== false && !this.fresh && Date.now() >= (s.recoveryUntil ?? 0);
    if (!preventing) this.newTabs.clear();
    const dropped: Dropped[] = [];
    let archived: Set<string> | undefined;
    const groupTitles = new Map(groups.map((g) => [g.id, g.title]));
    const agentIds = agentChromeGroups(s, groups);
    for (const t of tabs) {
      let b = byTab.get(t.id!);
      let reuse: TreeNode | undefined;
      const fresh = this.newTabs.get(t.id!);
      if (fresh) {
        const url = t.pendingUrl || this.observedUrls.get(t.id!) || t.url || '';
        const copy = this.copyCheck(
          s,
          t,
          url,
          fresh,
          b,
          tabs,
          byId,
          used,
          dropped,
          () => (archived ??= treeIndex(s).archived),
          agentIds,
          groupTitles,
        );
        if (copy === 'dropped') continue;
        if (copy && b) {
          // A blank new tab that went to a saved address takes over that entry.
          s.nodes = s.nodes.filter((n) => n.id !== b!.nodeId);
          byId.delete(b.nodeId);
          used.delete(b.nodeId);
          b.nodeId = copy.id;
          used.add(copy.id);
          changed.add(copy.id);
        } else if (copy) reuse = copy;
      }
      if (!b) {
        const url = t.pendingUrl || this.observedUrls.get(t.id!) || t.url || 'about:blank';
        const recovering = Date.now() < (s.recoveryUntil ?? 0);
        // Session restore can finish long after the start ("Restore pages" clicked later).
        const restored = this.fresh || recovering || restoredTab(t);
        let n =
          reuse ??
          (restored
            ? this.restoredEntry(s, t, url, used, byId, groupTitles.get(t.groupId), recovering)
            : undefined) ??
          // A page the user just opened is not a former tab that moved on. Pins are always
          // Chrome's own doing.
          ((this.fresh || recovering) && (t.pinned || !this.openedNow.has(t.id!))
            ? this.formerOnSameSite(s, t, url, used, exactUrls)
            : undefined) ??
          (t.pinned
            ? this.closedPin(s, url, used, (archived ??= treeIndex(s).archived))
            : undefined);
        if (!n) {
          n = {
            ...makeNode(
              'tab',
              (t.title || url || 'New tab').slice(0, 500),
              landing(s),
              s.nodes.length,
            ),
            url,
          };
          s.nodes.push(n);
          byId.set(n.id, n);
          const opener = this.openerOf(t, url, tabs, oldBindings, byId);
          const openerPinned = opener && oldBindings.find((b) => b.nodeId === opener.id)?.pinned;
          if (opener && openerPinned && s.groupFromPins !== false) {
            // The pin itself is not in the tree, so its tabs gather in a folder named
            // after it, first in the pin's workspace; later tabs join the same folder.
            moveNode(s, n.id, this.pinFolder(s, opener).id);
            n.openedFrom = opener.id;
            inherited.add(n.id);
          } else if (opener?.parentId) {
            // A tab opened from a link or duplicated lands beside its opener in Chrome;
            // the tree follows, even for folders without a native group.
            const siblings = children(s, opener.parentId);
            const next = siblings[siblings.findIndex((x) => x.id === opener.id) + 1];
            moveNode(s, n.id, opener.parentId, next?.id);
            n.openedFrom = opener.id;
            inherited.add(n.id);
          }
          if (fresh) fresh.nodeId = n.id;
          if (restored) this.restoredNew.add(n.id);
        }
        this.observedOpeners.delete(t.id!);
        this.linkTargets.delete(t.id!);
        this.openedNow.delete(t.id!);
        b = {
          nodeId: n.id,
          tabId: t.id!,
          windowId: t.windowId,
          groupId: t.groupId,
          index: t.index,
          pinned: t.pinned,
        };
        s.bindings.push(b);
        byTab.set(b.tabId, b);
        used.add(n.id);
        changed.add(n.id);
        s.recoveryIds = s.recoveryIds?.filter((id) => id !== n.id);
      }
      // Chrome can temporarily report an empty URL while committing navigation.
      // Preserve the last observed address until a non-empty URL arrives.
      const observedUrl = t.pendingUrl || this.observedUrls.get(t.id!) || t.url;
      if (observedUrl && this.restoredNew.has(b.nodeId))
        this.reclaimFormer(s, b, observedUrl, byId, used, changed);
      const n = node(b.nodeId);
      if (observedUrl && n.url !== observedUrl) changed.add(n.id);
      n.pageTitle = t.title?.slice(0, 500) || n.pageTitle;
      n.title = (n.customTitle || t.title || n.title).slice(0, 500);
      n.url = observedUrl || n.url;
      const nativeAccessed = (t as chrome.tabs.Tab & { lastAccessed?: number }).lastAccessed;
      if (typeof nativeAccessed === 'number' && Number.isFinite(nativeAccessed))
        n.lastAccessed = Math.max(n.lastAccessed ?? 0, nativeAccessed);
      n.pending = false;
      // Pinning makes a durable place; retain it after Chrome closes the tab.
      if (t.pinned && !n.home && n.url && reopenable(n.url)) this.savePlace(s, n);
      if (n.home) n.home.pinned = t.pinned;
    }
    if (dropped.length) {
      for (const d of dropped) {
        await this.api.tabs.remove(d.tabId).catch(() => {
          // Already closed.
        });
        if (!d.active) continue;
        await this.api.windows.update(d.to.windowId, { focused: true }).catch(() => {});
        await this.api.tabs.update(d.to.tabId, { active: true }).catch(() => {});
        const target = byId.get(d.to.nodeId);
        if (target) target.lastAccessed = Date.now();
      }
      const closed = new Set(dropped.map((d) => d.tabId));
      tabs.splice(0, tabs.length, ...tabs.filter((t) => !closed.has(t.id!)));
    }
    // Recover physical group mappings using member identity, never group titles.
    const membersOf = (g: chrome.tabGroups.TabGroup) =>
      tabs
        .filter((t) => t.groupId === g.id)
        .map((t) => byTab.get(t.id!)!)
        .filter(Boolean);
    for (const g of groups) {
      let m = s.mappings.find((m) => m.groupId === g.id && m.windowId === g.windowId);
      if (!m) {
        let folder = this.folderOfGroup(s, g, membersOf(g), byId);
        if (!folder) {
          folder = {
            ...makeNode('folder', (g.title || 'Chrome group').slice(0, 500), INBOX, s.nodes.length),
            nativeEnabled: true,
            importedGroup: true,
            color: g.color as Color,
            expanded: !g.collapsed,
          };
          s.nodes.push(folder);
          byId.set(folder.id, folder);
          if (Date.now() < (s.recoveryUntil ?? 0)) this.provisional.add(folder.id);
        }
        m = {
          folderId: folder.id,
          groupId: g.id,
          windowId: g.windowId,
          title: g.title ?? '',
          color: g.color as Color,
          collapsed: g.collapsed,
        };
        s.mappings.push(m);
      } else {
        if (this.provisional.has(m.folderId)) {
          // Made before its tabs had addresses; now they tell where the group belongs.
          const own = m.folderId;
          const moved = membersOf(g).filter((b) => node(b.nodeId).parentId !== own);
          const home = moved.length ? this.folderOfGroup(s, g, moved, byId) : undefined;
          if (home) {
            this.provisional.delete(own);
            m.folderId = home.id;
          }
        }
        const folder = node(m.folderId);
        if (m.title !== (g.title ?? '')) folder.title = (g.title || 'Chrome group').slice(0, 500);
        if (m.color !== g.color) folder.color = g.color as Color;
        if (m.collapsed !== g.collapsed) folder.expanded = !g.collapsed;
        m.title = g.title ?? '';
        m.color = g.color as Color;
        m.collapsed = g.collapsed;
      }
    }
    const shifted = new Map<string, { parentId: string | null; windowId: number }>();
    const wasOpen = new Set(oldBindings.map((b) => b.tabId));
    // Where each open tab was at the previous sync; the loop below overwrites bindings.
    const before = new Map(
      oldBindings.map((b) => [
        b.tabId,
        { windowId: b.windowId, index: b.index, parentId: byId.get(b.nodeId)?.parentId },
      ]),
    );
    for (const t of tabs) {
      const b = byTab.get(t.id!)!;
      const n = node(b.nodeId);
      const mapped = s.mappings.find((m) => m.groupId === t.groupId && m.windowId === t.windowId);
      if (mapped) {
        if (n.parentId !== mapped.folderId && wasOpen.has(t.id!))
          this.noteBorrowed(s, n, node(mapped.folderId), byId);
        n.parentId = mapped.folderId;
      } else if (
        b.groupId !== -1 &&
        t.groupId === -1 &&
        node(n.parentId!).nativeEnabled &&
        !t.pinned
      )
        n.parentId = INBOX;
      // External ordering affects live siblings in the same physical window only.
      if (
        oldBindings.some(
          (old) => old.tabId === t.id && old.windowId === t.windowId && old.index !== t.index,
        )
      )
        shifted.set(`${n.parentId}:${t.windowId}`, { parentId: n.parentId, windowId: t.windowId });
      Object.assign(b, {
        windowId: t.windowId,
        groupId: t.groupId,
        index: t.index,
        pinned: t.pinned,
        active: t.active,
        discarded: t.discarded,
        audible: t.audible,
        muted: !!t.mutedInfo?.muted,
      });
      if (n.keepAwake && t.autoDiscardable)
        void this.api.tabs.update(t.id!, { autoDiscardable: false }).catch(() => {});
    }
    // The tree is the order the user keeps. Only a tab the user dragged in the Chrome
    // strip moves in it; other tabs opening, closing or joining a group shift indexes
    // without reordering anything. Folders and saved tabs keep their places.
    for (const { parentId, windowId } of shifted.values()) {
      const members = s.bindings
        .filter((b) => b.windowId === windowId && byId.get(b.nodeId)?.parentId === parentId)
        .map((b) => {
          const was = before.get(b.tabId);
          const same = !!was && was.windowId === windowId && was.parentId === parentId;
          return {
            id: b.nodeId,
            position: node(b.nodeId).position,
            index: b.index,
            ...(same ? { before: was.index } : {}),
            ...(was && !same ? { arrived: true } : {}),
          };
        });
      for (const [id, position] of followChromeMoves(members)) node(id).position = position;
    }
    const recovering = Date.now() < (s.recoveryUntil ?? 0);
    // Former entries of tabs that did not come back are closed, but not while Chrome
    // still restores tabs without an address: those tabs may be them.
    const addressless = tabs.some((t) => !(t.pendingUrl || this.observedUrls.get(t.id!) || t.url));
    if (this.fresh || (this.formerlyLive.size && !(recovering && addressless))) {
      if (!(recovering && addressless)) {
        for (const id of this.formerlyLive)
          if (!s.bindings.some((b) => b.nodeId === id) && s.nodes.some((n) => n.id === id)) {
            const close = () => {
              if (!this.dropAgentTab(s, getNode(s, id))) closeNode(s, id);
            };
            const former = this.formerBindings.get(id);
            if (former) this.closeWithWindow(s, former, close);
            else close();
          }
        this.formerlyLive.clear();
      }
      this.fresh = false;
    }
    if (!recovering) {
      this.restoredNew.clear();
      this.provisional.clear();
    }
    for (const id of changed) {
      if (inherited.has(id)) continue; // Like duplicates, opener-placed tabs stay put.
      // A rule would pull the tab out of the group its agent works in.
      if (agentIds.has(s.bindings.find((b) => b.nodeId === id)?.groupId ?? -1)) continue;
      const n = node(id);
      const target = ruleDestination(s, n);
      // Already in its rule folder: keep its place instead of moving it to the end.
      if (target && target !== n.parentId) moveNode(s, id, target);
    }
    for (const n of s.nodes)
      if (n.borrowedFrom && !byId.get(n.parentId!)?.importedGroup) delete n.borrowedFrom;
    // Pins live in the grid, not the tree, so a pin folder whose tabs were all pinned looks
    // empty. Its pins move up to where the folder was, and the emptied folder goes below.
    const pins = new Set(pinEntries(s).map((n) => n.id));
    for (const f of s.nodes.filter((n) => n.type === 'folder' && n.pinSource && n.parentId)) {
      const inside = children(s, f.id);
      if (inside.length && inside.every((n) => pins.has(n.id)))
        for (const n of inside) moveNode(s, n.id, f.parentId!, f.id);
    }
    this.pruneFolders(s);
    initializePinOrder(s);
  }
  /**
   * A tab closed in Chrome itself, by the user or by the agent that opened it. An agent's own
   * tabs go with it. Others follow the Tabs closed in Chrome setting; closing a whole window
   * (or Chrome) always follows the workspace, so a restart never empties the tree.
   */
  private closedOutside(s: State, b: Binding, withWindow: boolean) {
    const n = getNode(s, b.nodeId);
    // A closed blank page leaves nothing behind, not a saved "New tab" link.
    if (blankPage(n)) return closeNode(s, n.id, 'remove');
    if (!b.pinned && this.dropAgentTab(s, n)) return;
    if (n.borrowedFrom) {
      // The agent closed a tab it took from a folder: its entry goes back there first.
      const agent = this.agentGroupOf(s, n);
      if (agent) this.returnBorrowed(s, [agent], n.id);
    }
    const mode = s.closedInChrome ?? 'workspace';
    const drop =
      mode !== 'workspace' &&
      !withWindow &&
      !b.pinned &&
      !n.home?.pinned &&
      !userKept(n) &&
      (mode === 'all' || !n.home || !!n.home.auto);
    closeNode(s, n.id, drop ? 'removeSaved' : undefined);
  }
  private agentGroupOf(s: State, n: TreeNode): TreeNode | undefined {
    const byId = new Map(s.nodes.map((x) => [x.id, x]));
    return ancestors(s, n.id).find((x) => isAgentGroup(s, x, byId));
  }
  /**
   * Removes a closed tab an agent opened for itself. Tabs taken from your folders, saved
   * links and entries you marked are not the agent's to delete.
   */
  private dropAgentTab(s: State, n: TreeNode): boolean {
    if (userKept(n) || (n.home && (!n.home.auto || n.home.pinned))) return false;
    if (n.borrowedFrom && s.nodes.find((x) => x.id === n.borrowedFrom!.parentId)?.type === 'folder')
      return false;
    if (!this.agentGroupOf(s, n)) return false;
    closeNode(s, n.id, 'remove');
    return true;
  }
  private pruneFolders(s: State) {
    // Only disposable Chrome imports and emptied pin folders are pruned. Saved/pending
    // tabs, nested folders, rules and user metadata make a folder worth retaining, and so
    // does a tab an agent borrowed from it, which goes back there later.
    const parents = new Set(s.nodes.map((n) => n.parentId));
    const returnTargets = new Set(s.nodes.map((n) => n.borrowedFrom?.parentId));
    const mappedFolders = new Set(s.mappings.map((m) => m.folderId));
    const ruleFolders = new Set(s.rules?.map((r) => r.folderId));
    const keepsContent = (n: TreeNode) =>
      parents.has(n.id) ||
      returnTargets.has(n.id) ||
      mappedFolders.has(n.id) ||
      ruleFolders.has(n.id) ||
      !!(
        n.notes ||
        n.status ||
        n.icon ||
        n.favorite ||
        n.essential ||
        n.archived ||
        n.pinnedFolder
      );
    s.nodes = s.nodes.filter(
      (n) =>
        n.type !== 'folder' ||
        ((n.importedGroup ? keepsContent(n) || n.parentId !== INBOX : true) &&
          (n.pinSource ? keepsContent(n) : true)),
    );
  }
  /**
   * Prevent duplicates, for a tab Chrome just opened: 'dropped' when the address is open in
   * another tab (that tab is shown instead and this one closes), the saved entry the tab
   * should become, or nothing. Each address is checked once; blank tabs wait for one.
   */
  private copyCheck(
    s: State,
    t: chrome.tabs.Tab,
    url: string,
    fresh: NewTab,
    b: Binding | undefined,
    tabs: chrome.tabs.Tab[],
    byId: Map<string, TreeNode>,
    used: Set<string>,
    dropped: Dropped[],
    archived: () => Set<string>,
    agentIds: Set<number>,
    groupTitles: Map<number, string | undefined>,
  ): 'dropped' | TreeNode | undefined {
    const now = Date.now();
    const forget = () => void this.newTabs.delete(t.id!);
    const web = /^https?:\/\//i.test(url);
    // A new tab page or a blank tab: the clock starts when it goes somewhere.
    if (!web) fresh.until = now + NEW_TAB_WINDOW;
    else if (now > fresh.until) return forget();
    // An agent may open the same page as often as it needs, also from a page of its own.
    if (agentIds.has(t.groupId)) return forget();
    const openerId = t.openerTabId ?? this.observedOpeners.get(t.id!);
    const opener = openerId == null ? undefined : tabs.find((x) => x.id === openerId);
    if (opener && t.groupId === -1 && agentIds.has(opener.groupId)) return forget();
    // Only the entry made for this tab here; anything else came from the user or a command.
    if (b && b.nodeId !== fresh.nodeId) return forget();
    if (!web || fresh.checked === url) return;
    if (t.pinned) return forget();
    // Chrome's Duplicate puts the copy right after the original, without an opener.
    if (!b && (t.openerTabId ?? this.observedOpeners.get(t.id!)) == null) {
      const left = tabs.find((x) => x.windowId === t.windowId && x.index === t.index - 1);
      if (left && left.groupId === t.groupId && (left.pendingUrl || left.url) === url)
        return forget();
    }
    // A tab no page opened, in the background or while an agent works, may be about to join
    // the agent's group. The group gets its name last, and until then may carry the
    // placeholder the panel gave it.
    const grouped = t.groupId !== -1;
    const unnamed = grouped && !groupTitles.get(t.groupId);
    const byExtension = !opener && (grouped || !t.active || agentIds.size > 0);
    if (unnamed || byExtension) {
      fresh.waiting = now < fresh.settles;
      if (fresh.waiting) return;
    }
    fresh.checked = url;
    // The entry made for a blank tab goes with it, unless the user already changed it.
    const own = b ? byId.get(b.nodeId) : undefined;
    if (
      own &&
      (own.home ||
        own.notes ||
        own.customTitle ||
        own.status ||
        own.icon ||
        own.favorite ||
        own.essential ||
        own.keepOpen ||
        s.nodes.some((n) => n.parentId === own.id))
    )
      return forget();
    // Nor is the user sent to a page an agent is working on.
    const live = new Set(tabs.filter((x) => !agentIds.has(x.groupId)).map((x) => x.id));
    const agentFolders = new Set(
      s.mappings.filter((m) => agentIds.has(m.groupId)).map((m) => m.folderId),
    );
    const gone = new Set(dropped.map((d) => d.tabId));
    const open = s.bindings
      .filter(
        (x) =>
          x.tabId !== t.id &&
          live.has(x.tabId) &&
          !gone.has(x.tabId) &&
          byId.get(x.nodeId)?.url === url,
      )
      .sort(
        (a, c) =>
          Number(c.windowId === t.windowId) - Number(a.windowId === t.windowId) ||
          (byId.get(c.nodeId)!.lastAccessed ?? 0) - (byId.get(a.nodeId)!.lastAccessed ?? 0),
      )[0];
    if (open) {
      forget();
      dropped.push({ tabId: t.id!, to: open, active: !!t.active });
      if (b) {
        s.bindings = s.bindings.filter((x) => x !== b);
        s.nodes = s.nodes.filter((n) => n.id !== b.nodeId);
        byId.delete(b.nodeId);
        used.delete(b.nodeId);
      }
      if (t.active) this.focus(s, open.nodeId);
      return 'dropped';
    }
    const hidden = archived();
    const saved = s.nodes
      .filter(
        (n) =>
          n.type === 'tab' &&
          !used.has(n.id) &&
          !n.home?.pinned &&
          !hidden.has(n.id) &&
          !agentFolders.has(n.parentId!) &&
          (n.url === url || n.home?.url === url),
      )
      .sort(
        (a, c) =>
          Number(!!a.pending) - Number(!!c.pending) ||
          (c.lastAccessed ?? 0) - (a.lastAccessed ?? 0),
      )[0];
    if (!saved) return;
    forget();
    saved.pending = false;
    saved.lastAccessed = now;
    if (t.active) this.focus(s, saved.id);
    return saved;
  }
  /** Shows an entry in the panel: its workspace, the folders above it and the row. */
  private focus(s: State, id: string) {
    for (const n of ancestors(s, id)) n.expanded = true;
    s.focusRequest = { id, token: uid(), at: Date.now() };
  }
  /** The folder gathering tabs opened from a pin; created first in the pin's workspace. */
  private pinFolder(s: State, pin: TreeNode): TreeNode {
    const existing = s.nodes.find(
      (n) => n.type === 'folder' && n.pinSource === pin.id && !n.archived,
    );
    if (existing) return existing;
    const ws = workspace(s, pin.id).id;
    const folder = { ...makeNode('folder', pin.title, ws, 0), pinSource: pin.id };
    s.nodes.push(folder);
    moveNode(s, folder.id, ws, children(s, ws).find((n) => n.id !== folder.id)?.id);
    return folder;
  }
  /** The live tab a new tab came from: its Chrome opener, or the original of a duplicate. */
  private openerOf(
    t: chrome.tabs.Tab,
    url: string,
    tabs: chrome.tabs.Tab[],
    oldBindings: Binding[],
    byId: Map<string, TreeNode>,
  ): TreeNode | undefined {
    const openerTabId = this.linkTargetsWatched
      ? this.linkTargets.get(t.id!)
      : (t.openerTabId ?? this.observedOpeners.get(t.id!));
    let binding =
      openerTabId == null ? undefined : oldBindings.find((b) => b.tabId === openerTabId);
    if (!binding) {
      // Chrome's "Duplicate" sets no opener; the copy sits right after its original.
      const left = tabs.find((x) => x.windowId === t.windowId && x.index === t.index - 1);
      const original = left ? oldBindings.find((b) => b.tabId === left.id) : undefined;
      if (original && left!.groupId === t.groupId && byId.get(original.nodeId)?.url === url)
        binding = original;
    }
    return binding ? byId.get(binding.nodeId) : undefined;
  }
  /**
   * Chrome closes a window with its last tab, and quits with its last window. Before
   * closing tabs, a window that would be left empty gets a new active tab.
   */
  private async keepWindowsOpen(tabIds: number[]) {
    const closing = new Set(tabIds);
    if (!closing.size) return;
    const tabs = await this.api.tabs.query({});
    const windows = new Set(tabs.filter((t) => closing.has(t.id!)).map((t) => t.windowId));
    for (const windowId of windows)
      if (tabs.filter((t) => t.windowId === windowId).every((t) => closing.has(t.id!)))
        await this.api.tabs.create({ windowId, active: true });
  }

  /**
   * Chrome moved an existing tab into a group made outside the panel (an agent such as
   * Claude in Chrome takes the tab it works on into its own group). Remember the folder
   * and the entry after it, once, so the tab can go back when the group closes.
   */
  private noteBorrowed(s: State, n: TreeNode, to: TreeNode, byId: Map<string, TreeNode>) {
    if (n.type !== 'tab' || n.borrowedFrom || !to.importedGroup || !n.parentId) return;
    const from = byId.get(n.parentId);
    if (!from || from.type === 'tab' || isAgentGroup(s, from, byId)) return;
    const siblings = children(s, from.id);
    const next = siblings[siblings.findIndex((x) => x.id === n.id) + 1];
    n.borrowedFrom = { parentId: from.id, ...(next ? { beforeId: next.id } : {}) };
  }
  /**
   * Puts the tabs agents borrowed back where they were. A folder that no longer exists
   * sends the tab to the workspace instead. Chrome regroups them when the tree is applied.
   */
  private returnBorrowed(s: State, folders: TreeNode[], only?: string): number {
    const inside = new Set(folders.flatMap((f) => subtree(s, f.id).map((n) => n.id)));
    let count = 0;
    for (const n of s.nodes.filter(
      (n) => inside.has(n.id) && n.borrowedFrom && (!only || n.id === only),
    )) {
      const { parentId, beforeId } = n.borrowedFrom!;
      delete n.borrowedFrom;
      const home = s.nodes.find((x) => x.id === parentId && x.type !== 'tab');
      const target = home && !inside.has(home.id) ? home.id : workspace(s, n.id).id;
      const before = children(s, target).some((x) => x.id === beforeId) ? beforeId : undefined;
      moveNode(s, n.id, target, before);
      count++;
    }
    return count;
  }
  /**
   * Closes the open tabs of agent groups. Tabs the agent borrowed go back to their folders
   * first. Closed tabs go to Recently removed, saved links and Keep open tabs stay, and a
   * Chrome-made group left empty goes with its tabs. With `clear` (the user asked for it)
   * links left over from tabs that already closed go too, except pins and entries you marked.
   */
  private async closeAgentTabs(
    s: State,
    folders: TreeNode[],
    clear = false,
  ): Promise<{ closed: number; returned: number }> {
    const returned = this.returnBorrowed(s, folders);
    const byId = new Map(s.nodes.map((n) => [n.id, n]));
    const inside = new Set(folders.flatMap((f) => subtree(s, f.id).map((n) => n.id)));
    const closing = s.bindings.filter(
      (b) => inside.has(b.nodeId) && !b.pinned && !byId.get(b.nodeId)?.keepOpen,
    );
    const live = new Set(s.bindings.map((b) => b.nodeId));
    const leftovers = s.nodes.filter(
      (n) =>
        clear &&
        n.type === 'tab' &&
        inside.has(n.id) &&
        !live.has(n.id) &&
        !n.home?.pinned &&
        !userKept(n),
    );
    if (!closing.length && !leftovers.length && !returned) return { closed: 0, returned };
    await this.keepWindowsOpen(closing.map((b) => b.tabId));
    for (const b of closing) {
      await this.api.tabs.remove(b.tabId).catch(() => {
        // Already closed in Chrome; the entry is removed either way.
      });
      closeNode(s, b.nodeId, clear && !userKept(byId.get(b.nodeId)!) ? 'removeSaved' : 'remove');
    }
    for (const n of leftovers) closeNode(s, n.id, 'removeSaved');
    const parents = new Set(s.nodes.map((n) => n.parentId));
    const emptied = new Set(
      folders.filter((f) => f.importedGroup && !parents.has(f.id)).map((f) => f.id),
    );
    s.nodes = s.nodes.filter((n) => !emptied.has(n.id));
    s.mappings = s.mappings.filter((m) => !emptied.has(m.folderId));
    for (const id of emptied) delete s.agentActivity?.[id];
    this.invalidate();
    return { closed: closing.length, returned };
  }

  /** Pins or unpins a tab (in Chrome too, when it is open) or a folder. */
  private async setPinned(s: State, id: string, pinned: boolean) {
    const n = getNode(s, id);
    if (n.type === 'folder') return setFolderPinned(s, id, pinned);
    if (n.type !== 'tab') throw new Error('Choose a tab or folder.');
    const b = s.bindings.find((b) => b.nodeId === id);
    if (!b) {
      if (!n.home) this.savePlace(s, n);
      n.home!.pinned = pinned;
      return;
    }
    // Avoid projecting a grouped tab back into its native group while Chrome
    // moves it into the pinned strip. Keep its logical folder unchanged.
    if (pinned && b.groupId !== -1) {
      await this.api.tabs.ungroup(b.tabId);
      b.groupId = -1;
    }
    await this.api.tabs.update(b.tabId, { pinned });
    const tab = await this.api.tabs.get(b.tabId);
    if (tab.pinned !== pinned)
      throw new Error(
        pinned
          ? 'Chrome did not pin the tab. Try again after finishing any tab drag.'
          : 'Chrome did not unpin the tab. Try again after finishing any tab drag.',
      );
    b.pinned = tab.pinned;
    b.groupId = tab.groupId;
    b.index = tab.index;
    if (pinned && !n.home) this.savePlace(s, n);
    if (n.home) n.home.pinned = pinned;
  }
  private savePlace(s: State, n: TreeNode) {
    if (n.type !== 'tab' || !n.url || !reopenable(n.url))
      throw new Error('This address cannot be saved.');
    n.home = {
      url: n.url,
      title: n.title,
      pinned: s.bindings.find((b) => b.nodeId === n.id)?.pinned ?? n.home?.pinned ?? false,
      at: Date.now(),
      ...(n.home?.url === n.url && n.home.allowTemporary ? { allowTemporary: true } : {}),
    };
    n.pending = false;
  }
  private async openTab(s: State, n: TreeNode, home = false, active = true, windowId?: number) {
    if (n.type !== 'tab') return;
    const b = s.bindings.find((b) => b.nodeId === n.id);
    const url = home ? n.home?.url : (n.home?.url ?? n.url);
    if ((!b || home) && url && temporaryHome(url) && !n.home?.allowTemporary)
      throw Error('Review this sign-in address in the saved address settings before reopening it.');
    if (b) {
      if (active) await this.api.windows.update(b.windowId, { focused: true });
      await this.api.tabs.update(b.tabId, {
        ...(active ? { active: true } : {}),
        ...(home && url ? { url } : {}),
      });
      if (home && url) n.url = url;
    } else {
      if (!url || !reopenable(url)) throw new Error('Chrome cannot reopen this address.');
      // The same address is already open somewhere: go there instead of a second copy.
      const looking = active && s.switchToExisting !== false && /^https?:/.test(url);
      // A page an agent works on is left to it.
      const agentIds = looking
        ? agentChromeGroups(s, await this.api.tabGroups.query({}))
        : new Set<number>();
      const existing = looking
        ? s.bindings.find((x) => {
            if (agentIds.has(x.groupId)) return false;
            const other = s.nodes.find((o) => o.id === x.nodeId);
            return other?.url === url;
          })
        : undefined;
      if (existing) {
        await this.api.windows.update(existing.windowId, { focused: true });
        await this.api.tabs.update(existing.tabId, { active: true });
        n.lastAccessed = Date.now();
        return;
      }
      const t = await this.api.tabs.create({
        url,
        windowId:
          windowId ?? (await this.api.windows.getLastFocused({ windowTypes: ['normal'] })).id,
        active,
        pinned: n.home?.pinned ?? false,
      });
      s.bindings.push({
        nodeId: n.id,
        tabId: t.id!,
        windowId: t.windowId,
        groupId: t.groupId,
        index: t.index,
        pinned: t.pinned,
      });
      n.url = url;
      n.pending = false;
    }
    n.lastAccessed = Date.now();
  }
  private snapshot(s: State, title: string, id?: string): TreeSnapshot {
    const nodes = id ? subtree(s, id) : s.nodes;
    const ids = new Set(nodes.map((n) => n.id));
    return {
      id: uid(),
      title,
      at: Date.now(),
      workspaceId: id,
      nodes: id
        ? structuredClone(nodes)
        : shareUnchanged(structuredClone(nodes), s.history?.at(-1)),
      rules: structuredClone((s.rules ?? []).filter((r) => ids.has(r.folderId))),
      liveNodeIds: s.bindings.filter((b) => ids.has(b.nodeId)).map((b) => b.nodeId),
    };
  }
  /** The undo/redo entry for a step that turned `before` into `after`. */
  private withDropIds(before: TreeSnapshot, after: TreeNode[]): TreeSnapshot {
    const had = new Set(before.nodes.map((n) => n.id));
    return { ...before, dropIds: after.filter((n) => !had.has(n.id)).map((n) => n.id) };
  }
  private async project(s: State): Promise<void> {
    const byId = new Map(s.nodes.map((n) => [n.id, n]));
    const node = (id: string) => {
      const n = byId.get(id);
      if (!n) throw Error('This item no longer exists.');
      return n;
    };
    for (const b of s.bindings) {
      const n = node(b.nodeId);
      const parent = node(n.parentId!);
      const desired = s.mappings.find((m) => m.folderId === parent.id && m.windowId === b.windowId);
      if (
        b.groupId !== -1 &&
        (!parent.nativeEnabled || (desired && b.groupId !== desired.groupId))
      ) {
        await this.api.tabs.ungroup(b.tabId);
        b.groupId = -1;
      }
    }
    for (const folder of s.nodes.filter((n) => n.type === 'folder' && n.nativeEnabled)) {
      const members = s.bindings.filter((b) => node(b.nodeId).parentId === folder.id && !b.pinned);
      for (const windowId of new Set(members.map((b) => b.windowId))) {
        const windowMembers = members.filter((b) => b.windowId === windowId);
        let m = s.mappings.find((m) => m.folderId === folder.id && m.windowId === windowId);
        if (!m) {
          const groupId = await this.api.tabs.group({
            tabIds: windowMembers.map((b) => b.tabId) as [number, ...number[]],
            createProperties: { windowId },
          });
          m = {
            folderId: folder.id,
            windowId,
            groupId,
            title: '',
            color: 'grey',
            collapsed: false,
          };
          s.mappings.push(m);
          windowMembers.forEach((b) => (b.groupId = groupId));
        } else {
          const missing = windowMembers.filter((b) => b.groupId !== m!.groupId);
          if (missing.length) {
            await this.api.tabs.group({
              groupId: m.groupId,
              tabIds: missing.map((b) => b.tabId) as [number, ...number[]],
            });
            missing.forEach((b) => (b.groupId = m!.groupId));
          }
        }
        if (
          m.title !== folder.title ||
          m.color !== folder.color ||
          m.collapsed !== !folder.expanded
        ) {
          await this.api.tabGroups.update(m.groupId, {
            title: folder.title,
            color: folder.color,
            collapsed: !folder.expanded,
          });
          Object.assign(m, {
            title: folder.title,
            color: folder.color,
            collapsed: !folder.expanded,
          });
        }
      }
    }
    s.mappings = s.mappings.filter((m) =>
      s.nodes.some((n) => n.id === m.folderId && n.nativeEnabled),
    );
  }
  private async deleteContainer(s: State, id: string, withContents = false) {
    const n = getNode(s, id);
    if (n.type === 'tab' || n.id === INBOX) throw Error('The Inbox cannot be deleted.');
    if (withContents) {
      // Everything inside goes: open tabs close in Chrome, saved links land in the trash,
      // nested folders with their rules and native mappings disappear. Undo restores it.
      const inside = subtree(s, id).filter((x) => x.id !== id);
      const ids = new Set(inside.map((x) => x.id));
      const tabIds = s.bindings.filter((b) => ids.has(b.nodeId)).map((b) => b.tabId);
      if (tabIds.length) {
        await this.keepWindowsOpen(tabIds);
        for (const tabId of tabIds) await this.api.tabs.remove(tabId).catch(() => {});
      }
      s.bindings = s.bindings.filter((b) => !ids.has(b.nodeId));
      s.trash = [
        ...inside
          .filter((x) => x.type === 'tab')
          .map((x) => ({ id: uid(), at: Date.now(), node: structuredClone(x) })),
        ...(s.trash ?? []),
      ].slice(0, 100);
      ids.add(id);
      s.nodes = s.nodes.filter((x) => !ids.has(x.id));
      s.rules = s.rules?.filter((r) => !ids.has(r.folderId));
      s.mappings = s.mappings.filter((m) => !ids.has(m.folderId));
      return;
    }
    // Ungroup surviving tabs before changing the tree. Never close a browser tab.
    for (const m of s.mappings.filter((m) => m.folderId === id)) {
      const ids = s.bindings
        .filter((b) => b.groupId === m.groupId && b.windowId === m.windowId)
        .map((b) => b.tabId);
      if (ids.length) {
        await this.api.tabs.ungroup(ids as [number, ...number[]]);
        s.bindings.filter((b) => ids.includes(b.tabId)).forEach((b) => (b.groupId = -1));
      }
    }
    for (const child of s.nodes.filter((item) => item.parentId === id))
      child.parentId = n.parentId ?? INBOX;
    if (s.activeWorkspace === id) delete s.activeWorkspace;
    if (s.startWorkspace === id) delete s.startWorkspace;
    s.nodes = s.nodes.filter((item) => item.id !== id);
    s.rules = s.rules?.filter((r) => r.folderId !== id);
    s.mappings = s.mappings.filter((m) => m.folderId !== id);
  }
  /**
   * Removes workspaces (never Inbox, the one that always stays). With `moveTo`, their folders
   * and tabs join that workspace after its own items; without it, they go with the workspace.
   */
  private async removeWorkspaces(s: State, ids: string[], moveTo?: string) {
    const targets = [...new Set(ids)].map((id) => getNode(s, id));
    if (targets.some((n) => n.type !== 'workspace')) throw Error('Choose workspaces to remove.');
    if (targets.some((n) => n.id === INBOX)) throw Error('The Inbox cannot be deleted.');
    const gone = new Set(targets.map((n) => n.id));
    if (moveTo !== undefined) {
      const into = getNode(s, moveTo);
      if (into.type !== 'workspace' || gone.has(into.id))
        throw Error('Choose a workspace that stays.');
      let position = Math.max(-1, ...children(s, into.id).map((n) => n.position)) + 1;
      for (const from of targets)
        for (const child of children(s, from.id)) {
          child.parentId = into.id;
          // Pinned tiles keep their size; the grid moves any that overlap to a free cell.
          child.position = position++;
        }
      s.nodes = s.nodes.filter((n) => !gone.has(n.id));
    } else for (const n of targets) await this.deleteContainer(s, n.id, true);
    if (s.activeWorkspace && gone.has(s.activeWorkspace)) s.activeWorkspace = moveTo;
    if (s.startWorkspace && gone.has(s.startWorkspace)) delete s.startWorkspace;
    children(s, null).forEach((n, index) => (n.position = index));
  }
  /**
   * Joins two folders: everything inside `id` (tabs, links, subfolders) moves to the end of
   * `targetId`, rules and agent returns follow it, and the emptied folder goes. Open tabs
   * leave the old Chrome group and join the target's group when it has one.
   */
  private async mergeFolders(s: State, id: string, targetId: string) {
    const from = getNode(s, id);
    const to = getNode(s, targetId);
    if (from.type !== 'folder' || to.type !== 'folder') throw Error('Choose two folders to merge.');
    if (from.id === to.id) throw Error('Choose a different folder to merge into.');
    if (subtree(s, from.id).some((n) => n.id === to.id))
      throw Error('A folder cannot be merged into a folder inside it.');
    for (const m of s.mappings.filter((m) => m.folderId === from.id)) {
      const tabIds = s.bindings
        .filter((b) => b.groupId === m.groupId && b.windowId === m.windowId)
        .map((b) => b.tabId);
      if (tabIds.length) {
        await this.api.tabs.ungroup(tabIds as [number, ...number[]]).catch(() => {});
        s.bindings.filter((b) => tabIds.includes(b.tabId)).forEach((b) => (b.groupId = -1));
      }
    }
    for (const child of children(s, from.id)) {
      moveNode(s, child.id, to.id);
      if (child.placedIn === from.id) child.placedIn = to.id;
    }
    for (const n of s.nodes)
      if (n.borrowedFrom?.parentId === from.id) n.borrowedFrom = { parentId: to.id };
    for (const r of s.rules ?? []) if (r.folderId === from.id) r.folderId = to.id;
    if (from.notes && from.notes !== to.notes)
      to.notes = to.notes ? `${to.notes}\n\n${from.notes}` : from.notes;
    for (const key of ['status', 'icon'] as const) if (!to[key] && from[key]) to[key] = from[key];
    if (from.favorite) to.favorite = true;
    if (from.essential) to.essential = true;
    to.expanded = true;
    to.updatedAt = Date.now();
    s.nodes = s.nodes.filter((n) => n.id !== from.id);
    s.mappings = s.mappings.filter((m) => m.folderId !== from.id);
    delete s.agentActivity?.[from.id];
    this.focus(s, to.id);
  }
  /**
   * Puts the contents of repeated folders back into their originals. An open tab takes over
   * the saved entry with its address there, so nothing closes and no link doubles.
   */
  private async mergeCopies(s: State, ids: string[]) {
    const focus = s.focusRequest;
    const wanted = new Set(ids);
    const found = copiedFolders(s).filter((x) => wanted.has(x.copy.id));
    if (found.length !== wanted.size)
      throw Error('The folders changed since this list was made. Check it again.');
    for (const { copy, original } of found) {
      const live = new Set(s.bindings.map((b) => b.nodeId));
      const kept = subtree(s, original.id).filter((n) => n.type === 'tab');
      const taken = new Set<string>();
      for (const n of children(s, copy.id)) {
        if (n.type !== 'tab' || userKept(n) || children(s, n.id).length) continue;
        const same = kept.find(
          (x) => !taken.has(x.id) && !live.has(x.id) && (x.url === n.url || x.home?.url === n.url),
        );
        const repeated = same ?? (live.has(n.id) ? undefined : kept.find((x) => x.url === n.url));
        if (!repeated) continue;
        const b = s.bindings.find((b) => b.nodeId === n.id);
        if (b) {
          b.nodeId = repeated.id;
          repeated.url = n.url;
          repeated.pending = false;
          repeated.lastAccessed = Math.max(repeated.lastAccessed ?? 0, n.lastAccessed ?? 0);
          taken.add(repeated.id);
        }
        for (const x of s.nodes) if (x.openedFrom === n.id) x.openedFrom = repeated.id;
        s.nodes = s.nodes.filter((x) => x.id !== n.id);
      }
      const expanded = original.expanded;
      await this.mergeFolders(s, copy.id, original.id);
      original.expanded = expanded;
    }
    s.focusRequest = focus;
  }
  private async run(c: Command): Promise<State | string> {
    const s = await this.init();
    const clean = this.observedGeneration === this.dirtyGeneration && !this.savePending;
    if (c.type === 'read' && clean) return s;
    const observed = this.dirtyGeneration;
    let recordHistory = false;
    let before: TreeSnapshot | undefined;
    // Timer commands that find nothing to do leave the tree untouched and write nothing.
    let skip = false;
    try {
      if (c.type === 'replace') {
        const url = this.observedUrls.get(c.removed);
        if (url) this.observedUrls.set(c.added, url);
        this.observedUrls.delete(c.removed);
        const binding = s.bindings.find((b) => b.tabId === c.removed);
        if (binding) binding.tabId = c.added;
      }
      // Revealing the active tab happens on every tab switch; Chrome was just read.
      // A panel also names its workspace whenever it gets focus.
      if (!((c.type === 'reveal' || c.type === 'setActiveWorkspace') && clean)) await this.pull(s);
      const cleanup =
        c.type === 'deduplicate'
          ? validateDuplicateCleanup(s, c.ids, c.expected, c.workspaceId)
          : undefined;
      if (
        (c.type === 'ruleUpsert' || c.type === 'applyRules') &&
        c.expectedRouting &&
        c.expectedRouting !== routingFingerprint(s)
      )
        throw Error('Routing changed since this preview. Preview the rules again before applying.');
      if (
        ['open', 'returnHome', 'forgetPlace', 'duplicate', 'savePlace'].includes(c.type) &&
        getNode(s, (c as { id: string }).id).type !== 'tab'
      )
        throw Error('Choose a tab.');
      recordHistory = !leavesHistoryUntouched(c) && c.type !== 'undo' && c.type !== 'redo';
      before =
        recordHistory || c.type === 'undo' || c.type === 'redo'
          ? this.snapshot(s, c.type)
          : undefined;
      if (c.type === 'deduplicate') {
        const report: DuplicateReport = {
          id: c.requestId,
          closed: 0,
          removed: 0,
          skipped: 0,
          failed: 0,
        };
        // Saved copies go to Recently removed at once; open ones after their tab closes.
        const savedIds = new Set(
          cleanup!.filter(({ item }) => !item.binding).map((x) => x.item.node.id),
        );
        if (savedIds.size) {
          const removed = s.nodes
            .filter((n) => savedIds.has(n.id))
            .map((n) => ({ id: uid(), at: Date.now(), node: structuredClone(n) }));
          s.trash = [...removed, ...(s.trash ?? [])].slice(0, 100);
          s.nodes = s.nodes.filter((n) => !savedIds.has(n.id));
          report.removed = removed.length;
        }
        const live = cleanup!.filter(({ item }) => item.binding);
        if (live.length) {
          for (let i = 0; i < live.length; i++) {
            const { item, group } = live[i]!;
            const eligible = (tab: chrome.tabs.Tab) =>
              !tab.incognito &&
              !tab.active &&
              // A pinned copy goes only when the review showed another pinned copy staying.
              (!tab.pinned || !!item.extraPin) &&
              !tab.audible &&
              (tab.pendingUrl || tab.url) === group.url &&
              tab.windowId === item.binding!.windowId;
            try {
              const tab = await this.api.tabs.get(item.binding!.tabId);
              if (!eligible(tab)) {
                report.skipped++;
                this.invalidate();
                continue;
              }
              let survivor = false;
              for (const other of group.members.filter((m) => !c.ids.includes(m.node.id))) {
                if (!other.binding) {
                  // A kept saved link counts while it is still saved at this address.
                  const kept = s.nodes.find((n) => n.id === other.node.id);
                  if (kept && !kept.pending && (kept.home?.url ?? kept.url) === group.url) {
                    survivor = true;
                    break;
                  }
                  continue;
                }
                try {
                  const kept = await this.api.tabs.get(other.binding!.tabId);
                  if (!kept.incognito && (kept.pendingUrl || kept.url) === group.url) {
                    survivor = true;
                    break;
                  }
                } catch {
                  /* A concurrent native close requires a fresh review. */
                }
              }
              if (!survivor) {
                report.skipped++;
                this.invalidate();
                continue;
              }
              // Checking another tab awaited Chrome; protect a newly activated/navigated candidate again.
              if (!eligible(await this.api.tabs.get(item.binding!.tabId))) {
                report.skipped++;
                this.invalidate();
                continue;
              }
              await this.keepWindowsOpen([item.binding!.tabId]);
              await this.api.tabs.remove(item.binding!.tabId);
              // Another copy stays, so this entry goes to Recently removed with its metadata.
              closeNode(s, item.node.id, 'removeSaved');
              report.closed++;
            } catch {
              // Do not retry a potentially completed native operation or continue blindly.
              report.failed = live.length - i;
              this.invalidate();
              break;
            }
          }
        }
        s.lastDuplicateReport = report;
      } else if (c.type === 'aiApply') {
        const closing = new Set(c.duplicateIds ?? []);
        const plan = {
          ...c.plan,
          groups: c.plan.groups.map((g) => ({
            ...g,
            tabIds: g.tabIds.filter((id) => !closing.has(id)),
          })),
        };
        if (closing.size) {
          // Validate the plan first: a stale or broken plan must not close any duplicate.
          applyPlan(structuredClone(s), plan, c.groupIds, c.createRules, c.nativeGroups);
          const chosen = c.plan.groups.filter((g) => c.groupIds.includes(g.id));
          const allowed = new Set(
            duplicateExtras(
              s,
              chosen.flatMap((g) => g.tabIds),
            ).map((d) => d.id),
          );
          if ([...closing].some((id) => !allowed.has(id)))
            throw Error('Duplicates changed since this review. Analyze again before applying.');
          if (closing.size > 100) throw Error('Remove up to 100 duplicates at once.');
          await this.keepWindowsOpen(
            s.bindings.filter((b) => closing.has(b.nodeId)).map((b) => b.tabId),
          );
          for (const id of closing) {
            const live = s.bindings.find((b) => b.nodeId === id);
            if (live) await this.api.tabs.remove(live.tabId);
            // Open or saved, each copy stays restorable from Recently removed.
            s.bindings = s.bindings.filter((b) => b.nodeId !== id);
            s.trash = [
              { id: uid(), at: Date.now(), node: structuredClone(getNode(s, id)) },
              ...(s.trash ?? []),
            ].slice(0, 100);
            s.nodes = s.nodes.filter((n) => n.id !== id);
          }
        }
        s.lastAIReport = {
          ...applyPlan(s, plan, c.groupIds, c.createRules, c.nativeGroups),
          duplicates: closing.size,
        };
      } else if (c.type === 'pinGrid') {
        configureGrid(s, c.id, c.columns, c.rows, c.keepAspect);
      } else if (c.type === 'pinTile') {
        placeTile(s, c.id, c.tile, c.layout);
      } else if (c.type === 'reorderPin') {
        reorderPin(s, c.id, c.targetId, c.placement);
      } else if (c.type === 'statusUpsert') {
        const name = c.name.trim();
        if (!name || name.length > 40) throw Error('Use a status name from 1 to 40 characters.');
        if (!Object.hasOwn(COLOR_HEX, c.color)) throw Error('Choose a status color.');
        const definitions = (s.statuses ??= []);
        const existing = c.id ? definitions.find((v) => v.id === c.id) : undefined;
        if (c.id && !existing) throw Error('Status no longer exists.');
        if (
          definitions.some(
            (v) => v.id !== c.id && v.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
          )
        )
          throw Error('A status with this name already exists.');
        if (!existing && definitions.length >= 200)
          throw Error('You can create up to 200 statuses.');
        const prior = existing?.name;
        if (existing) {
          existing.name = name;
          existing.color = c.color;
        } else definitions.push({ id: uid(), name, color: c.color });
        for (const node of statusNodes(s)) {
          if (prior && node.status === prior) node.status = name;
          if (node.status === name && node.colorByStatus) node.color = c.color;
        }
      } else if (c.type === 'statusMove') {
        const dragged = typeof c.to === 'number' && Number.isInteger(c.to) && c.to >= 0;
        if (!dragged && c.direction !== 'up' && c.direction !== 'down')
          throw Error('Choose up or down.');
        const definitions = s.statuses ?? [],
          index = definitions.findIndex((status) => status.id === c.id);
        if (index < 0) throw Error('Status no longer exists.');
        // A drag names the place the status lands in; the arrows move it one step.
        const target = dragged
          ? Math.min(c.to!, definitions.length - 1)
          : index + (c.direction === 'up' ? -1 : 1);
        if (target >= 0 && target < definitions.length && target !== index)
          definitions.splice(target, 0, ...definitions.splice(index, 1));
      } else if (c.type === 'statusDelete') {
        const definition = s.statuses?.find((v) => v.id === c.id);
        if (!definition) throw Error('Status no longer exists.');
        for (const node of statusNodes(s))
          if (node.status === definition.name) {
            delete node.status;
          }
        s.statuses = s.statuses!.filter((v) => v.id !== c.id);
      } else if (c.type === 'transferTab') {
        const n = getNode(s, c.id);
        const binding = s.bindings.find((b) => b.nodeId === n.id);
        if (n.type !== 'tab' || !binding) throw Error('Choose an open tab to move.');
        const tab = await this.api.tabs.get(binding.tabId);
        // A second delivery or a stale drag must never detach the moved tab again.
        if (tab.windowId !== c.expectedWindowId) throw Error('This tab has already moved.');
        let windowId: number;
        if (c.windowId !== undefined) {
          const target = await this.api.windows.get(c.windowId);
          if (target.type !== 'normal' || target.incognito)
            throw Error('Choose a normal Chrome window.');
          windowId = c.windowId;
          if (windowId !== tab.windowId) await this.api.tabs.move(tab.id!, { windowId, index: -1 });
        } else {
          // Chrome moves the existing WebContents atomically. No URL recreation,
          // placeholder tab, original close, or retry on failure.
          const target = await this.api.windows.create({
            tabId: tab.id!,
            type: 'normal',
            focused: true,
            ...(c.left === undefined ? {} : { left: c.left }),
            ...(c.top === undefined ? {} : { top: c.top }),
            ...(c.width === undefined ? {} : { width: c.width }),
            ...(c.height === undefined ? {} : { height: c.height }),
          });
          if (target?.id == null) throw Error('Chrome did not return the new window.');
          windowId = target.id;
        }
        this.invalidate();
        // Refresh bindings before projecting native groups into their new windows.
        binding.groupId = -1; // Keep the logical folder when Chrome ungroups during a move.
        await this.api.tabs.update(tab.id!, { active: true, pinned: tab.pinned });
        await this.pull(s);
        await this.api.windows.update(windowId, { focused: true });
        s.focusRequest = { id: n.id, token: uid(), at: Date.now() };
      } else if (c.type === 'newTab') {
        const parent = getNode(s, c.parentId);
        if (parent.type === 'tab') throw Error('Choose a folder or workspace.');
        const window = await this.api.windows.getLastFocused({ windowTypes: ['normal'] });
        if (window.incognito || window.id == null)
          throw Error('Open a normal Chrome window first.');
        const tab = await this.api.tabs.create({ windowId: window.id, active: true });
        if (tab.id == null) throw Error('Chrome did not return the new tab.');
        const n = {
          ...makeNode('tab', (tab.title || 'New tab').slice(0, 500), parent.id, s.nodes.length),
          url: tab.pendingUrl || tab.url || 'chrome://newtab/',
        };
        s.nodes.push(n);
        s.bindings
          .filter((b) => b.windowId === tab.windowId)
          .forEach((b) => {
            b.active = false;
          });
        s.bindings.push({
          nodeId: n.id,
          tabId: tab.id,
          windowId: tab.windowId,
          groupId: tab.groupId,
          index: tab.index,
          pinned: tab.pinned,
          active: true,
        });
        for (const ancestor of ancestors(s, parent.id)) ancestor.expanded = true;
        s.focusRequest = { id: n.id, token: uid(), at: Date.now() };
        await this.api.windows.update(tab.windowId, { focused: true });
      } else if (c.type === 'create') {
        const title = c.title.trim().slice(0, 500);
        if (!title) throw new Error('Enter a name.');
        const parent = c.kind === 'workspace' ? null : getNode(s, c.parentId ?? INBOX);
        if (parent?.type === 'tab') throw new Error('Choose a folder or workspace.');
        if (c.kind === 'tab' && (!c.url || !reopenable(c.url)))
          throw new Error('Use an http, https, file URL, or a blank tab.');
        s.nodes.push({
          ...makeNode(c.kind, title, parent?.id ?? null, s.nodes.length),
          ...(c.color ? { color: c.color } : {}),
          ...(c.kind === 'tab'
            ? {
                url: c.url,
                customTitle: title,
                home: { url: c.url!, title, pinned: false, at: Date.now() },
              }
            : {}),
        });
      } else if (c.type === 'edit') {
        const n = getNode(s, c.id);
        if (
          c.status !== undefined &&
          c.status !== '' &&
          !s.statuses?.some((v) => v.name === c.status)
        )
          throw Error('Create this status in General settings first.');
        if (c.title !== undefined) {
          if (!c.title.trim()) throw new Error('Enter a name.');
          n.title = c.title.trim().slice(0, 500);
          if (n.type === 'tab') n.customTitle = n.title;
        }
        if (c.color !== undefined) n.color = c.color;
        if (c.expanded !== undefined) n.expanded = c.expanded;
        if (c.closePolicy !== undefined && n.type === 'workspace') n.closePolicy = c.closePolicy;
        for (const key of [
          'icon',
          'status',
          'notes',
          'colorByStatus',
          'favorite',
          'archived',
          'agentGroup',
          'autoRouteDisabled',
        ] as const)
          if (c[key] !== undefined) Object.assign(n, { [key]: c[key] });
        if (c.keepOpen !== undefined || c.keepAwake !== undefined) {
          if (n.type !== 'tab') throw new Error('Choose a tab.');
          if (c.keepOpen !== undefined) n.keepOpen = c.keepOpen || undefined;
          if (c.keepAwake !== undefined) {
            n.keepAwake = c.keepAwake || undefined;
            const live = s.bindings.find((b) => b.nodeId === n.id);
            // Chrome's memory saver must not discard it either.
            if (live)
              await this.api.tabs
                .update(live.tabId, { autoDiscardable: !c.keepAwake })
                .catch(() => {});
          }
        }
        if (
          n.icon &&
          !(
            n.icon.length <= 16 ||
            (/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(n.icon) &&
              n.icon.length <= 65536)
          )
        )
          throw new Error('Choose an emoji or small image.');
        if (n.colorByStatus && n.status) n.color = statusColor(s, n.status) ?? n.color;
        // Setting a status or restoring a folder answers its archive suggestion.
        if (n.type === 'folder' && (c.status !== undefined || c.archived === false))
          n.reviewedAt = Date.now();
      } else if (c.type === 'dismissArchiveHint') {
        const n = getNode(s, c.id);
        if (n.type !== 'folder') throw Error('Choose a folder.');
        n.reviewedAt = Date.now();
      } else if (c.type === 'move') {
        if (c.unpin) await this.setPinned(s, c.id, false);
        moveNode(s, c.id, c.parentId, c.beforeId);
        const moved = getNode(s, c.id);
        moved.autoRouteDisabled = true;
        delete moved.borrowedFrom;
        if (s.foldersFirst && moved.type === 'tab') moved.placedIn = c.parentId;
      } else if (c.type === 'mergeFolders') {
        await this.mergeFolders(s, c.id, c.targetId);
      } else if (c.type === 'native') {
        const n = getNode(s, c.id);
        if (n.type !== 'folder') throw new Error('Only folders support native groups.');
        n.nativeEnabled = c.enabled;
      } else if (c.type === 'pin') {
        await this.setPinned(s, c.id, c.pinned);
        if (c.pinned && c.cell) {
          const columns = gridConfig(workspace(s, c.id)).columns;
          placeTile(s, c.id, { x: Math.min(c.cell.x, columns - 1), y: c.cell.y, w: 1, h: 1 });
        }
      } else if (c.type === 'open') {
        await this.openTab(s, getNode(s, c.id));
      } else if (c.type === 'returnHome') {
        const n = getNode(s, c.id);
        if (!n.home) throw new Error('Save an address first.');
        await this.openTab(s, n, true);
      } else if (c.type === 'savePlace') {
        this.savePlace(s, getNode(s, c.id));
      } else if (c.type === 'setHome') {
        const n = getNode(s, c.id);
        if (n.type !== 'tab' || !reopenable(c.url)) throw Error('This address cannot be saved.');
        if (temporaryHome(c.url) && !c.allowTemporary)
          throw Error('Confirm that you want to keep this sign-in address.');
        n.home = {
          url: c.url,
          title: n.title,
          pinned: s.bindings.find((b) => b.nodeId === n.id)?.pinned ?? n.home?.pinned ?? false,
          at: Date.now(),
          ...(c.allowTemporary ? { allowTemporary: true } : {}),
        };
        n.pending = false;
      } else if (c.type === 'forgetPlace') {
        const n = getNode(s, c.id);
        // A closed tab keeps its saved address in Recently removed, so restoring brings it back.
        if (s.bindings.some((b) => b.nodeId === n.id)) delete n.home;
        else closeNode(s, n.id, 'removeSaved');
      } else if (c.type === 'duplicate') {
        const n = getNode(s, c.id);
        const b = s.bindings.find((b) => b.nodeId === n.id);
        const t = b
          ? await this.api.tabs.duplicate(b.tabId)
          : await this.api.tabs.create({ url: n.home?.url ?? n.url, active: false });
        if (!t) throw new Error('Chrome did not duplicate this tab.');
        if (t.pinned) await this.api.tabs.update(t.id!, { pinned: false });
        const copy = {
          ...makeNode('tab', n.pageTitle || n.title, n.parentId, s.nodes.length),
          url: t.url || n.url,
          autoRouteDisabled: true,
        };
        s.nodes.push(copy);
        s.bindings.push({
          nodeId: copy.id,
          tabId: t.id!,
          windowId: t.windowId,
          groupId: t.groupId,
          index: t.index,
          pinned: false,
        });
      } else if (c.type === 'bulk' && c.action === 'sleep') {
        // Unload the open tabs among the selection; viewed, audible and never-sleep tabs stay.
        const ids = new Set(c.ids.flatMap((id) => subtree(s, id).map((n) => n.id)));
        const awake = s.bindings.filter(
          (b) =>
            ids.has(b.nodeId) &&
            !b.discarded &&
            !b.active &&
            !b.audible &&
            !getNode(s, b.nodeId).keepAwake,
        );
        let failed = 0;
        for (const b of awake) {
          try {
            const tab = await this.api.tabs.discard(b.tabId);
            if (!tab) throw Error();
            if (tab.id != null) b.tabId = tab.id;
            b.discarded = true;
          } catch {
            failed++;
            this.invalidate();
          }
        }
        if (failed) throw Error(`Tabs Chrome could not put to sleep: ${failed}. They stay loaded.`);
      } else if (c.type === 'bulk' && c.action === 'removeTabs') {
        // Selected tabs and saved links go to Recently removed; open ones close first.
        const nodes = [...new Set(c.ids)].map((id) => getNode(s, id));
        if (nodes.some((n) => n.type !== 'tab')) throw Error('Select only tabs.');
        const removing = nodes.filter(
          (n) => !(n.keepOpen && s.bindings.some((b) => b.nodeId === n.id)),
        );
        const live = s.bindings.filter((b) => removing.some((n) => n.id === b.nodeId));
        await this.keepWindowsOpen(live.map((b) => b.tabId));
        for (const b of live)
          await this.api.tabs.remove(b.tabId).catch(() => {
            // Already closed in Chrome; the entry is removed either way.
          });
        for (const n of removing) closeNode(s, n.id, 'removeSaved');
      } else if (c.type === 'bulk' && c.action === 'deleteFolders') {
        const ids = [...new Set(c.ids)];
        for (const id of ids)
          if (getNode(s, id).type !== 'folder') throw Error('Select only folders.');
        // Nested selections: a folder already gone with its parent needs no second pass.
        for (const id of ids)
          if (s.nodes.some((n) => n.id === id)) await this.deleteContainer(s, id, c.withContents);
      } else if (c.type === 'bulk' && c.action === 'deleteEmptyFolders') {
        const ids = new Set(c.ids);
        // Prevalidate the entire selection: never close tabs or remove contents,
        // rules or native mappings. Normal history makes this batch undoable.
        for (const id of ids) {
          const n = getNode(s, id);
          if (
            n.type !== 'folder' ||
            s.nodes.some((child) => child.parentId === id) ||
            s.rules?.some((r) => r.folderId === id) ||
            s.mappings.some((m) => m.folderId === id)
          )
            throw Error('Select only empty folders without rules.');
        }
        s.nodes = s.nodes.filter((n) => !ids.has(n.id));
      } else if (c.type === 'saveCloseTree' || c.type === 'openTree' || c.type === 'bulk') {
        const ids =
          c.type === 'bulk'
            ? new Set(
                c.ids.flatMap((id) =>
                  c.action === 'move' ? [id] : subtree(s, id).map((n) => n.id),
                ),
              )
            : new Set(
                (c.type === 'openTree' ? tabsToOpen(s, c.id) : subtree(s, c.id)).map((n) => n.id),
              );
        const nodes = s.nodes.filter((n) => ids.has(n.id));
        const action = c.type === 'bulk' ? c.action : c.type === 'openTree' ? 'open' : 'close';
        if (action === 'move') {
          const trial = structuredClone(s);
          for (const n of nodes.filter(
            (n) =>
              !ancestors(s, n.id)
                .slice(1)
                .some((a) => ids.has(a.id)),
          ))
            moveNode(
              trial,
              n.id,
              (c as Extract<Command, { type: 'bulk' }>).parentId!,
              (c as Extract<Command, { type: 'bulk' }>).beforeId,
            );
          s.nodes = trial.nodes;
          for (const n of s.nodes.filter((n) => ids.has(n.id))) {
            n.autoRouteDisabled = true;
            delete n.borrowedFrom;
            if (s.foldersFirst && n.type === 'tab') n.placedIn = n.parentId!;
          }
        } else {
          const tabs = nodes.filter((n) => n.type === 'tab' && !(action === 'close' && n.keepOpen));
          const isLive = (n: TreeNode) => s.bindings.some((b) => b.nodeId === n.id);
          if (action === 'close')
            await this.keepWindowsOpen(
              tabs.flatMap((n) => s.bindings.filter((b) => b.nodeId === n.id).map((b) => b.tabId)),
            );
          if (action === 'save' || action === 'close') {
            const trial = structuredClone(s);
            // An address already saved stays; changing it is "Update saved address" in the menu.
            for (const n of tabs)
              if (!n.home) {
                // Closing skips open new tabs and blank pages; they are removed below. Other
                // unsavable pages still stop the batch, so nothing is lost without asking.
                if (action === 'close' && isLive(n) && blankPage(n)) continue;
                this.savePlace(trial, getNode(trial, n.id));
              }
            s.nodes = trial.nodes;
            await this.repo.save(s);
          }
          for (const n of tabs) {
            if (action === 'open') await this.openTab(s, n, false, false);
            if (action === 'close') {
              const b = s.bindings.find((b) => b.nodeId === n.id);
              if (b) await this.api.tabs.remove(b.tabId);
              closeNode(s, n.id, b && blankPage(n) ? 'remove' : 'save');
            }
          }
        }
      } else if (c.type === 'ruleUpsert' || c.type === 'rulesAdd') {
        const rules = (c.type === 'rulesAdd' ? c.rules : [c.rule]).map((r) => ({
          ...r,
          pattern: normalizePattern(r.kind, r.pattern),
        }));
        if (rules.some((r) => getNode(s, r.folderId).type !== 'folder'))
          throw new Error('Choose a folder.');
        const ids = new Set(rules.map((r) => r.id));
        s.rules = [...(s.rules ?? []).filter((x) => !ids.has(x.id)), ...rules];
        if (rules.some((r) => r.enabled))
          for (const n of s.nodes) {
            const target = ruleDestination(s, n);
            if (target && target !== n.parentId) moveNode(s, n.id, target);
          }
      } else if (c.type === 'ruleDelete') {
        s.rules = (s.rules ?? []).filter((r) => r.id !== c.id);
      } else if (c.type === 'mergeCopies') {
        await this.mergeCopies(s, c.ids);
      } else if (c.type === 'applyRules') {
        for (const n of s.nodes) {
          const target = ruleDestination(s, n);
          if (target && target !== n.parentId) moveNode(s, n.id, target);
        }
      } else if (c.type === 'snapshot') {
        const automatic = (s.snapshots ?? []).filter((x) => x.automatic);
        const manual = (s.snapshots ?? []).filter((x) => !x.automatic);
        s.snapshots = [this.snapshot(s, c.title || getNode(s, c.id).title, c.id), ...manual].slice(
          0,
          MANUAL_SNAPSHOT_LIMIT,
        );
        s.snapshots.push(...automatic);
      } else if (c.type === 'deleteSnapshot') {
        s.snapshots = s.snapshots?.filter((x) => x.id !== c.id);
      } else if (c.type === 'restoreSnapshot') {
        const snap = s.snapshots?.find((x) => x.id === c.id);
        if (!snap) throw new Error('Snapshot not found.');
        const map = new Map(snap.nodes.map((n) => [n.id, uid()]));
        const root = snap.nodes[0]!;
        for (const old of snap.nodes) {
          const n = structuredClone(old);
          n.id = map.get(old.id)!;
          n.parentId = map.get(old.parentId ?? '') ?? (n.type === 'workspace' ? null : INBOX);
          if (old.id === root.id || (snap.automatic && old.type === 'workspace'))
            n.title = `${n.title.slice(0, 480)} · ${c.label?.slice(0, 16) ?? 'restored'}`;
          if (n.type === 'tab' && n.url && !n.home)
            n.home = { url: n.url, title: n.title, pinned: false, at: Date.now() };
          s.nodes.push(n);
        }
        s.rules?.push(
          ...snap.rules.map((r) => ({
            ...r,
            id: uid(),
            folderId: map.get(r.folderId)!,
            enabled: false,
          })),
        );
      } else if (c.type === 'restoreTrash') {
        const item = s.trash?.find((x) => x.id === c.id);
        if (item) {
          const n = structuredClone(item.node);
          // Fail before any change so an unsavable entry stays in Recently removed.
          if (n.url && !n.home && (n.type !== 'tab' || !reopenable(n.url)))
            throw new Error('This address cannot be saved.');
          if (!s.nodes.some((x) => x.id === n.parentId)) n.parentId = INBOX;
          if (!s.nodes.some((x) => x.id === n.id)) s.nodes.push(n);
          if (n.url && !n.home) this.savePlace(s, n);
          s.trash = s.trash?.filter((x) => x.id !== c.id);
        }
      } else if (c.type === 'emptyTrash') {
        s.trash = [];
      } else if (c.type === 'reveal') {
        // Following the active tab into another workspace is the panel's call; keep that
        // workspace's folders as they were unless the panel will actually go there.
        const stays =
          c.follow &&
          !s.followAcrossWorkspaces &&
          s.activeWorkspace &&
          workspace(s, c.id).id !== s.activeWorkspace;
        if (!stays) for (const n of ancestors(s, c.id)) n.expanded = true;
        s.focusRequest = {
          id: c.id,
          token: uid(),
          at: Date.now(),
          ...(c.follow ? { follow: true } : {}),
        };
      } else if (c.type === 'sort') {
        const nodes = s.nodes.filter((n) => n.parentId === c.id);
        const key = (n: TreeNode) => {
          try {
            return c.by === 'domain'
              ? new URL(n.url || n.home?.url || '').hostname
              : n.title.toLowerCase();
          } catch {
            return n.title.toLowerCase();
          }
        };
        // With folders on top, sorting keeps folders as the first block.
        const rank = (n: TreeNode) => (s.foldersFirst && n.type !== 'tab' ? 0 : 1);
        nodes
          .sort((a, b) => rank(a) - rank(b) || key(a).localeCompare(key(b)))
          .forEach((n, i) => {
            n.position = i;
            delete n.placedIn;
          });
      } else if (c.type === 'sleep') {
        // Chrome unloads the page but keeps the tab; it reloads when you switch to it.
        const ids = new Set(subtree(s, c.id).map((n) => n.id));
        const live = s.bindings.filter((b) => ids.has(b.nodeId) && !b.discarded);
        const awake = live.filter(
          (b) => !b.active && !b.audible && !getNode(s, b.nodeId).keepAwake,
        );
        if (getNode(s, c.id).type === 'tab' && live.length && !awake.length)
          throw Error(
            getNode(s, c.id).keepAwake
              ? 'This tab is set to stay awake.'
              : live[0]!.active
                ? 'Chrome cannot put the tab you are viewing to sleep. Switch to another tab first.'
                : 'This tab is playing sound, so it stays awake.',
          );
        let failed = 0;
        for (const b of awake) {
          try {
            const tab = await this.api.tabs.discard(b.tabId);
            if (!tab) throw Error();
            // Older Chrome versions give a discarded tab a new ID.
            if (tab.id != null) b.tabId = tab.id;
            b.discarded = true;
          } catch {
            failed++;
            this.invalidate();
          }
        }
        if (failed) throw Error(`Tabs Chrome could not put to sleep: ${failed}. They stay loaded.`);
      } else if (c.type === 'openWindow') {
        const folder = getNode(s, c.id);
        if (folder.type === 'tab') throw Error('Choose a folder.');
        const bound = new Map(s.bindings.map((b) => [b.nodeId, b]));
        const address = (n: TreeNode) => n.home?.url ?? n.url ?? '';
        const opening = new Set(tabsToOpen(s, folder.id).map((n) => n.id));
        // Pinned tabs stay in the pinned strip; sign-in addresses need a review first.
        const tabs = subtree(s, folder.id).filter((n) => {
          const b = bound.get(n.id);
          if (!b && !opening.has(n.id)) return false;
          if (n.type !== 'tab' || n.pending || (b?.pinned ?? n.home?.pinned)) return false;
          const url = address(n);
          return !!b || (reopenable(url) && (!temporaryHome(url) || !!n.home?.allowTemporary));
        });
        if (!tabs.length) throw Error('This folder has no tabs to open in a window.');
        const [first, ...rest] = tabs as [TreeNode, ...TreeNode[]];
        const firstBinding = bound.get(first.id);
        // Chrome moves an open tab into the new window as is, so its page state is kept.
        const target = await this.api.windows.create({
          ...(firstBinding ? { tabId: firstBinding.tabId } : { url: address(first) }),
          type: 'normal',
          focused: true,
        });
        const windowId = target?.id;
        if (windowId == null) throw Error('Chrome did not return the new window.');
        if (firstBinding) firstBinding.groupId = -1;
        else {
          const t = target!.tabs?.[0];
          if (t?.id == null) throw Error('Chrome did not return the new window.');
          s.bindings.push({
            nodeId: first.id,
            tabId: t.id,
            windowId,
            groupId: t.groupId,
            index: t.index,
            pinned: false,
          });
          first.url = address(first);
          first.pending = false;
          first.lastAccessed = Date.now();
        }
        for (const n of rest) {
          const b = bound.get(n.id);
          if (b) {
            await this.api.tabs.move(b.tabId, { windowId, index: -1 });
            b.groupId = -1;
          } else await this.openTab(s, n, false, false, windowId);
        }
        this.invalidate();
        await this.pull(s);
        await this.api.windows.update(windowId, { focused: true });
      } else if (c.type === 'returnSeparated') {
        const main = mainWindowId(s);
        // With an id, only the open tabs inside that folder or workspace come back.
        const scope = c.id ? new Set(subtree(s, c.id).map((n) => n.id)) : undefined;
        const away = s.bindings
          .filter((b) => main !== undefined && b.windowId !== main)
          .filter((b) => !scope || scope.has(b.nodeId))
          .sort((a, b) => a.windowId - b.windowId || a.index - b.index);
        if (main === undefined || !away.length)
          throw Error('All open tabs are already in the main window.');
        for (const b of away) {
          await this.api.tabs.move(b.tabId, { windowId: main, index: -1 });
          // Chrome can unpin a tab that changes windows.
          if (b.pinned) await this.api.tabs.update(b.tabId, { pinned: true });
          b.groupId = -1;
        }
        // Emptied windows close on their own.
        this.invalidate();
        await this.pull(s);
        await this.api.windows.update(main, { focused: true });
      } else if (c.type === 'preferences') {
        for (const key of PREFERENCE_KEYS)
          if (c[key] !== undefined) (s as Record<typeof key, unknown>)[key] = c[key];
      } else if (c.type === 'autoSleep' || c.type === 'sleepWindow') {
        // Unload tabs nobody looked at for a while; the tab stays and reloads when opened.
        const minutes = c.type === 'autoSleep' ? (s.sleepAfterMinutes ?? 0) : 0;
        if (c.type === 'autoSleep' && !minutes) skip = true;
        const cutoff = Date.now() - minutes * 60000;
        const byId = new Map(s.nodes.map((n) => [n.id, n]));
        const targets = s.bindings.filter((b) => {
          if (skip) return false;
          const n = byId.get(b.nodeId);
          if (!n || b.active || b.discarded || b.audible || n.keepAwake) return false;
          if (c.type === 'sleepWindow') return b.windowId === c.windowId;
          return typeof n.lastAccessed === 'number' && n.lastAccessed < cutoff;
        });
        let slept = 0;
        for (const b of targets) {
          try {
            const tab = await this.api.tabs.discard(b.tabId);
            if (!tab) continue;
            if (tab.id != null) b.tabId = tab.id;
            b.discarded = true;
            slept++;
          } catch {
            this.invalidate();
          }
        }
        if (c.type === 'sleepWindow' && targets.length && !slept)
          throw Error('Chrome could not put the tabs in this window to sleep.');
      } else if (c.type === 'autoSaveClose') {
        // Tabs untouched for days are saved and closed; Recently removed is not involved,
        // the saved link stays in place and reopens at its saved address.
        const days = s.staleTabDays ?? 0;
        const now = Date.now();
        if (!days || now - (s.staleCheckedAt ?? 0) < 3600000) skip = true;
        else s.staleCheckedAt = now;
        const cutoff = now - days * 86400000;
        const byId = new Map(s.nodes.map((n) => [n.id, n]));
        const stale = s.bindings.filter((b) => {
          const n = byId.get(b.nodeId);
          return (
            !!n &&
            !b.active &&
            !b.pinned &&
            !b.audible &&
            !n.keepOpen &&
            !!n.url &&
            reopenable(n.url) &&
            typeof n.lastAccessed === 'number' &&
            n.lastAccessed < cutoff
          );
        });
        if (!stale.length) skip = true;
        for (const b of skip ? [] : stale) {
          const n = byId.get(b.nodeId)!;
          if (!n.home) this.savePlace(s, n);
        }
        if (!skip) await this.repo.save(s);
        if (!skip) await this.keepWindowsOpen(stale.map((b) => b.tabId));
        let count = 0;
        for (const b of skip ? [] : stale) {
          try {
            await this.api.tabs.remove(b.tabId);
            closeNode(s, b.nodeId, 'save');
            count++;
          } catch {
            this.invalidate();
          }
        }
        if (count) s.lastAutoClose = { at: now, count };
      } else if (c.type === 'autoCloseAgents') {
        // Every tick notes whether an agent group changed; idle ones close once the
        // setting allows. The clock runs while the setting is off, so turning it on
        // clears groups left over from earlier days at the next tick.
        const now = Date.now();
        const minutes = s.agentCloseAfterMinutes ?? 0;
        const seen = s.agentActivity ?? {};
        const activity: NonNullable<State['agentActivity']> = {};
        const focused = minutes
          ? (await this.api.windows.getLastFocused({ windowTypes: ['normal'] }).catch(() => null))
              ?.id
          : undefined;
        const idle: TreeNode[] = [];
        for (const folder of agentGroups(s)) {
          const inside = new Map(subtree(s, folder.id).map((n) => [n.id, n]));
          const live = s.bindings.filter((b) => inside.has(b.nodeId));
          if (!live.length) continue;
          const key = agentActivityKey(
            folder.title,
            live.map((b) => inside.get(b.nodeId)!.url ?? '').sort(),
          );
          const viewed = Math.max(0, ...live.map((b) => inside.get(b.nodeId)!.lastAccessed ?? 0));
          const old = seen[folder.id];
          const entry = old?.key === key ? old : { key, at: old ? now : viewed || now };
          activity[folder.id] = entry;
          if (
            minutes &&
            now - Math.max(entry.at, viewed) >= minutes * 60000 &&
            !live.some((b) => b.audible || (b.active && b.windowId === focused))
          )
            idle.push(folder);
        }
        const changed = JSON.stringify(activity) !== JSON.stringify(seen);
        if (changed) s.agentActivity = activity;
        const { closed, returned } = idle.length
          ? await this.closeAgentTabs(s, idle)
          : { closed: 0, returned: 0 };
        if (closed) s.lastAutoClose = { at: now, count: closed, agents: true };
        if (!changed && !closed && !returned) skip = true;
      } else if (c.type === 'closeAgentGroups') {
        // A workspace closes all its agent groups; an agent group closes just itself.
        const target = c.id ? getNode(s, c.id) : undefined;
        if (target?.type === 'folder') {
          if (!isAgentGroup(s, target, new Map(s.nodes.map((n) => [n.id, n]))))
            throw Error('Choose an agent group.');
          await this.closeAgentTabs(s, [target], true);
        } else if (target && target.type !== 'workspace') throw Error('Choose a workspace.');
        else await this.closeAgentTabs(s, agentGroups(s, c.id), true);
      } else if (c.type === 'autoSnapshot') {
        // A timer copy of the whole library, only when something changed since the last one.
        const automatic = (s.snapshots ?? []).filter((x) => x.automatic);
        const latest = automatic[0];
        const unchanged =
          !!latest &&
          JSON.stringify(latest.nodes) === JSON.stringify(s.nodes) &&
          JSON.stringify(latest.rules) === JSON.stringify(s.rules ?? []);
        if (unchanged) skip = true;
        else {
          const copy = { ...this.snapshot(s, 'Automatic'), automatic: true };
          const manual = (s.snapshots ?? []).filter((x) => !x.automatic);
          s.snapshots = [copy, ...automatic.slice(0, AUTO_SNAPSHOT_LIMIT - 1), ...manual];
        }
      } else if (c.type === 'undo' || c.type === 'redo') {
        const source = c.type === 'undo' ? s.history : s.redo;
        const snap = source?.pop();
        if (snap) {
          const liveIds = new Set(s.bindings.map((b) => b.nodeId));
          const nodes = structuredClone(snap.nodes);
          // What appeared after the step is not part of it and stays where it is. Entries
          // written before `dropIds` existed cannot tell the two apart.
          const inSnap = new Set(nodes.map((n) => n.id));
          const drop = snap.dropIds && new Set(snap.dropIds);
          // Whether links this takes out of the tree go (back) to Recently removed.
          const wentAway = (c.type === 'undo') === (snap.title === 'restoreTrash');
          // A page visited in a tab the step opened is the user's, not the step's; a mere copy
          // of a link that stays (Duplicate) is not.
          const urls = new Set(nodes.map((n) => n.url));
          const visited = (n: TreeNode) =>
            !wentAway && !!n.home?.auto && n.home.at >= snap.at && !urls.has(n.url);
          const later = s.nodes.filter(
            (n) => drop && !inSnap.has(n.id) && (!drop.has(n.id) || visited(n)),
          );
          const stays = new Set([...inSnap, ...later.map((n) => n.id)]);
          for (const n of later)
            nodes.push({
              ...n,
              parentId: n.parentId === null || stays.has(n.parentId) ? n.parentId : INBOX,
            });
          for (const n of s.nodes)
            if (liveIds.has(n.id) && !stays.has(n.id)) nodes.push({ ...n, parentId: INBOX });
          // What this only brings back from Recently removed is not the step's own, and the way
          // back would not return it there: leave it out of `dropIds`, so it stays. One entry
          // per address is enough, and none if the way back has that address anyway.
          const trashed = new Set(wentAway ? s.trash?.map((x) => x.node.id) : []);
          const revived = (n: TreeNode) =>
            trashed.has(n.id) &&
            !before!.nodes.some((x) => x.url === n.url) &&
            nodes.find((x) => trashed.has(x.id) && x.url === n.url) === n;
          // The entry keeps the name of the step it reverses, so the way back is known too.
          (c.type === 'undo' ? s.redo! : s.history!).push({
            ...this.withDropIds(
              before!,
              nodes.filter((n) => !revived(n)),
            ),
            title: snap.title,
          });
          // Recently removed follows the tree: what came back leaves it, what went away again
          // returns to it, so nothing is in both places or in neither.
          const kept = new Set(nodes.map((n) => n.id));
          const removed = s.nodes.filter(
            (n) =>
              n.type === 'tab' &&
              n.url &&
              !kept.has(n.id) &&
              // Without `dropIds`, a link Chrome's close left behind may be newer than the step.
              (wentAway || (!drop && n.home?.auto)),
          );
          s.trash = [
            ...removed.map((n) => ({ id: uid(), at: Date.now(), node: structuredClone(n) })),
            ...(s.trash ?? []).filter((x) => !kept.has(x.node.id)),
          ].slice(0, 100);
          s.nodes = nodes;
          s.rules = structuredClone(snap.rules);
        }
      } else if (
        c.type === 'close' ||
        c.type === 'saveClose' ||
        c.type === 'closeRemove' ||
        c.type === 'remove'
      ) {
        const n = getNode(s, c.id);
        if (n.type !== 'tab') throw new Error('Choose a tab.');
        const live = s.bindings.find((b) => b.nodeId === n.id);
        if (c.type === 'remove' && live)
          throw new Error('Close the live tab before removing its saved entry.');
        if (live && n.keepOpen)
          throw new Error('This tab is kept open. Turn off Keep open in its menu first.');
        // A new tab or blank page has nothing to save; it is simply closed.
        const discard = c.type === 'saveClose' && !!live && throwaway(n);
        if (c.type === 'saveClose' && !discard) {
          if (!n.home) this.savePlace(s, n);
          await this.repo.save(s);
        }
        if (live) {
          await this.keepWindowsOpen([live.tabId]);
          await this.api.tabs.remove(live.tabId);
        }
        closeNode(
          s,
          n.id,
          c.type === 'saveClose' && !discard
            ? 'save'
            : c.type === 'closeRemove'
              ? 'removeSaved'
              : c.type === 'remove' || discard
                ? 'remove'
                : undefined,
        );
      } else if (c.type === 'resolve') {
        if (!getNode(s, c.id).pending) throw new Error('This closure has already been resolved.');
        if (c.decision === 'save') this.savePlace(s, getNode(s, c.id));
        closeNode(s, c.id, c.decision);
      } else if (c.type === 'deleteContainer') {
        await this.deleteContainer(s, c.id, c.withContents);
      } else if (c.type === 'removeWorkspaces') {
        await this.removeWorkspaces(s, c.ids, c.moveTo);
      } else if (c.type === 'reorderWorkspace') {
        const list = children(s, null);
        const from = list.findIndex((n) => n.id === c.id);
        if (from < 0) throw Error('This workspace no longer exists.');
        list.splice(Math.min(c.to, list.length - 1), 0, ...list.splice(from, 1));
        list.forEach((n, index) => (n.position = index));
      } else if (c.type === 'setActiveWorkspace') {
        if (getNode(s, c.id).type !== 'workspace') throw Error('Choose a workspace.');
        if (s.activeWorkspace === c.id) skip = true;
        else s.activeWorkspace = c.id;
      } else if (c.type === 'import') importBackup(s, c.text);
      if (recordHistory && !skip) {
        s.history = [...(s.history ?? []), this.withDropIds(before!, s.nodes)].slice(-30);
        s.redo = [];
      }
      // Removing a saved link raises no Chrome event, so its emptied group goes right here.
      if (!skip && !['undo', 'redo', 'import'].includes(c.type)) this.pruneFolders(s);
      arrangeFoldersFirst(s);
      await this.project(s);
      if (c.type !== 'read') s.error = undefined;
      // A reveal writes only when it expanded a folder; the focus request stays in memory.
      await this.persist(s, !['read', 'reconcile', 'export', 'reveal'].includes(c.type) && !skip);
      this.observedGeneration = observed;
      return c.type === 'export' ? exportBackup(s, c.id) : s;
    } catch (e) {
      // Keep intentional tree mutations after partial API success. Next reconciliation
      // reads browser truth; no blind retries of destructive operations.
      s.error = e instanceof Error ? e.message : String(e);
      // A command that failed part-way (bulk close at tab 10 of 50) still changed the tree;
      // keep its undo entry so the partial result can be reverted.
      if (recordHistory && before && this.signature(s) !== this.savedSignature) {
        s.history = [...(s.history ?? []), this.withDropIds(before, s.nodes)].slice(-30);
        s.redo = [];
      }
      this.invalidate();
      try {
        await this.persist(s, true);
      } catch {
        this.savePending = true;
      } // Preserve the original API/storage failure.
      throw e;
    }
  }
}
