import {
  addToTrash,
  HISTORY_LIMIT,
  INBOX,
  type State,
  type TreeNode,
  type TreeSnapshot,
} from './model';

/** The undo/redo entry for a step that turned `before` into `after`. */
function withDropIds(before: TreeSnapshot, after: TreeNode[]): TreeSnapshot {
  const had = new Set(before.nodes.map((n) => n.id));
  return { ...before, dropIds: after.filter((n) => !had.has(n.id)).map((n) => n.id) };
}

/** Records the step that turned `before` into the current tree; undone steps are forgotten. */
export function recordStep(s: State, before: TreeSnapshot): void {
  s.history = [...(s.history ?? []), withDropIds(before, s.nodes)].slice(-HISTORY_LIMIT);
  s.redo = [];
}

/** The tree after going back to `snap`, with everything that is not part of the step kept. */
function nodesAfterStep(s: State, snap: TreeSnapshot, wentAway: boolean): TreeNode[] {
  const liveIds = new Set(s.bindings.map((b) => b.nodeId));
  const nodes = structuredClone(snap.nodes);
  // What appeared after the step is not part of it and stays where it is. Entries
  // written before `dropIds` existed cannot tell the two apart.
  const inSnap = new Set(nodes.map((n) => n.id));
  const drop = snap.dropIds && new Set(snap.dropIds);
  // A page visited in a tab the step opened is the user's, not the step's; a mere copy
  // of a link that stays (Duplicate) is not.
  const urls = new Set(nodes.map((n) => n.url));
  const visited = (n: TreeNode) =>
    !wentAway && !!n.home?.auto && n.home.at >= snap.at && !urls.has(n.url);
  const later = s.nodes.filter((n) => drop && !inSnap.has(n.id) && (!drop.has(n.id) || visited(n)));
  const stays = new Set([...inSnap, ...later.map((n) => n.id)]);
  for (const n of later)
    nodes.push({
      ...n,
      parentId: n.parentId === null || stays.has(n.parentId) ? n.parentId : INBOX,
    });
  for (const n of s.nodes)
    if (liveIds.has(n.id) && !stays.has(n.id)) nodes.push({ ...n, parentId: INBOX });
  return nodes;
}

/**
 * What this only brings back from Recently removed is not the step's own, and the way
 * back would not return it there: leave it out of `dropIds`, so it stays. One entry
 * per address is enough, and none if the way back has that address anyway.
 */
function withoutRevived(
  s: State,
  nodes: TreeNode[],
  before: TreeSnapshot,
  wentAway: boolean,
): TreeNode[] {
  const trashed = new Set(wentAway ? s.trash?.map((x) => x.node.id) : []);
  const revived = (n: TreeNode) =>
    trashed.has(n.id) &&
    !before.nodes.some((x) => x.url === n.url) &&
    nodes.find((x) => trashed.has(x.id) && x.url === n.url) === n;
  return nodes.filter((n) => !revived(n));
}

/** Links of the current tree that are not in `nodes` and belong in Recently removed. */
function leavingLinks(
  s: State,
  nodes: TreeNode[],
  snap: TreeSnapshot,
  wentAway: boolean,
): TreeNode[] {
  const kept = new Set(nodes.map((n) => n.id));
  return s.nodes.filter(
    (n) =>
      n.type === 'tab' &&
      n.url &&
      !kept.has(n.id) &&
      // Without `dropIds`, a link Chrome's close left behind may be newer than the step.
      (wentAway || (!snap.dropIds && n.home?.auto)),
  );
}

/** Undoes or redoes one step; `before` is the tree as it is now, kept for the way back. */
export function stepHistory(s: State, direction: 'undo' | 'redo', before: TreeSnapshot): void {
  const source = direction === 'undo' ? s.history : s.redo;
  const snap = source?.pop();
  if (!snap) return;
  // Whether links this takes out of the tree go (back) to Recently removed.
  const wentAway = (direction === 'undo') === (snap.title === 'restoreTrash');
  const nodes = nodesAfterStep(s, snap, wentAway);
  // The entry keeps the name of the step it reverses, so the way back is known too.
  (direction === 'undo' ? s.redo! : s.history!).push({
    ...withDropIds(before, withoutRevived(s, nodes, before, wentAway)),
    title: snap.title,
  });
  // Recently removed follows the tree: what came back leaves it, what went away again
  // returns to it, so nothing is in both places or in neither.
  const leaving = leavingLinks(s, nodes, snap, wentAway);
  const kept = new Set(nodes.map((n) => n.id));
  s.trash = (s.trash ?? []).filter((x) => !kept.has(x.node.id));
  addToTrash(s, leaving);
  s.nodes = nodes;
  s.rules = structuredClone(snap.rules);
}
