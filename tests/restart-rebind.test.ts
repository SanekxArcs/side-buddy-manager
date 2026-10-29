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
});
