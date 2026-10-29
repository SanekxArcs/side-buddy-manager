import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { INBOX, type State } from '../core/model';
import { harness } from './helpers';

describe('folder windows', () => {
  it('moves open tabs into a new window and opens saved links there', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test/');
    h.addTab(2, 'https://b.test/');
    h.addTab(3, 'https://pinned.test/', 1, -1, true);
    h.addTab(4, 'https://stays.test/');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const node = (tabId: number) => s.bindings.find((b) => b.tabId === tabId)!.nodeId;
    const [a, b, pinned] = [node(1), node(2), node(3)];
    s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'Trip',
      parentId: INBOX,
    })) as State;
    const folder = s.nodes.find((n) => n.title === 'Trip')!.id;
    s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Saved',
      url: 'https://saved.test/',
      parentId: folder,
    })) as State;
    const saved = s.nodes.find((n) => n.title === 'Saved')!.id;
    for (const id of [a, b, pinned])
      s = (await e.execute({ type: 'move', id, parentId: folder })) as State;
    const history = s.history!.length;

    s = (await e.execute({ type: 'openWindow', id: folder })) as State;
    expect(h.mocks.windows.create).toHaveBeenCalledTimes(1);
    const windowOf = (id: string) => s.bindings.find((x) => x.nodeId === id)?.windowId;
    const opened = windowOf(saved)!;
    expect(opened).not.toBe(1);
    expect([windowOf(a), windowOf(b)]).toEqual([opened, opened]);
    // The pinned tab and tabs outside the folder stay where they were.
    expect(windowOf(pinned)).toBe(1);
    expect(windowOf(node(4))).toBe(1);
    expect(h.tabs.filter((t) => t.windowId === opened)).toHaveLength(3);
    expect(s.history).toHaveLength(history);
  });

  it('refuses a folder with nothing to open', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'Empty',
      parentId: INBOX,
    })) as State;
    await expect(
      e.execute({ type: 'openWindow', id: s.nodes.find((n) => n.title === 'Empty')!.id }),
    ).rejects.toThrow('This folder has no tabs to open in a window.');
    expect(h.mocks.windows.create).not.toHaveBeenCalled();
  });

  it('starts the window with a saved link when the folder has no open tabs', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    let s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Docs',
      url: 'https://docs.test/',
      parentId: INBOX,
    })) as State;
    const docs = s.nodes.find((n) => n.title === 'Docs')!.id;
    s = (await e.execute({ type: 'openWindow', id: INBOX })) as State;
    expect(h.mocks.windows.create).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'https://docs.test/', focused: true }),
    );
    const live = s.bindings.find((b) => b.nodeId === docs)!;
    expect(h.tabs.find((t) => t.id === live.tabId)!.windowId).toBe(live.windowId);
  });
});

describe('bring back separated tabs', () => {
  it('moves every tab from other windows into the main window, keeping pins', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test/');
    h.addTab(2, 'https://b.test/');
    h.addTab(3, 'https://c.test/', 2);
    h.addTab(4, 'https://d.test/', 5, -1, true);
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    const s = (await e.execute({ type: 'returnSeparated' })) as State;
    expect(new Set(s.bindings.map((b) => b.windowId))).toEqual(new Set([1]));
    expect(h.tabs.find((t) => t.id === 4)!.pinned).toBe(true);
    expect(h.mocks.windows.update).toHaveBeenLastCalledWith(1, { focused: true });
    await expect(e.execute({ type: 'returnSeparated' })).rejects.toThrow(
      'All open tabs are already in the main window.',
    );
  });
});
