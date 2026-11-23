import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { children, getNode, INBOX, initialState, makeNode, type State } from '../core/model';
import { harness } from './helpers';

const open = (h: ReturnType<typeof harness>, id: number, url: string, opener: number) => {
  const tab = h.addTab(id, url);
  tab.openerTabId = opener;
  return tab;
};

describe('tabs opened from a pin', () => {
  const seed = () => {
    const s = initialState();
    s.nodes.push(makeNode('folder', 'Clients', INBOX, 0));
    return s;
  };

  it('gather in a folder named after the pin, first in its workspace', async () => {
    const h = harness(seed());
    h.addTab(1, 'https://jira.test/board', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const pin = getNode(s, s.bindings[0]!.nodeId);
    open(h, 2, 'https://jira.test/issue/1', 1);
    e.invalidate();
    s = (await e.execute({ type: 'reconcile' })) as State;
    const folder = s.nodes.find((n) => n.pinSource === pin.id)!;
    expect(folder).toMatchObject({
      type: 'folder',
      title: 'https://jira.test/board',
      parentId: INBOX,
    });
    // The pinned entry itself lives in the Inbox too, hidden from the tree.
    expect(children(s, INBOX).map((n) => n.id)).toEqual(
      [folder.id, 'Clients', pin.id].map((x) =>
        x === 'Clients' ? s.nodes.find((n) => n.title === 'Clients')!.id : x,
      ),
    );
    const child = getNode(s, s.bindings.find((b) => b.tabId === 2)!.nodeId);
    expect(child.parentId).toBe(folder.id);
    expect(child.openedFrom).toBe(pin.id);
    // A second tab from the same pin joins the same folder; one from inside stays there.
    open(h, 3, 'https://jira.test/issue/2', 1);
    open(h, 4, 'https://jira.test/issue/1/comments', 2);
    e.invalidate();
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.filter((n) => n.pinSource === pin.id)).toHaveLength(1);
    expect(children(s, folder.id).map((n) => n.title)).toEqual([
      'https://jira.test/issue/1',
      'https://jira.test/issue/1/comments',
      'https://jira.test/issue/2',
    ]);
  });

  it('removes the folder once nothing is left in it, keeps it with saved addresses', async () => {
    const h = harness(seed());
    h.addTab(1, 'https://jira.test/board', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    open(h, 2, 'https://jira.test/issue/1', 1);
    e.invalidate();
    s = (await e.execute({ type: 'reconcile' })) as State;
    const folder = s.nodes.find((n) => n.pinSource)!;
    const child = getNode(s, s.bindings.find((b) => b.tabId === 2)!.nodeId);
    // Save & close keeps the address, so the folder stays as history.
    await e.execute({ type: 'saveClose', id: child.id });
    h.tabs.splice(1, 1);
    e.forgetTab(2);
    e.invalidate();
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.some((n) => n.id === folder.id)).toBe(true);
    await e.execute({ type: 'forgetPlace', id: child.id });
    e.invalidate();
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.some((n) => n.id === folder.id)).toBe(false);
  });

  it('goes away when its last tab is pinned too, and the new pin moves up', async () => {
    const h = harness(seed());
    h.addTab(1, 'https://jira.test/board', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    open(h, 2, 'https://jira.test/issue/1', 1);
    e.invalidate();
    s = (await e.execute({ type: 'reconcile' })) as State;
    const folder = s.nodes.find((n) => n.pinSource)!;
    const child = getNode(s, s.bindings.find((b) => b.tabId === 2)!.nodeId);
    s = (await e.execute({ type: 'pin', id: child.id, pinned: true })) as State;
    e.invalidate();
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.some((n) => n.id === folder.id)).toBe(false);
    expect(getNode(s, child.id).parentId).toBe(INBOX);
  });

  it('with webNavigation, only a tab the pin really opened joins its folder', async () => {
    const h = harness(seed());
    h.addTab(1, 'https://jira.test/board', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    e.watchLinkTargets(true);
    let s = (await e.execute({ type: 'read' })) as State;
    // Another app opened a page while the pin was active: Chrome still names the pin.
    open(h, 2, 'https://chat.test/message', 1);
    // A link clicked in the pin.
    open(h, 3, 'https://jira.test/issue/1', 1);
    e.observeLinkTarget(3, 1);
    e.invalidate();
    s = (await e.execute({ type: 'reconcile' })) as State;
    const folder = s.nodes.find((n) => n.pinSource)!;
    const of = (tabId: number) => getNode(s, s.bindings.find((b) => b.tabId === tabId)!.nodeId);
    expect(of(2).parentId).toBe(INBOX);
    expect(of(2).openedFrom).toBeUndefined();
    expect(of(3).parentId).toBe(folder.id);
  });

  it('stays off when the preference is off', async () => {
    const h = harness(seed());
    h.addTab(1, 'https://jira.test/board', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    await e.execute({ type: 'preferences', groupFromPins: false });
    open(h, 2, 'https://jira.test/issue/1', 1);
    e.invalidate();
    const s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.some((n) => n.pinSource)).toBe(false);
    expect(getNode(s, s.bindings.find((b) => b.tabId === 2)!.nodeId).parentId).toBe(INBOX);
  });
});
