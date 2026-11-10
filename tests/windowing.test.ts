import { describe, expect, it } from 'vitest';
import { rowAt, rowOffsets, shouldWindow, windowRange, WINDOW_THRESHOLD } from '../lib/windowing';

describe('windowed lists', () => {
  it('windows only lists above the threshold', () => {
    expect(shouldWindow(WINDOW_THRESHOLD)).toBe(false);
    expect(shouldWindow(WINDOW_THRESHOLD + 1)).toBe(true);
    // The bookmark tree uses a lower threshold.
    expect(shouldWindow(200, 200)).toBe(false);
    expect(shouldWindow(201, 200)).toBe(true);
  });
  it('computes running offsets from row sizes', () => {
    expect(rowOffsets([1, 2, 3], (n) => n * 10)).toEqual([0, 10, 30, 60]);
    expect(rowOffsets([], () => 28)).toEqual([0]);
  });
  it('finds the row covering a position', () => {
    const offsets = rowOffsets(Array.from({ length: 10 }), () => 28);
    expect(rowAt(offsets, 0)).toBe(0);
    expect(rowAt(offsets, 27)).toBe(0);
    expect(rowAt(offsets, 28)).toBe(1);
    expect(rowAt(offsets, 10_000)).toBe(10);
  });
  it('renders the rows in view plus overscan, clamped to the list', () => {
    const offsets = rowOffsets(Array.from({ length: 1000 }), () => 28);
    expect(windowRange(offsets, 0, 280)).toEqual({ start: 0, end: 21 });
    expect(windowRange(offsets, 28 * 500, 280)).toEqual({ start: 490, end: 521 });
    expect(windowRange(offsets, 28 * 995, 280)).toEqual({ start: 985, end: 1000 });
  });
});
