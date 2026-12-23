import { INBOX, type Binding, type State, type TreeNode } from './model';
import { importedTop } from './tidy';
import { treeIndex } from './tree-index';

export type DuplicateProtection =
  | 'active'
  | 'pinned'
  | 'audible'
  | 'away'
  | 'essential'
  | 'keepOpen'
  | 'nested';
export interface DuplicateItem {
  node: TreeNode;
  binding?: Binding;
  path: string;
  protected?: DuplicateProtection;
  /** User data that the scan never ticks for removal on its own. */
  metadata: boolean;
  archived: boolean;
  /**
   * 3: in a folder (or under a tab), 2: in a top folder Chrome made for a tab group,
   * 1: loose in a workspace other than Inbox, 0: loose in Inbox.
   */
  place: number;
  /** A pinned copy whose pin is not protected because another pinned copy stays. */
  extraPin?: boolean;
}
export interface DuplicateGroup {
  id: string;
  url: string;
  members: DuplicateItem[];
  keeperId: string;
  suggested: string[];
}
export interface DuplicateReport {
  id: string;
  closed: number;
  removed: number;
  skipped: number;
  failed: number;
}

/** Why a copy must never be cleaned up automatically, if it must not. */
export function duplicateProtection(
  node: TreeNode,
  binding?: Binding,
): DuplicateProtection | undefined {
  return node.essential
    ? 'essential'
    : node.keepOpen
      ? 'keepOpen'
      : binding?.active
        ? 'active'
        : binding?.pinned || (!binding && node.home?.pinned)
          ? 'pinned'
          : binding?.audible
            ? 'audible'
            : binding && node.home && node.home.url !== node.url
              ? 'away'
              : undefined;
}

/**
 * Every copy of an exact HTTP(S) address, open tabs and saved links together. An open tab
 * counts at its current address, a saved link at its saved home.
 */
export function duplicatePreview(s: State, workspaceId?: string) {
  const index = treeIndex(s, true);
  if (workspaceId && index.byId.get(workspaceId)?.type !== 'workspace')
    throw Error('Choose a workspace for duplicate review.');
  const nodes = workspaceId ? index.descendants(workspaceId) : s.nodes;
  const groups = new Map<string, DuplicateItem[]>();
  const observations: unknown[] = [];
  for (const node of nodes) {
    const binding = index.bindings.get(node.id);
    // Include destinations and all members in the stale-review guard, not just selected extras.
    // Extension messaging may reorder object keys; fingerprint named fields in a fixed order.
    observations.push([
      node.id,
      node.type,
      node.parentId,
      node.type !== 'tab' || !binding ? node.title : node.customTitle,
      node.url,
      node.customTitle,
      node.home
        ? [node.home.url, node.home.title, node.home.pinned, node.home.at, node.home.allowTemporary]
        : null,
      node.notes,
      node.icon,
      !!node.favorite,
      !!node.essential,
      !!node.archived,
      !!node.autoRouteDisabled,
      node.color,
      node.status,
      !!node.colorByStatus,
      node.position,
      !!node.pending,
      binding
        ? [
            binding.tabId,
            binding.windowId,
            binding.groupId,
            binding.pinned,
            !!binding.active,
            !!binding.audible,
          ]
        : null,
    ]);
    if (node.type !== 'tab' || node.pending) continue;
    const url = binding ? node.url : (node.home?.url ?? node.url);
    if (!url || !/^https?:\/\//i.test(url)) continue;
    // Removing a copy that holds other items would orphan them.
    const protection =
      duplicateProtection(node, binding) ?? (index.byParent.has(node.id) ? 'nested' : undefined);
    const parent = node.parentId ? index.byId.get(node.parentId) : undefined;
    const item: DuplicateItem = {
      node,
      binding,
      protected: protection,
      path: index.paths.get(node.parentId!) ?? '',
      archived: index.archived.has(node.id),
      // A saved address alone is not user data: every saved link has one.
      metadata: !!(
        node.customTitle ||
        node.notes ||
        node.icon ||
        node.favorite ||
        node.essential ||
        index.archived.has(node.id)
      ),
      place:
        parent?.type === 'workspace'
          ? Number(parent.id !== INBOX)
          : importedTop(parent, index.byId.get(parent?.parentId ?? ''))
            ? 2
            : 3,
    };
    const list = groups.get(url) ?? [];
    list.push(item);
    groups.set(url, list);
  }
  const result: DuplicateGroup[] = [];
  for (const [url, members] of groups) {
    if (members.length < 2) continue;
    // The copy listed first stays by default. Priority: protected (pinned before the rest),
    // then the best place (a folder, a top folder Chrome made, then a workspace other than
    // Inbox, then Inbox),
    // then copies with user data, then open tabs. Equal copies keep the oldest entry.
    members.sort(
      (a, b) =>
        Number(!!b.protected) - Number(!!a.protected) ||
        Number(b.protected === 'pinned') - Number(a.protected === 'pinned') ||
        b.place - a.place ||
        Number(b.metadata) - Number(a.metadata) ||
        Number(!!b.binding) - Number(!!a.binding) ||
        a.node.id.localeCompare(b.node.id),
    );
    const keeperId = members[0]!.node.id;
    // One pinned copy is enough: further pinned copies of the same address may go.
    let pinned = false;
    for (const m of members) {
      if (m.protected === 'pinned' && pinned) {
        m.protected = undefined;
        m.extraPin = true;
      }
      // An active pinned tab is protected as active and still counts as the pin that stays.
      if (m.binding ? m.binding.pinned : m.node.home?.pinned) pinned = true;
    }
    result.push({
      id: keeperId,
      url,
      members,
      keeperId,
      suggested: members
        .filter((m) => m.node.id !== keeperId && !m.protected && !m.metadata)
        .map((m) => m.node.id),
    });
  }
  result.sort((a, b) => a.url.localeCompare(b.url));
  const source = JSON.stringify([workspaceId, observations]);
  // Stale UI guard only; authorization and semantic validation remain independent.
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < source.length; i++) {
    a = Math.imul(a ^ source.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ source.charCodeAt(i);
  }
  return {
    groups: result,
    fingerprint: `${source.length}:${a >>> 0}:${b >>> 0}`,
    revision: s.revision ?? 0,
  };
}

/**
 * Extra copies among the given tabs, open or saved, that AI grouping may remove: each
 * shares an exact address with a copy that stays. The kept copy is the protected or
 * annotated one first, then a saved link (durable), then an open tab. Protected copies,
 * copies with notes, an icon or a favorite mark, and open tabs with a saved home or
 * custom name (as in the Duplicates manager) are never listed.
 */
export function duplicateExtras(
  s: State,
  tabIds: string[],
): { id: string; keeperId: string; open: boolean }[] {
  const index = treeIndex(s);
  const byAddress = new Map<
    string,
    { node: TreeNode; open: boolean; guarded: boolean; annotated: boolean }[]
  >();
  // Pinned tabs are never grouped, but a pinned copy still keeps its address.
  const pins = s.nodes
    .filter((n) => {
      const b = index.bindings.get(n.id);
      return n.type === 'tab' && (b ? b.pinned : n.home?.pinned);
    })
    .map((n) => n.id);
  for (const id of new Set([...tabIds, ...pins])) {
    const node = index.byId.get(id);
    if (node?.type !== 'tab' || node.pending) continue;
    const binding = index.bindings.get(id);
    const url = binding ? node.url : (node.home?.url ?? node.url);
    if (!url || !/^https?:\/\//i.test(url)) continue;
    const copies = byAddress.get(url) ?? [];
    copies.push({
      node,
      open: !!binding,
      guarded: !!duplicateProtection(node, binding),
      annotated: !!(
        node.notes ||
        node.icon ||
        node.favorite ||
        index.archived.has(id) ||
        (binding && (node.home || node.customTitle))
      ),
    });
    byAddress.set(url, copies);
  }
  const extras: { id: string; keeperId: string; open: boolean }[] = [];
  for (const copies of byAddress.values()) {
    if (copies.length < 2) continue;
    copies.sort(
      (a, b) =>
        Number(b.guarded) - Number(a.guarded) ||
        Number(b.annotated) - Number(a.annotated) ||
        Number(!!b.node.home) - Number(!!a.node.home) ||
        Number(b.open) - Number(a.open) ||
        (a.node.home?.at ?? 0) - (b.node.home?.at ?? 0) ||
        a.node.id.localeCompare(b.node.id),
    );
    const keeperId = copies[0]!.node.id;
    for (const c of copies.slice(1))
      if (!c.guarded && !c.annotated) extras.push({ id: c.node.id, keeperId, open: c.open });
  }
  return extras;
}

export function validateDuplicateCleanup(
  s: State,
  ids: string[],
  expected: string,
  workspaceId?: string,
) {
  if (!ids.length || ids.length > 100 || new Set(ids).size !== ids.length)
    throw Error('Select between 1 and 100 distinct duplicate copies.');
  const preview = duplicatePreview(s, workspaceId);
  if (preview.fingerprint !== expected)
    throw Error('Duplicates changed since this review. Scan again before applying.');
  const selected = new Set(ids),
    found = new Map<string, { item: DuplicateItem; group: DuplicateGroup }>();
  for (const group of preview.groups) {
    if (group.members.every((m) => selected.has(m.node.id)))
      throw Error('Keep at least one copy of every address.');
    for (const item of group.members)
      if (selected.has(item.node.id)) {
        if (item.protected) throw Error('Protected copies cannot be cleaned up here.');
        found.set(item.node.id, { item, group });
      }
  }
  if (ids.some((id) => !found.has(id)))
    throw Error('Select only copies listed in this duplicate review.');
  return ids.map((id) => found.get(id)!);
}
