import { describe, it, expect } from 'vitest';
import { initialState, mainWindowId, type Binding } from '../core/model';

const bind = (tabId: number, windowId: number): Binding => ({
  nodeId: `n${tabId}`,
  tabId,
  windowId,
  groupId: -1,
  index: tabId,
  pinned: false,
});

describe('main window', () => {
  it('is the window with the most live tabs', () => {
    const s = initialState();
    s.bindings = [bind(1, 7), bind(2, 3), bind(3, 7), bind(4, 9)];
    expect(mainWindowId(s)).toBe(7);
  });
  it('prefers the oldest window on a tie and is undefined without tabs', () => {
    const s = initialState();
    expect(mainWindowId(s)).toBeUndefined();
    s.bindings = [bind(1, 9), bind(2, 4)];
    expect(mainWindowId(s)).toBe(4);
  });
});
