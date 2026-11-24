import { describe, expect, it } from 'vitest';
import { followChromeMoves, type LiveMember } from '../core/live-order';

const order = (members: LiveMember[]) => {
  const next = followChromeMoves(members);
  return [...members]
    .map((m) => ({ id: m.id, position: next.get(m.id) ?? m.position }))
    .sort((a, b) => a.position - b.position)
    .map((m) => m.id);
};

describe('followChromeMoves', () => {
  it('keeps the tree order when other tabs open or close and indexes only shift', () => {
    // Tree A B C, Chrome strip C A B since an earlier wake; a tab to the left closed.
    const members = [
      { id: 'A', position: 0, before: 5, index: 4 },
      { id: 'B', position: 1, before: 6, index: 5 },
      { id: 'C', position: 2, before: 4, index: 3 },
    ];
    expect(followChromeMoves(members).size).toBe(0);
    expect(order(members)).toEqual(['A', 'B', 'C']);
  });

  it('leaves a woken tab in its tree place when Chrome puts it at the end of the group', () => {
    // B woke at the end of the window, then joined the group's end.
    const members = [
      { id: 'A', position: 0, before: 2, index: 2 },
      { id: 'B', position: 1, before: 9, index: 4 },
      { id: 'C', position: 2, before: 3, index: 3 },
    ];
    expect(order(members)).toEqual(['A', 'B', 'C']);
  });

  it('moves only the tab the user dragged in the strip, next to its new left neighbour', () => {
    // Tree A B C D; Chrome had A B C D, the user dragged D between A and B.
    const members = [
      { id: 'A', position: 0, before: 0, index: 0 },
      { id: 'B', position: 1, before: 1, index: 2 },
      { id: 'C', position: 2, before: 2, index: 3 },
      { id: 'D', position: 3, before: 3, index: 1 },
    ];
    expect(order(members)).toEqual(['A', 'D', 'B', 'C']);
  });

  it('does not import an older strip mismatch when one tab is dragged', () => {
    // Tree A B C D, strip B A C D (mismatch from an earlier wake); user drags D to the front.
    const members = [
      { id: 'A', position: 0, before: 1, index: 2 },
      { id: 'B', position: 1, before: 0, index: 1 },
      { id: 'C', position: 2, before: 2, index: 3 },
      { id: 'D', position: 3, before: 3, index: 0 },
    ];
    expect(order(members)).toEqual(['D', 'A', 'B', 'C']);
  });

  it('keeps new tabs where the tree put them', () => {
    const members = [
      { id: 'A', position: 0, before: 0, index: 1 },
      { id: 'N', position: 1, index: 0 },
      { id: 'B', position: 2, before: 1, index: 2 },
    ];
    expect(order(members)).toEqual(['A', 'N', 'B']);
  });

  it('places a tab dragged in from another folder by its Chrome neighbour, in the existing slots', () => {
    const members = [
      { id: 'A', position: 0, before: 0, index: 0 },
      { id: 'B', position: 4, before: 1, index: 2 },
      { id: 'X', position: 9, index: 1, arrived: true },
    ];
    const next = followChromeMoves(members);
    expect(order(members)).toEqual(['A', 'X', 'B']);
    expect([...next.values()].every((p) => [0, 4, 9].includes(p))).toBe(true);
  });
});
