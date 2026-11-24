import { describe, expect, it } from 'vitest';
import {
  ABOUT_BLANK_GRACE,
  NEW_TAB_GRACE,
  blankTabsToClose,
  type BlankTabCandidate,
} from '../core/blank-tabs';

const tab = (id: number, url: string, extra: Partial<BlankTabCandidate> = {}): BlankTabCandidate => ({
  id,
  windowId: 1,
  url,
  title: url,
  active: false,
  pinned: false,
  status: 'complete',
  lastAccessed: id,
  ...extra,
});
/** Sees the tabs once, then again after `later` ms. */
function after(tabs: BlankTabCandidate[], later: number) {
  const since = new Map<number, number>();
  blankTabsToClose(tabs, since, 0);
  return blankTabsToClose(tabs, since, later);
}

describe('blankTabsToClose', () => {
  it('keeps only the active New Tab in a window', () => {
    const tabs = [
      tab(1, 'chrome://newtab/'),
      tab(2, 'chrome://newtab/', { active: true }),
      tab(3, 'chrome://newtab/'),
      tab(4, 'https://example.com/'),
    ];
    expect(after(tabs, NEW_TAB_GRACE).close.sort()).toEqual([1, 3]);
  });

  it('keeps the New Tab used last when none is active, one per window', () => {
    const tabs = [
      tab(1, 'chrome://newtab/', { lastAccessed: 50 }),
      tab(2, 'chrome://newtab/', { lastAccessed: 10 }),
      tab(3, 'chrome://newtab/', { windowId: 2 }),
    ];
    expect(after(tabs, NEW_TAB_GRACE).close).toEqual([2]);
  });

  it('waits out the grace period and asks to look again', () => {
    const tabs = [tab(1, 'chrome://newtab/'), tab(2, 'chrome://newtab/', { active: true })];
    const since = new Map<number, number>();
    const first = blankTabsToClose(tabs, since, 0);
    expect(first.close).toEqual([]);
    expect(first.recheckIn).toBeGreaterThan(0);
  });

  it('closes background about:blank tabs but not the active one', () => {
    const tabs = [
      tab(1, 'about:blank'),
      tab(2, 'about:blank', { active: true }),
      tab(3, 'about:blank', { title: '' }),
    ];
    expect(after(tabs, ABOUT_BLANK_GRACE).close.sort()).toEqual([1, 3]);
    expect(after(tabs, ABOUT_BLANK_GRACE - 1000).close).toEqual([]);
  });

  it('leaves blank pages that are in use or on their way somewhere', () => {
    const tabs = [
      tab(1, 'https://opener.example/'),
      tab(2, 'about:blank', { openerTabId: 1 }),
      tab(3, 'about:blank', { title: 'Print preview' }),
      tab(4, 'about:blank', { pendingUrl: 'https://example.com/' }),
      tab(5, 'about:blank', { status: 'loading' }),
      tab(6, 'about:blank', { pinned: true }),
      tab(7, 'about:blank', { openerTabId: 99 }),
    ];
    expect(after(tabs, ABOUT_BLANK_GRACE).close).toEqual([7]);
  });

  it('restarts the clock when a tab leaves a blank page', () => {
    const since = new Map<number, number>();
    blankTabsToClose([tab(1, 'about:blank')], since, 0);
    blankTabsToClose([tab(1, 'https://example.com/')], since, 1000);
    expect(since.has(1)).toBe(false);
    blankTabsToClose([], since, 2000);
    expect(since.size).toBe(0);
  });
});
