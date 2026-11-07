import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { INBOX, type State } from '../core/model';
import { duplicateExtras, duplicatePreview } from '../core/duplicates';
import { treeIndex } from '../core/tree-index';
import { harness } from './helpers';

async function setup(urls: string[]) {
  const h = harness();
  urls.forEach((url, i) => h.addTab(i + 1, url));
  const e = new Engine(h.api, h.repo);
  const s = (await e.execute({ type: 'read' })) as State;
  const node = (tabId: number) => s.bindings.find((b) => b.tabId === tabId)!.nodeId;
  return { h, e, s, node };
}

describe('closing the last tabs of a window', () => {
  it.each(['chrome://newtab/', 'about:blank', 'chrome://version/'])(
    'save & close just closes %s without leaving a saved link',
    async (url) => {
      const { h, e, node } = await setup([url, 'https://keep.test/']);
      const nodeId = node(1);
      const state = (await e.execute({ type: 'saveClose', id: nodeId })) as State;
      expect(h.tabs.map((tab) => tab.url)).toEqual(['https://keep.test/']);
      expect(state.nodes.some((item) => item.id === nodeId)).toBe(false);
      expect(state.bindings.some((binding) => binding.nodeId === nodeId)).toBe(false);
      // Undo can still bring the entry back from the trash.
      expect(state.trash?.[0]?.node.id).toBe(nodeId);
    },
  );

  it('save & close of a folder saves real pages and drops new tabs', async () => {
    const { h, e, node } = await setup([
      'chrome://newtab/',
      'https://keep.test/',
      'https://other.test/',
    ]);
    const blank = node(1),
      page = node(2);
    const state = (await e.execute({ type: 'saveCloseTree', id: INBOX })) as State;
    expect(state.nodes.some((n) => n.id === blank)).toBe(false);
    expect(state.nodes.find((n) => n.id === page)?.home?.url).toBe('https://keep.test/');
    expect(h.tabs.some((tab) => tab.url === 'chrome://newtab/' && tab.id === 1)).toBe(false);
  });

  it('opens a new active tab first, so save & close all never closes Chrome', async () => {
    const { h, e } = await setup(['https://a.test/', 'https://b.test/']);
    const s = (await e.execute({ type: 'saveCloseTree', id: INBOX })) as State;
    expect(h.tabs.map((t) => [t.url, t.active])).toEqual([['chrome://newtab/', true]]);
    expect(h.mocks.tabs.create).toHaveBeenCalledWith({ windowId: 1, active: true });
    expect(s.nodes.filter((n) => n.home)).toHaveLength(2);
  });

  it('leaves a window alone when other tabs stay in it', async () => {
    const { h, e, node } = await setup(['https://a.test/', 'https://b.test/']);
    await e.execute({ type: 'saveClose', id: node(1) });
    expect(h.mocks.tabs.create).not.toHaveBeenCalled();
    expect(h.tabs.map((t) => t.url)).toEqual(['https://b.test/']);
  });
});

describe('keep open', () => {
  it('is skipped by save & close all and duplicate cleanup, and blocks its own close', async () => {
    const { h, e, node } = await setup([
      'https://keep.test/',
      'https://other.test/',
      'https://keep.test/',
    ]);
    let s = (await e.execute({ type: 'edit', id: node(1), keepOpen: true })) as State;
    s = (await e.execute({ type: 'edit', id: node(3), keepOpen: true })) as State;
    // Both copies are kept open, so neither is offered for cleanup or AI grouping removal.
    const [group] = duplicatePreview(s, 'open').groups;
    expect(group!.members.map((m) => m.protected)).toEqual(['keepOpen', 'keepOpen']);
    expect(group!.suggested).toEqual([]);
    expect(duplicateExtras(s, [node(1), node(3)])).toEqual([]);
    s = (await e.execute({ type: 'saveCloseTree', id: INBOX })) as State;
    expect(h.tabs.map((t) => t.url)).toEqual(['https://keep.test/', 'https://keep.test/']);
    expect(h.mocks.tabs.create).not.toHaveBeenCalled();
    await expect(e.execute({ type: 'close', id: node(1) })).rejects.toThrow(
      'This tab is kept open. Turn off Keep open in its menu first.',
    );
    await e.execute({ type: 'edit', id: node(1), keepOpen: false });
    await e.execute({ type: 'close', id: node(1) });
    expect(h.tabs.map((t) => t.url)).toEqual(['https://keep.test/']);
    await expect(e.execute({ type: 'edit', id: INBOX, keepOpen: true })).rejects.toThrow(
      'Choose a tab.',
    );
  });
});

describe('never sleep', () => {
  it('is skipped by sleep all and stops Chrome from discarding it', async () => {
    const { h, e, node } = await setup(['https://a.test/', 'https://b.test/']);
    let s = (await e.execute({ type: 'edit', id: node(1), keepAwake: true })) as State;
    expect(h.mocks.tabs.update).toHaveBeenCalledWith(1, { autoDiscardable: false });
    expect(treeIndex(s).awake.get(INBOX)).toBe(1);
    s = (await e.execute({ type: 'sleep', id: INBOX })) as State;
    expect(h.mocks.tabs.discard.mock.calls.map(([id]) => id)).toEqual([2]);
    await expect(e.execute({ type: 'sleep', id: node(1) })).rejects.toThrow(
      'This tab is set to stay awake.',
    );
    await e.execute({ type: 'edit', id: node(1), keepAwake: false });
    expect(h.mocks.tabs.update).toHaveBeenCalledWith(1, { autoDiscardable: true });
    expect(s.nodes.find((n) => n.id === node(2))?.keepAwake).toBeUndefined();
  });
});

describe('remove selected tabs', () => {
  it('closes open ones, removes saved links, keeps kept-open tabs and the window', async () => {
    const { h, e, node } = await setup(['https://pin.test/', 'https://keep.test/']);
    h.tabs[0]!.pinned = true;
    let s = (await e.execute({ type: 'reconcile' })) as State;
    s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Saved',
      url: 'https://saved.test/',
      parentId: INBOX,
    })) as State;
    const saved = s.nodes.find((n) => n.title === 'Saved')!.id;
    const pinned = node(1);
    const kept = node(2);
    await e.execute({ type: 'edit', id: kept, keepOpen: true });
    s = (await e.execute({
      type: 'bulk',
      ids: [pinned, saved, kept],
      action: 'removeTabs',
    })) as State;
    expect(s.nodes.some((n) => n.id === pinned || n.id === saved)).toBe(false);
    expect(s.trash!.map((x) => x.node.id).sort()).toEqual([pinned, saved].sort());
    expect(h.tabs.map((t) => t.url)).toEqual(['https://keep.test/']);
    await expect(
      e.execute({ type: 'bulk', ids: [INBOX, kept], action: 'removeTabs' }),
    ).rejects.toThrow('Select only tabs.');
  });
});
