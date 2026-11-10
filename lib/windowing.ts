/** Lists longer than this render only the rows near the viewport; shorter ones animate. */
export const WINDOW_THRESHOLD = 300;

/** Whether a list of `count` rows should be windowed instead of fully rendered. */
export const shouldWindow = (count: number, threshold = WINDOW_THRESHOLD) => count > threshold;

/** Running top offsets: `out[i]` is where row i starts, `out[count]` the total height. */
export function rowOffsets<T>(items: readonly T[], size: (item: T) => number) {
  const out = [0];
  for (const item of items) out.push(out[out.length - 1]! + size(item));
  return out;
}

/** Index of the row that covers `at` pixels from the top (the last row past the end). */
export function rowAt(offsets: readonly number[], at: number) {
  let lo = 0,
    hi = offsets.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (offsets[mid + 1]! <= at) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The rows to render for a viewport, `overscan` extra on each side; `end` is exclusive. */
export function windowRange(
  offsets: readonly number[],
  top: number,
  height: number,
  overscan = 10,
) {
  const count = offsets.length - 1;
  return {
    start: Math.max(0, rowAt(offsets, top) - overscan),
    end: Math.min(count, rowAt(offsets, top + height) + overscan + 1),
  };
}
