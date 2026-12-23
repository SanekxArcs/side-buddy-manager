import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { INBOX, type State } from '../core/model';
import { harness } from './helpers';

// Chrome reports every tab as closed on its way out, and brings the window back a moment
// after the extension starts. The folders must get their own tabs and groups back.
const URLS = { a: ['https://shop.test/1', 'https://shop.test/2'], b: ['https://other.test/x'] };

async function library(policy: 'save' | 'remove') {
  const h = harness();
  URLS.a.forEach((url, i) => h.addTab(i + 1, url, 1, 10));
  URLS.b.forEach((url, i) => h.addTab(i + 11, url, 1, 11));
  for (const [id, title] of [
    [10, 'Shop'],
    [11, 'Other'],
  ] as const)
    h.groups.push({
      id,
      windowId: 1,
      title,
      color: 'blue',
      collapsed: false,
      shared: false,
    });
  const e = new Engine(h.api, h.repo);
  let s = (await e.execute({ type: 'read' })) as State;
  s = (await e.execute({ type: 'create', kind: 'folder', title: 'Parent' })) as State;
  const parentId = s.nodes.find((n) => n.title === 'Parent')!.id;
  for (const title of ['Shop', 'Other'])
    s = (await e.execute({
      type: 'move',
      id: s.nodes.find((n) => n.title === title)!.id,
      parentId,
    })) as State;
  s = (await e.execute({ type: 'edit', id: INBOX, closePolicy: policy })) as State;
  return { h, e, s, parentId };
}
type Library = Awaited<ReturnType<typeof library>>;

async function closeAll({ h, e }: Library) {
  // The window's tabs go one after another, with the extension still watching.
  while (h.tabs.length) {
    for (const t of h.tabs.splice(0, 2)) e.forgetTab(t.id!, true);
    await e.execute({ type: 'reconcile' });
  }
  h.groups.length = 0;
}
function bringBack({ h }: Library, lastAccessed?: number) {
  const groups = [
    [20, 'Shop', URLS.a],
    [21, 'Other', URLS.b],
  ] as const;
  let id = 200;
  for (const [groupId, title, urls] of groups) {
    for (const url of urls) {
      const t = h.addTab(id++, url, 1, groupId);
      if (lastAccessed) (t as { lastAccessed?: number }).lastAccessed = lastAccessed;
    }
    h.groups.push({
      id: groupId,
      windowId: 1,
      title,
      color: 'blue',
      collapsed: false,
      shared: false,
    });
  }
}
function expectSameTree(after: State, { s: before, parentId }: Library) {
  const folders = after.nodes.filter((n) => n.type === 'folder');
  expect(folders.map((n) => n.title).sort()).toEqual(['Other', 'Parent', 'Shop']);
  for (const url of [...URLS.a, ...URLS.b]) {
    const was = before.nodes.find((n) => n.url === url)!;
    const now = after.nodes.filter((n) => n.url === url);
    expect(now.map((n) => [n.id, n.parentId])).toEqual([[was.id, was.parentId]]);
    expect(after.bindings.some((b) => b.nodeId === was.id)).toBe(true);
  }
  for (const m of after.mappings)
    expect(after.nodes.find((n) => n.id === m.folderId)!.parentId).toBe(parentId);
  expect(after.trash ?? []).toHaveLength(0);
}

describe.each(['save', 'remove'] as const)('Chrome quits and restores (%s on close)', (policy) => {
  it('gives folders their tabs back when the window comes after the first look', async () => {
    const lib = await library(policy);
    await closeAll(lib);
    delete lib.h.session.sessionId;
    lib.h.addTab(100, 'chrome://newtab/', 1);
    const e = new Engine(lib.h.api, lib.h.repo);
    await e.execute({ type: 'read' });
    bringBack(lib);
    e.invalidate();
    expectSameTree((await e.execute({ type: 'reconcile' })) as State, lib);
  });

  it('does the same when Chrome kept running without a window', async () => {
    const lib = await library(policy);
    await closeAll(lib);
    bringBack(lib);
    lib.e.invalidate();
    expectSameTree((await lib.e.execute({ type: 'reconcile' })) as State, lib);
  });

  it('keeps entries whose tabs arrive after the first few', async () => {
    const lib = await library(policy);
    // Chrome was killed: nothing was reported as closed.
    lib.h.tabs.length = 0;
    lib.h.groups.length = 0;
    delete lib.h.session.sessionId;
    lib.h.addTab(100, 'chrome://newtab/', 1);
    const e = new Engine(lib.h.api, lib.h.repo);
    await e.execute({ type: 'read' });
    bringBack(lib);
    e.invalidate();
    expectSameTree((await e.execute({ type: 'reconcile' })) as State, lib);
  });
});

describe('tabs restored late', () => {
  it('go back to their entries by their age, long after the start', async () => {
    const lib = await library('save');
    await closeAll(lib);
    delete lib.h.session.sessionId;
    lib.h.addTab(100, 'chrome://newtab/', 1);
    const e = new Engine(lib.h.api, lib.h.repo);
    await e.execute({ type: 'read' });
    const now = Date.now();
    const clock = Date.now;
    try {
      // "Restore pages" clicked ten minutes later.
      Date.now = () => now + 600_000;
      bringBack(lib, now - 60_000);
      e.invalidate();
      expectSameTree((await e.execute({ type: 'reconcile' })) as State, lib);
    } finally {
      Date.now = clock;
    }
  });

  it('merge a folder made for a group whose tabs had no address yet', async () => {
    const lib = await library('save');
    lib.h.tabs.forEach((t, i) => Object.assign(t, { id: 300 + i, url: '' }));
    delete lib.h.session.sessionId;
    const e = new Engine(lib.h.api, lib.h.repo);
    await e.execute({ type: 'read' });
    [...URLS.a, ...URLS.b].forEach((url, i) => (lib.h.tabs[i]!.url = url));
    e.invalidate();
    expectSameTree((await e.execute({ type: 'reconcile' })) as State, lib);
  });
});

describe('a tab the user opens right after a start', () => {
  it('does not take the entry of another page on the site', async () => {
    const h = harness();
    h.addTab(1, 'https://shop.test/1', 1);
    let e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    const id = before.bindings[0]!.nodeId;
    h.tabs.length = 0;
    delete h.session.sessionId;
    h.addTab(100, 'chrome://newtab/', 1);
    e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    h.addTab(101, 'https://shop.test/new', 1);
    e.observeNewTab(101);
    const s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.find((n) => n.id === id)?.url ?? s.trash?.[0]?.node.url).toBe(
      'https://shop.test/1',
    );
    expect(s.bindings.find((b) => b.tabId === 101)!.nodeId).not.toBe(id);
  });
});
