import { configureGrid, placeTile, type Tile } from './pin-grid';
import {
  initializePinOrder,
  reorderPin,
  closeNode,
  getNode,
  INBOX,
  makeNode,
  moveNode,
  reopenable,
  uid,
  normalizeState,
  subtree,
  ancestors,
  COLOR_HEX,
  statusNodes,
  statusColor,
  type TreeNode,
  type TreeSnapshot,
  type FolderRule,
  type Color,
  type State,
} from './model';
import { exportBackup, importBackup } from './backup';
import { COMMANDS } from '../shared/protocol';
import { applyPlan, type AIPlan } from './ai';
import { normalizePattern, ruleDestination } from './rules';

export type BrowserApi = Pick<typeof chrome, 'tabs' | 'tabGroups' | 'windows' | 'storage'>;
export interface Repository {
  load(): Promise<State>;
  save(s: State): Promise<void>;
}
export type Command =
  | { type: 'read' | 'reconcile' | 'export' }
  | { type: 'newTab'; parentId: string }
  | { type: 'statusUpsert'; id?: string; name: string; color: Color }
  | { type: 'statusDelete'; id: string }
  | { type: 'pinGrid'; id: string; columns: number; rows: number }
  | { type: 'pinTile'; id: string; tile: Tile }
  | { type: 'statusMove'; id: string; direction: 'up' | 'down' }
  | { type: 'reorderPin'; id: string; targetId: string; placement: 'before' | 'after' }
  | {
      type: 'create';
      kind: 'folder' | 'workspace' | 'tab';
      parentId?: string;
      title: string;
      url?: string;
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
      autoRouteDisabled?: boolean;
    }
  | { type: 'move'; id: string; parentId: string; beforeId?: string }
  | { type: 'native'; id: string; enabled: boolean }
  | {
      type: 'open' | 'close' | 'saveClose' | 'closeRemove' | 'remove' | 'deleteContainer';
      id: string;
    }
  | { type: 'resolve'; id: string; decision: 'save' | 'remove' }
  | { type: 'replace'; added: number; removed: number }
  | { type: 'pin'; id: string; pinned: boolean }
  | { type: 'import'; text: string }
  | {
      type:
        | 'savePlace'
        | 'returnHome'
        | 'forgetPlace'
        | 'duplicate'
        | 'saveCloseTree'
        | 'openTree'
        | 'reveal';
      id: string;
    }
  | {
      type: 'bulk';
      ids: string[];
      action: 'move' | 'save' | 'close' | 'open';
      parentId?: string;
      beforeId?: string;
    }
  | { type: 'ruleUpsert'; rule: FolderRule }
  | { type: 'ruleDelete' | 'restoreTrash' | 'restoreSnapshot' | 'deleteSnapshot'; id: string }
  | { type: 'applyRules' | 'undo' | 'redo' | 'emptyTrash' }
  | { type: 'snapshot'; id: string; title?: string }
  | {
      type: 'aiApply';
      plan: AIPlan;
      groupIds: string[];
      createRules: boolean;
      nativeGroups: boolean;
    }
  | { type: 'sort'; id: string; by: 'title' | 'domain' };

export class Engine {
  private tail: Promise<unknown> = Promise.resolve();
  private state?: State;
  private fresh = false;
  private formerlyLive = new Set<string>();
  constructor(
    private api: BrowserApi,
    private repo: Repository,
  ) {}
  // Browser events and every panel share one serialized writer.
  execute(command: Command): Promise<State | string> {
    if (!COMMANDS.has(command.type))
      return Promise.reject(
        new Error(
          `Unsupported command: ${command.type}. Reload the extension to update its background service.`,
        ),
      );
    const task = this.tail.then(() => this.run(command));
    this.tail = task.catch(() => undefined);
    return task;
  }
  private async init(): Promise<State> {
    if (this.state) return this.state;
    const s = normalizeState(await this.repo.load());
    const stored = await this.api.storage.session.get('sessionId');
    const sessionId = typeof stored.sessionId === 'string' ? stored.sessionId : uid();
    await this.api.storage.session.set({ sessionId });
    if (s.session !== sessionId) {
      this.fresh = true;
      this.formerlyLive = new Set(s.bindings.map((b) => b.nodeId));
      s.recoveryIds = [...this.formerlyLive];
      s.recoveryUntil = Date.now() + 120000;
      s.bindings = [];
      s.mappings = [];
      s.session = sessionId;
    }
    this.state = s;
    return s;
  }
  private async actual() {
    const windows = await this.api.windows.getAll({ windowTypes: ['normal'] });
    const allowed = new Set(windows.filter((w) => !w.incognito).map((w) => w.id));
    return (await this.api.tabs.query({})).filter(
      (t) => t.id != null && allowed.has(t.windowId) && !t.incognito,
    );
  }
  private async pull(s: State): Promise<void> {
    const changed = new Set<string>();
    const tabs = await this.actual();
    const groups = (await this.api.tabGroups.query({})).filter((g) =>
      tabs.some((t) => t.groupId === g.id),
    );
    const tabIds = new Set(tabs.map((t) => t.id!));
    const oldBindings = [...s.bindings];
    for (const b of oldBindings)
      if (!tabIds.has(b.tabId) && s.nodes.some((n) => n.id === b.nodeId)) closeNode(s, b.nodeId);
    s.mappings = s.mappings.filter((m) =>
      groups.some((g) => g.id === m.groupId && g.windowId === m.windowId),
    );
    const used = new Set(s.bindings.map((b) => b.nodeId));
    for (const t of tabs) {
      let b = s.bindings.find((b) => b.tabId === t.id);
      if (!b) {
        const url = t.pendingUrl ?? t.url ?? 'about:blank';
        const recovering = Date.now() < (s.recoveryUntil ?? 0);
        const candidates = s.nodes.filter(
          (n) =>
            n.type === 'tab' &&
            n.url === url &&
            !used.has(n.id) &&
            (this.fresh ? !n.pending : recovering && s.recoveryIds?.includes(n.id)),
        );
        candidates.sort(
          (a, b) =>
            Number(this.formerlyLive.has(b.id)) - Number(this.formerlyLive.has(a.id)) ||
            a.position - b.position,
        );
        let n = candidates[0];
        if (!n) {
          n = { ...makeNode('tab', t.title || url || 'New tab', INBOX, s.nodes.length), url };
          s.nodes.push(n);
        }
        b = {
          nodeId: n.id,
          tabId: t.id!,
          windowId: t.windowId,
          groupId: t.groupId,
          index: t.index,
          pinned: t.pinned,
        };
        s.bindings.push(b);
        used.add(n.id);
        changed.add(n.id);
        s.recoveryIds = s.recoveryIds?.filter((id) => id !== n.id);
      }
      const n = getNode(s, b.nodeId);
      if (n.url !== (t.pendingUrl ?? t.url)) changed.add(n.id);
      n.pageTitle = t.title?.slice(0, 500) || n.pageTitle;
      n.title = n.customTitle || t.title?.slice(0, 500) || n.title;
      n.url = t.pendingUrl ?? t.url ?? n.url;
      n.pending = false;
      // Pinning makes a durable place; retain it after Chrome closes the tab.
      if (t.pinned && !n.home && n.url && reopenable(n.url)) this.savePlace(s, n);
      if (n.home) n.home.pinned = t.pinned;
    }
    // Recover physical group mappings using member identity, never group titles.
    for (const g of groups) {
      let m = s.mappings.find((m) => m.groupId === g.id && m.windowId === g.windowId);
      if (!m) {
        const members = tabs
          .filter((t) => t.groupId === g.id)
          .map((t) => s.bindings.find((b) => b.tabId === t.id)!)
          .filter(Boolean);
        const parentIds = new Set(members.map((b) => getNode(s, b.nodeId).parentId));
        let folder =
          parentIds.size === 1
            ? s.nodes.find(
                (n) =>
                  n.id === [...parentIds][0] &&
                  n.type === 'folder' &&
                  n.nativeEnabled &&
                  !s.mappings.some((m) => m.folderId === n.id && m.windowId === g.windowId),
              )
            : undefined;
        if (!folder) {
          folder = {
            ...makeNode('folder', g.title || 'Chrome group', INBOX, s.nodes.length),
            nativeEnabled: true,
            color: g.color as Color,
            expanded: !g.collapsed,
          };
          s.nodes.push(folder);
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
        const folder = getNode(s, m.folderId);
        if (m.title !== (g.title ?? '')) folder.title = g.title || 'Chrome group';
        if (m.color !== g.color) folder.color = g.color as Color;
        if (m.collapsed !== g.collapsed) folder.expanded = !g.collapsed;
        m.title = g.title ?? '';
        m.color = g.color as Color;
        m.collapsed = g.collapsed;
      }
    }
    for (const t of tabs) {
      const b = s.bindings.find((b) => b.tabId === t.id)!;
      const n = getNode(s, b.nodeId);
      const mapped = s.mappings.find((m) => m.groupId === t.groupId && m.windowId === t.windowId);
      if (mapped) n.parentId = mapped.folderId;
      else if (
        b.groupId !== -1 &&
        t.groupId === -1 &&
        getNode(s, n.parentId!).nativeEnabled &&
        !t.pinned
      )
        n.parentId = INBOX;
      // External ordering affects live siblings in the same physical window only.
      if (
        oldBindings.some(
          (old) => old.tabId === t.id && old.windowId === t.windowId && old.index !== t.index,
        )
      )
        n.position = t.index;
      Object.assign(b, {
        windowId: t.windowId,
        groupId: t.groupId,
        index: t.index,
        pinned: t.pinned,
        active: t.active,
        discarded: t.discarded,
        audible: t.audible,
      });
    }
    if (this.fresh) {
      for (const id of this.formerlyLive)
        if (!s.bindings.some((b) => b.nodeId === id) && s.nodes.some((n) => n.id === id))
          closeNode(s, id);
      this.fresh = false;
      this.formerlyLive.clear();
    }
    for (const id of changed) {
      const n = getNode(s, id);
      const target = ruleDestination(s, n);
      if (target) moveNode(s, id, target);
    }
    initializePinOrder(s);
  }
  private savePlace(s: State, n: TreeNode) {
    if (n.type !== 'tab' || !n.url || !reopenable(n.url))
      throw new Error('This address cannot be saved.');
    n.home = {
      url: n.url,
      title: n.title,
      pinned: s.bindings.find((b) => b.nodeId === n.id)?.pinned ?? n.home?.pinned ?? false,
      at: Date.now(),
    };
    n.pending = false;
  }
  private async openTab(s: State, n: TreeNode, home = false, active = true) {
    if (n.type !== 'tab') return;
    const b = s.bindings.find((b) => b.nodeId === n.id);
    const url = home ? n.home?.url : (n.home?.url ?? n.url);
    if (b) {
      if (active) await this.api.windows.update(b.windowId, { focused: true });
      await this.api.tabs.update(b.tabId, {
        ...(active ? { active: true } : {}),
        ...(home && url ? { url } : {}),
      });
      if (home && url) n.url = url;
    } else {
      if (!url || !reopenable(url)) throw new Error('Chrome cannot reopen this address.');
      const w = await this.api.windows.getLastFocused({ windowTypes: ['normal'] });
      const t = await this.api.tabs.create({
        url,
        windowId: w.id,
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
      nodes: structuredClone(nodes),
      rules: structuredClone((s.rules ?? []).filter((r) => ids.has(r.folderId))),
      liveNodeIds: s.bindings.filter((b) => ids.has(b.nodeId)).map((b) => b.nodeId),
    };
  }
  private async project(s: State): Promise<void> {
    for (const b of s.bindings) {
      const n = getNode(s, b.nodeId);
      const parent = getNode(s, n.parentId!);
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
      const members = s.bindings.filter(
        (b) => getNode(s, b.nodeId).parentId === folder.id && !b.pinned,
      );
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
  private async run(c: Command): Promise<State | string> {
    const s = await this.init();
    try {
      if (c.type === 'replace') {
        const binding = s.bindings.find((b) => b.tabId === c.removed);
        if (binding) binding.tabId = c.added;
      }
      await this.pull(s);
      const before = this.snapshot(s, c.type);
      if (c.type === 'aiApply') {
        s.lastAIReport = applyPlan(s, c.plan, c.groupIds, c.createRules, c.nativeGroups);
      } else if (c.type === 'pinGrid') {
        configureGrid(s, c.id, c.columns, c.rows);
      } else if (c.type === 'pinTile') {
        placeTile(s, c.id, c.tile);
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
        if (c.direction !== 'up' && c.direction !== 'down') throw Error('Choose up or down.');
        const definitions = s.statuses ?? [],
          index = definitions.findIndex((status) => status.id === c.id);
        if (index < 0) throw Error('Status no longer exists.');
        const target = index + (c.direction === 'up' ? -1 : 1);
        if (target >= 0 && target < definitions.length)
          [definitions[index], definitions[target]] = [definitions[target]!, definitions[index]!];
      } else if (c.type === 'statusDelete') {
        const definition = s.statuses?.find((v) => v.id === c.id);
        if (!definition) throw Error('Status no longer exists.');
        for (const node of statusNodes(s))
          if (node.status === definition.name) {
            delete node.status;
          }
        s.statuses = s.statuses!.filter((v) => v.id !== c.id);
      } else if (c.type === 'newTab') {
        const parent = getNode(s, c.parentId);
        if (parent.type === 'tab') throw Error('Choose a folder or workspace.');
        const window = await this.api.windows.getLastFocused({ windowTypes: ['normal'] });
        if (window.incognito || window.id == null)
          throw Error('Open a normal Chrome window first.');
        const tab = await this.api.tabs.create({ windowId: window.id, active: true });
        if (tab.id == null) throw Error('Chrome did not return the new tab.');
        const n = {
          ...makeNode('tab', tab.title || 'New tab', parent.id, s.nodes.length),
          url: tab.pendingUrl ?? tab.url ?? 'chrome://newtab/',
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
        s.focusRequest = { id: n.id, token: uid() };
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
          'autoRouteDisabled',
        ] as const)
          if (c[key] !== undefined) Object.assign(n, { [key]: c[key] });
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
      } else if (c.type === 'move') {
        moveNode(s, c.id, c.parentId, c.beforeId);
        getNode(s, c.id).autoRouteDisabled = true;
      } else if (c.type === 'native') {
        const n = getNode(s, c.id);
        if (n.type !== 'folder') throw new Error('Only folders support native groups.');
        n.nativeEnabled = c.enabled;
      } else if (c.type === 'pin') {
        const n = getNode(s, c.id);
        if (n.type !== 'tab') throw new Error('Choose a tab.');
        const b = s.bindings.find((b) => b.nodeId === c.id);
        if (!b) {
          if (!n.home) this.savePlace(s, n);
          n.home!.pinned = c.pinned;
        } else {
          // Avoid projecting a grouped tab back into its native group while Chrome
          // moves it into the pinned strip. Keep its logical folder unchanged.
          if (c.pinned && b.groupId !== -1) {
            await this.api.tabs.ungroup(b.tabId);
            b.groupId = -1;
          }
          await this.api.tabs.update(b.tabId, { pinned: c.pinned });
          const tab = await this.api.tabs.get(b.tabId);
          if (tab.pinned !== c.pinned)
            throw new Error(
              `Chrome did not ${c.pinned ? 'pin' : 'unpin'} the tab. Try again after finishing any tab drag.`,
            );
          b.pinned = tab.pinned;
          b.groupId = tab.groupId;
          b.index = tab.index;
          if (c.pinned && !n.home) this.savePlace(s, n);
          if (n.home) n.home.pinned = c.pinned;
        }
      } else if (c.type === 'open') {
        await this.openTab(s, getNode(s, c.id));
      } else if (c.type === 'returnHome') {
        const n = getNode(s, c.id);
        if (!n.home) throw new Error('Save a home address first.');
        await this.openTab(s, n, true);
      } else if (c.type === 'savePlace') {
        this.savePlace(s, getNode(s, c.id));
      } else if (c.type === 'forgetPlace') {
        const n = getNode(s, c.id);
        delete n.home;
        if (!s.bindings.some((b) => b.nodeId === n.id)) closeNode(s, n.id, 'remove');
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
          url: t.url ?? n.url,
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
      } else if (c.type === 'saveCloseTree' || c.type === 'openTree' || c.type === 'bulk') {
        const ids =
          c.type === 'bulk'
            ? new Set(
                c.ids.flatMap((id) =>
                  c.action === 'move' ? [id] : subtree(s, id).map((n) => n.id),
                ),
              )
            : new Set(subtree(s, c.id).map((n) => n.id));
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
          for (const n of s.nodes.filter((n) => ids.has(n.id))) n.autoRouteDisabled = true;
        } else {
          const tabs = nodes.filter((n) => n.type === 'tab');
          if (action === 'save' || action === 'close') {
            for (const n of tabs) if (action === 'save' || !n.home) this.savePlace(s, n);
            await this.repo.save(s);
          }
          for (const n of tabs) {
            if (action === 'open') await this.openTab(s, n, false, false);
            if (action === 'close') {
              const b = s.bindings.find((b) => b.nodeId === n.id);
              if (b) await this.api.tabs.remove(b.tabId);
              closeNode(s, n.id, 'save');
            }
          }
        }
      } else if (c.type === 'ruleUpsert') {
        const r = { ...c.rule, pattern: normalizePattern(c.rule.kind, c.rule.pattern) };
        if (getNode(s, r.folderId).type !== 'folder') throw new Error('Choose a folder.');
        s.rules = [...(s.rules ?? []).filter((x) => x.id !== r.id), r];
        if (r.enabled)
          for (const n of s.nodes) {
            const target = ruleDestination(s, n);
            if (target) moveNode(s, n.id, target);
          }
      } else if (c.type === 'ruleDelete') {
        s.rules = (s.rules ?? []).filter((r) => r.id !== c.id);
      } else if (c.type === 'applyRules') {
        for (const n of s.nodes) {
          const target = ruleDestination(s, n);
          if (target) moveNode(s, n.id, target);
        }
      } else if (c.type === 'snapshot') {
        s.snapshots = [
          this.snapshot(s, c.title || getNode(s, c.id).title, c.id),
          ...(s.snapshots ?? []),
        ].slice(0, 30);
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
          if (old.id === root.id) n.title += ' · restored';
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
          if (!s.nodes.some((x) => x.id === n.parentId)) n.parentId = INBOX;
          if (!s.nodes.some((x) => x.id === n.id)) s.nodes.push(n);
          if (n.url) this.savePlace(s, n);
          s.trash = s.trash?.filter((x) => x.id !== c.id);
        }
      } else if (c.type === 'emptyTrash') {
        s.trash = [];
      } else if (c.type === 'reveal') {
        for (const n of ancestors(s, c.id)) n.expanded = true;
        s.focusRequest = { id: c.id, token: uid() };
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
        nodes.sort((a, b) => key(a).localeCompare(key(b))).forEach((n, i) => (n.position = i));
      } else if (c.type === 'undo' || c.type === 'redo') {
        const source = c.type === 'undo' ? s.history : s.redo;
        const snap = source?.pop();
        if (snap) {
          (c.type === 'undo' ? s.redo! : s.history!).push(before);
          const liveIds = new Set(s.bindings.map((b) => b.nodeId));
          const nodes = structuredClone(snap.nodes);
          for (const n of s.nodes.filter(
            (n) => liveIds.has(n.id) && !nodes.some((x) => x.id === n.id),
          ))
            nodes.push({ ...n, parentId: INBOX });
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
        if (c.type === 'saveClose') {
          if (!n.home) this.savePlace(s, n);
          await this.repo.save(s);
        }
        if (live) await this.api.tabs.remove(live.tabId);
        closeNode(
          s,
          n.id,
          c.type === 'saveClose'
            ? 'save'
            : c.type === 'remove' || c.type === 'closeRemove'
              ? 'remove'
              : undefined,
        );
      } else if (c.type === 'resolve') {
        if (!getNode(s, c.id).pending) throw new Error('This closure has already been resolved.');
        if (c.decision === 'save') this.savePlace(s, getNode(s, c.id));
        closeNode(s, c.id, c.decision);
      } else if (c.type === 'deleteContainer') {
        const n = getNode(s, c.id);
        if (n.type === 'tab' || n.id === INBOX) throw new Error('The Inbox cannot be deleted.');
        // Preserve all descendants and open tabs; only remove the selected container.
        for (const child of s.nodes.filter((a) => a.parentId === n.id))
          child.parentId = n.parentId ?? INBOX;
        s.nodes = s.nodes.filter((a) => a.id !== n.id);
        s.rules = s.rules?.filter((r) => r.folderId !== n.id);
        for (const m of s.mappings.filter((m) => m.folderId === n.id)) {
          const ids = s.bindings.filter((b) => b.groupId === m.groupId).map((b) => b.tabId);
          if (ids.length) {
            await this.api.tabs.ungroup(ids as [number, ...number[]]);
            s.bindings.filter((b) => ids.includes(b.tabId)).forEach((b) => (b.groupId = -1));
          }
        }
        s.mappings = s.mappings.filter((m) => m.folderId !== n.id);
      } else if (c.type === 'import') importBackup(s, c.text);
      if (
        ![
          'read',
          'reconcile',
          'export',
          'replace',
          'undo',
          'redo',
          'reveal',
          'statusUpsert',
          'statusDelete',
          'statusMove',
        ].includes(c.type)
      ) {
        s.history = [...(s.history ?? []), before].slice(-30);
        s.redo = [];
      }
      await this.project(s);
      s.error = undefined;
      await this.repo.save(s);
      return c.type === 'export' ? exportBackup(s) : structuredClone(s);
    } catch (e) {
      // Keep intentional tree mutations after partial API success. Next reconciliation
      // reads browser truth; no blind retries of destructive operations.
      s.error = e instanceof Error ? e.message : String(e);
      await this.repo.save(s);
      throw e;
    }
  }
}
