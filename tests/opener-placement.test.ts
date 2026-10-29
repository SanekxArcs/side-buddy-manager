import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { children, getNode, INBOX, initialState, makeNode, type State } from '../core/model';
import { harness } from './helpers';

const order = (s: State, parentId: string) => children(s, parentId).map((n) => n.title);

describe('stable ordering under Chrome tab strip changes', () => {
  const seed = () => {
    const s = initialState();
    s.nodes.push(
      makeNode('folder', 'Clients', INBOX, 0),
      makeNode('folder', 'Docs', INBOX, 1),
      makeNode('folder', 'Hidden', INBOX, 2),
    );
    return s;
  };

  it('keeps loose tabs after folders when an earlier tab closes', async () => {
    const h = harness(seed());
    h.addTab(1, 'https://a.test');
    h.addTab(2, 'https://b.test');
    h.addTab(3, 'https://c.test');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    expect(order(s, INBOX)).toEqual([
      'Clients',
      'Docs',
      'Hidden',
      'https://a.test',
      'https://b.test',
      'https://c.test',
    ]);
    // Closing the first tab shifts every later Chrome index down by one.
    h.tabs.splice(0, 1);
    h.tabs.forEach((t, i) => (t.index = i));
    e.forgetTab(1);
    s = (await e.execute({ type: 'reconcile' })) as State;
    // The closed tab stays as a pending entry; nothing jumps between the folders.
    expect(order(s, INBOX)).toEqual([
      'Clients',
      'Docs',
      'Hidden',
      'https://a.test',
      'https://b.test',
      'https://c.test',
    ]);
  });

  it('follows a drag in the tab strip without touching folders', async () => {
    const h = harness(seed());
    h.addTab(1, 'https://a.test');
    h.addTab(2, 'https://b.test');
    h.addTab(3, 'https://c.test');
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    h.tabs[0]!.index = 2;
    h.tabs[1]!.index = 0;
    h.tabs[2]!.index = 1;
    e.invalidate();
    const s = (await e.execute({ type: 'reconcile' })) as State;
    expect(order(s, INBOX)).toEqual([
      'Clients',
      'Docs',
      'Hidden',
      'https://b.test',
      'https://c.test',
      'https://a.test',
    ]);
  });

  it('reorders only siblings in the window that changed', async () => {
    const h = harness(seed());
    h.addTab(1, 'https://a.test', 1);
    h.addTab(2, 'https://b.test', 2);
    h.addTab(3, 'https://c.test', 1);
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    h.tabs[0]!.index = 1;
    h.tabs[2]!.index = 0;
    e.invalidate();
    const s = (await e.execute({ type: 'reconcile' })) as State;
    expect(order(s, INBOX)).toEqual([
      'Clients',
      'Docs',
      'Hidden',
      'https://c.test',
      'https://b.test',
      'https://a.test',
    ]);
  });
});

describe('new tabs inherit the folder of the tab they came from', () => {
  const seedWithFolder = () => {
    const s = initialState();
    const clients = makeNode('folder', 'Clients', INBOX, 0);
    const docs = makeNode('folder', 'Docs', INBOX, 1);
    s.nodes.push(clients, docs);
    return { s, clients, docs };
  };

  it('places a link opened from a folder tab right after its opener', async () => {
    const { s, clients, docs } = seedWithFolder();
    s.rules = [
      {
        id: crypto.randomUUID(),
        folderId: docs.id,
        kind: 'domain',
        pattern: 'child.test',
        enabled: true,
        priority: 0,
      },
    ];
    const h = harness(s);
    h.addTab(1, 'https://opener.test');
    h.addTab(2, 'https://other.test');
    const e = new Engine(h.api, h.repo);
    let state = (await e.execute({ type: 'read' })) as State;
    const opener = state.bindings.find((b) => b.tabId === 1)!.nodeId;
    const other = state.bindings.find((b) => b.tabId === 2)!.nodeId;
    state = (await e.execute({ type: 'move', id: other, parentId: clients.id })) as State;
    state = (await e.execute({
      type: 'move',
      id: opener,
      parentId: clients.id,
      beforeId: other,
    })) as State;
    expect(order(state, clients.id)).toEqual(['https://opener.test', 'https://other.test']);
    const child = h.addTab(3, 'https://child.test');
    child.openerTabId = 1;
    e.invalidate();
    state = (await e.execute({ type: 'reconcile' })) as State;
    const node = getNode(state, state.bindings.find((b) => b.tabId === 3)!.nodeId);
    expect(node.parentId).toBe(clients.id);
    expect(order(state, clients.id)).toEqual([
      'https://opener.test',
      'https://child.test',
      'https://other.test',
    ]);
    expect(order(state, INBOX)).toEqual(['Clients', 'Docs']);
    expect(order(state, docs.id)).toEqual([]);
  });

  it('remembers the opener reported by onCreated after Chrome stops reporting it', async () => {
    const { s, clients } = seedWithFolder();
    const h = harness(s);
    h.addTab(1, 'https://opener.test');
    const e = new Engine(h.api, h.repo);
    let state = (await e.execute({ type: 'read' })) as State;
    const opener = state.bindings[0]!.nodeId;
    await e.execute({ type: 'move', id: opener, parentId: clients.id });
    h.addTab(2, 'https://child.test');
    e.observeOpener(2, 1);
    state = (await e.execute({ type: 'reconcile' })) as State;
    expect(getNode(state, state.bindings.find((b) => b.tabId === 2)!.nodeId).parentId).toBe(
      clients.id,
    );
  });

  it('keeps a Chrome duplicate beside its original even without an opener', async () => {
    const { s, clients } = seedWithFolder();
    const h = harness(s);
    h.addTab(1, 'https://a.test');
    h.addTab(2, 'https://b.test');
    const e = new Engine(h.api, h.repo);
    let state = (await e.execute({ type: 'read' })) as State;
    const a = state.bindings.find((b) => b.tabId === 1)!.nodeId;
    await e.execute({ type: 'move', id: a, parentId: clients.id });
    // Chrome inserts the copy directly after the original and shifts later tabs.
    const copy = h.addTab(3, 'https://a.test');
    copy.index = 1;
    h.tabs.find((t) => t.id === 2)!.index = 2;
    e.invalidate();
    state = (await e.execute({ type: 'reconcile' })) as State;
    expect(getNode(state, state.bindings.find((b) => b.tabId === 3)!.nodeId).parentId).toBe(
      clients.id,
    );
    expect(order(state, INBOX)).toEqual(['Clients', 'Docs', 'https://b.test']);
  });

  it('leaves a plain new tab in the Inbox', async () => {
    const { s, clients } = seedWithFolder();
    const h = harness(s);
    h.addTab(1, 'https://a.test');
    const e = new Engine(h.api, h.repo);
    let state = (await e.execute({ type: 'read' })) as State;
    await e.execute({ type: 'move', id: state.bindings[0]!.nodeId, parentId: clients.id });
    h.addTab(2, 'chrome://newtab/');
    e.invalidate();
    state = (await e.execute({ type: 'reconcile' })) as State;
    expect(getNode(state, state.bindings.find((b) => b.tabId === 2)!.nodeId).parentId).toBe(INBOX);
  });
});
