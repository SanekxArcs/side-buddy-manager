import type { Binding, State, TreeNode } from './model';
import { treeIndex } from './tree-index';

export type DuplicateMode = 'open' | 'saved';
export type DuplicateProtection =
  | 'active'
  | 'pinned'
  | 'audible'
  | 'away'
  | 'essential'
  | 'keepOpen';
export interface DuplicateItem {
  node: TreeNode;
  binding?: Binding;
  path: string;
  protected?: DuplicateProtection;
  metadata: boolean;
  archived: boolean;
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

export function duplicatePreview(s: State, mode: DuplicateMode, workspaceId?: string) {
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
      node.type !== 'tab' || mode === 'saved' ? node.title : node.customTitle,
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
    if (node.type !== 'tab' || node.pending || !!binding !== (mode === 'open')) continue;
    const url = binding ? node.url : (node.home?.url ?? node.url);
    if (!url || !/^https?:\/\//i.test(url)) continue;
    const protection = duplicateProtection(node, binding);
    const item: DuplicateItem = {
      node,
      binding,
      protected: protection,
      path: index.paths.get(node.parentId!) ?? '',
      archived: index.archived.has(node.id),
      metadata: !!(
        node.home ||
        node.customTitle ||
        node.notes ||
        node.icon ||
        node.favorite ||
        node.essential ||
        index.archived.has(node.id)
      ),
    };
    const list = groups.get(url) ?? [];
    list.push(item);
    groups.set(url, list);
  }
  const result: DuplicateGroup[] = [];
  for (const [url, members] of groups) {
    if (members.length < 2) continue;
    members.sort(
      (a, b) =>
        Number(!!b.protected) - Number(!!a.protected) ||
        Number(b.metadata) - Number(a.metadata) ||
        a.node.id.localeCompare(b.node.id),
    );
    const keeperId = members[0]!.node.id;
    result.push({
      id: `${mode}:${keeperId}`,
      url,
      members,
      keeperId,
      suggested:
        mode === 'open'
          ? members
              .filter((m) => m.node.id !== keeperId && !m.protected && !m.metadata)
              .map((m) => m.node.id)
          : [],
    });
  }
  result.sort((a, b) => a.url.localeCompare(b.url));
  const source = JSON.stringify([mode, workspaceId, observations]);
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
  for (const id of new Set(tabIds)) {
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
  mode: DuplicateMode,
  ids: string[],
  expected: string,
  workspaceId?: string,
) {
  if (!ids.length || ids.length > 100 || new Set(ids).size !== ids.length)
    throw Error('Select between 1 and 100 distinct duplicate copies.');
  const preview = duplicatePreview(s, mode, workspaceId);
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
