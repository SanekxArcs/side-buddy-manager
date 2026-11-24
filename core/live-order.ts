/** An open tab in one folder and window, as seen by the tree and by the Chrome tab strip. */
export interface LiveMember {
  id: string;
  /** Its place among the folder's children in the tree. */
  position: number;
  /** Its place in the Chrome tab strip now. */
  index: number;
  /**
   * Its place in the strip at the previous sync, when it was already open in this folder
   * and window. Missing for a tab that just opened or just came in from elsewhere.
   */
  before?: number;
  /** Dragged in from another folder or window: it takes its place from Chrome. */
  arrived?: boolean;
}

/**
 * New tree positions for open tabs the user moved in the Chrome tab strip; everything
 * else keeps its tree order. Tabs opening, closing or being grouped shift the other tabs'
 * indexes without changing their order, so those shifts change nothing here. A woken tab
 * Chrome put at the end of its group therefore no longer drags the folder into Chrome's
 * order. A moved tab goes right after the tab now to its left in Chrome, using only the
 * slots the folder's open tabs already hold, so saved tabs and subfolders keep their places.
 */
export function followChromeMoves(members: LiveMember[]): Map<string, number> {
  const known = members.filter((m) => m.before != null);
  // Tabs whose order relative to each other is unchanged: the longest run that is
  // increasing in both the old and the new strip order. The rest were moved.
  const byOld = [...known].sort((a, b) => a.before! - b.before!);
  const stay = new Set(longestIncreasing(byOld, (m) => m.index));
  const moved = new Set(
    members.filter((m) => m.arrived || (m.before != null && !stay.has(m))),
  );
  const result = new Map<string, number>();
  if (!moved.size) return result;
  const slots = members.map((m) => m.position).sort((a, b) => a - b);
  const order = members.filter((m) => !moved.has(m)).sort((a, b) => a.position - b.position);
  const strip = [...members].sort((a, b) => a.index - b.index);
  strip.forEach((m, i) => {
    if (!moved.has(m)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const k = order.indexOf(strip[j]!);
      if (k >= 0) {
        at = k + 1;
        break;
      }
    }
    order.splice(at, 0, m);
  });
  order.forEach((m, i) => {
    if (m.position !== slots[i]) result.set(m.id, slots[i]!);
  });
  return result;
}

/** The longest subsequence of `items` whose `key` strictly increases. */
function longestIncreasing<T>(items: T[], key: (item: T) => number): T[] {
  const tails: number[] = [];
  const prev: number[] = new Array(items.length).fill(-1);
  items.forEach((item, i) => {
    const k = key(item);
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (key(items[tails[mid]!]!) < k) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0) prev[i] = tails[lo - 1]!;
    tails[lo] = i;
  });
  const out: T[] = [];
  for (let i = tails.at(-1) ?? -1; i >= 0; i = prev[i]!) out.push(items[i]!);
  return out.reverse();
}
