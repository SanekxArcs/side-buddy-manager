import type { State, TreeNode } from './model';

/** Per-operation index: safe for mutable engine state as well as immutable UI snapshots. */
export function treeIndex(s: State, withPaths = false) {
  const byId = new Map(s.nodes.map((n) => [n.id, n]));
  const byParent = new Map<string | null, TreeNode[]>();
  const bindings = new Map(s.bindings.map((b) => [b.nodeId, b]));
  if (byId.size !== s.nodes.length) throw Error('Duplicate item IDs.');
  for (const n of s.nodes) {
    const list = byParent.get(n.parentId) ?? [];
    list.push(n);
    byParent.set(n.parentId, list);
  }
  for (const list of byParent.values())
    list.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const archived = new Set<string>(),
    workspace = new Map<string, string>(),
    paths = new Map<string, string>();
  const tabs = new Map<string, number>(),
    kept = new Map<string, number>(),
    live = new Map<string, number>(),
    awake = new Map<string, number>(),
    audible = new Map<string, number>();
  const order: TreeNode[] = [],
    stack = [...(byParent.get(null) ?? [])].reverse();
  while (stack.length) {
    const n = stack.pop()!;
    order.push(n);
    if ((n.type === 'folder' && n.archived) || (n.parentId && archived.has(n.parentId)))
      archived.add(n.id);
    workspace.set(n.id, n.type === 'workspace' ? n.id : workspace.get(n.parentId!)!);
    if (withPaths) {
      const parent = n.parentId ? (paths.get(n.parentId) ?? '') : '';
      const full = parent ? parent + ' / ' + n.title : n.title;
      // Keep search/UI metadata bounded for pathological 50,000-level imports.
      paths.set(
        n.id,
        full.length <= 1024 ? full : full.slice(0, 96) + ' / … / ' + full.slice(-900),
      );
    }
    const children = byParent.get(n.id) ?? [];
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]!);
  }
  if (order.length !== s.nodes.length) throw Error('Tree contains a cycle or missing parent.');
  for (let i = order.length - 1; i >= 0; i--) {
    const n = order[i]!;
    tabs.set(n.id, (tabs.get(n.id) ?? 0) + Number(n.type === 'tab'));
    kept.set(n.id, (kept.get(n.id) ?? 0) + Number(n.type === 'tab'));
    live.set(n.id, (live.get(n.id) ?? 0) + Number(n.type === 'tab' && bindings.has(n.id)));
    const b = n.type === 'tab' ? bindings.get(n.id) : undefined;
    // Open tabs that Sleep would unload: not already asleep, viewed or playing sound.
    awake.set(
      n.id,
      (awake.get(n.id) ?? 0) +
        Number(!!b && !b.discarded && !b.active && !b.audible && !n.keepAwake),
    );
    audible.set(n.id, (audible.get(n.id) ?? 0) + Number(!!b?.audible));
    if (n.parentId) {
      tabs.set(n.parentId, (tabs.get(n.parentId) ?? 0) + tabs.get(n.id)!);
      if (!(n.type === 'folder' && n.archived))
        kept.set(n.parentId, (kept.get(n.parentId) ?? 0) + kept.get(n.id)!);
      live.set(n.parentId, (live.get(n.parentId) ?? 0) + live.get(n.id)!);
      awake.set(n.parentId, (awake.get(n.parentId) ?? 0) + awake.get(n.id)!);
      audible.set(n.parentId, (audible.get(n.parentId) ?? 0) + audible.get(n.id)!);
    }
  }
  function descendants(id: string) {
    const found = byId.get(id);
    if (!found) throw Error('This item no longer exists.');
    const result: TreeNode[] = [],
      todo = [found];
    while (todo.length) {
      const n = todo.pop()!;
      result.push(n);
      for (const child of byParent.get(n.id) ?? []) todo.push(child);
    }
    return result;
  }
  return {
    byId,
    byParent,
    bindings,
    archived,
    workspace,
    paths,
    tabs,
    /** Tabs per item without the folders archived inside it. */
    kept,
    live,
    awake,
    /** Open tabs playing sound, counted per item including everything inside a folder. */
    audible,
    descendants,
  };
}
