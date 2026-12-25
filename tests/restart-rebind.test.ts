import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { type State } from '../core/model';
import { harness } from './helpers';

// An extension update clears session storage, so the engine starts a fresh session and
// matches Chrome's still-open tabs back to their tree entries.
describe('rebinding open tabs after an extension update', () => {
  it('keeps pinned apps whose address changed instead of duplicating them', async () => {
    const h = harness();
    h.addTab(1, 'https://mail.google.com/mail/u/0/#inbox', 1, -1, true);
    h.addTab(2, 'https://docs.google.com/document/d/a/edit', 1, -1, true);
    h.addTab(3, 'https://docs.google.com/document/d/b/edit', 1, -1, true);
    h.addTab(4, 'https://news.test/today', 1);
    let e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    const nodeOf = (s: State, tabId: number) => s.bindings.find((b) => b.tabId === tabId)!.nodeId;

    // Single-page apps move on while the extension restarts.
    delete h.session.sessionId;
    h.tabs[0]!.url = 'https://mail.google.com/mail/u/0/#inbox/FMfcg';
    h.tabs[1]!.url = 'https://docs.google.com/document/d/a/edit#heading=h.1';
    h.tabs[2]!.url = 'https://docs.google.com/document/d/b/edit?tab=t.0';
    h.tabs[3]!.url = 'https://news.test/tomorrow';
    e = new Engine(h.api, h.repo);
    const after = (await e.execute({ type: 'read' })) as State;

    expect(after.nodes.map((n) => n.id).sort()).toEqual(before.nodes.map((n) => n.id).sort());
    for (const tabId of [1, 2, 3, 4]) expect(nodeOf(after, tabId)).toBe(nodeOf(before, tabId));
    expect(after.nodes.filter((n) => n.home?.pinned)).toHaveLength(3);
  });

  it('does not hand an old entry to a tab from another site', async () => {
    const h = harness();
    h.addTab(1, 'https://mail.google.com/mail/u/0/#inbox', 1, -1, true);
    let e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    delete h.session.sessionId;
    h.tabs[0]!.url = 'https://calendar.google.com/calendar/r';
    e = new Engine(h.api, h.repo);
    const after = (await e.execute({ type: 'read' })) as State;
    expect(after.bindings[0]!.nodeId).not.toBe(before.bindings[0]!.nodeId);
  });

  // Tab 20 comes back without an address, so it gets an entry of its own.
  const restoredBlank = async (pinned: boolean, first = '') => {
    const h = harness();
    h.addTab(10, 'https://mail.test/', 1, -1, pinned);
    h.addTab(12, 'https://other.test/');
    let e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'reconcile' })) as State;
    const former = s.bindings.find((b) => b.tabId === 10)!.nodeId;
    for (const key of Object.keys(h.session)) delete h.session[key];
    h.tabs.length = 0;
    h.addTab(22, 'https://other.test/');
    const tab = h.addTab(20, first, 1, -1, pinned);
    e = new Engine(h.api, h.repo);
    s = (await e.execute({ type: 'reconcile' })) as State;
    const own = s.bindings.find((b) => b.tabId === 20)!.nodeId;
    expect(own).not.toBe(former);
    const go = async (url: string) => {
      tab.url = url;
      e.observeTabUrl(20, url);
      return (await e.execute({ type: 'reconcile' })) as State;
    };
    return { e, former, own, go };
  };

  it('keeps an entry saved after the restart when its tab goes to a former address', async () => {
    const { e, own, go } = await restoredBlank(false);
    await go('https://saved.test/c');
    await e.execute({ type: 'savePlace', id: own });
    const s = await go('https://mail.test/');
    expect(s.nodes.find((n) => n.id === own)?.home?.url).toBe('https://saved.test/c');
    expect(s.bindings.find((b) => b.tabId === 20)!.nodeId).toBe(own);
  });

  it('keeps an entry given notes after the restart when its tab goes to a former address', async () => {
    const { e, own, go } = await restoredBlank(false);
    await e.execute({ type: 'edit', id: own, notes: 'Keep me' });
    const s = await go('https://mail.test/');
    expect(s.nodes.find((n) => n.id === own)?.notes).toBe('Keep me');
    expect(s.bindings.find((b) => b.tabId === 20)!.nodeId).toBe(own);
  });

  it('returns a pinned tab restored without an address to its former entry', async () => {
    const { former, own, go } = await restoredBlank(true);
    const s = await go('https://mail.test/');
    expect(s.nodes.some((n) => n.id === own)).toBe(false);
    expect(s.bindings.find((b) => b.tabId === 20)!.nodeId).toBe(former);
  });

  it('returns a pinned tab to its former entry after a stop at a login page', async () => {
    const { former, own, go } = await restoredBlank(true, 'https://login.test/');
    const s = await go('https://mail.test/');
    expect(s.nodes.some((n) => n.id === own)).toBe(false);
    expect(s.bindings.find((b) => b.tabId === 20)!.nodeId).toBe(former);
  });
});
