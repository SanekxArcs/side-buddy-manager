import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { duplicatePreview } from '../core/duplicates';
import { INBOX, initialState, makeNode, type State, type TreeNode } from '../core/model';
import { copiedFolders, looseTabs, tabsOpenedBy } from '../core/tidy';
import { harness } from './helpers';

const saved = (title: string, parentId: string, more: Partial<TreeNode> = {}): TreeNode => ({
  ...makeNode('tab', title, parentId),
  id: title,
  url: `https://x.test/${title}`,
  home: { url: `https://x.test/${title}`, title, pinned: false, at: 1 },
  ...more,
});
const folder = (id: string, title: string, parentId: string, more: Partial<TreeNode> = {}) => ({
  ...makeNode('folder', title, parentId),
  id,
  ...more,
});
function state(...nodes: TreeNode[]): State {
  const s = initialState();
  s.nodes.push(...nodes);
  return s;
}

describe('opening many tabs', () => {
  it('counts only closed tabs outside the archive', async () => {
    const s = state(
      folder('f', 'Work', INBOX),
      saved('a', 'f'),
      folder('old', 'Old', 'f', { archived: true }),
      saved('b', 'old'),
      saved('c', 'old'),
    );
    expect(tabsOpenedBy(s, { type: 'openTree', id: 'f' })).toBe(1);
    expect(tabsOpenedBy(s, { type: 'openTree', id: 'old' })).toBe(2);
    expect(tabsOpenedBy(s, { type: 'bulk', action: 'open', ids: ['a', 'b', 'f'] })).toBe(3);
    expect(tabsOpenedBy(s, { type: 'bulk', action: 'close', ids: ['f'] })).toBe(0);
    const h = harness(s);
    await new Engine(h.api, h.repo).execute({ type: 'openTree', id: 'f' });
    expect(h.tabs.map((t) => t.url)).toEqual(['https://x.test/a']);
  });
});

describe('tabs without a folder', () => {
  it('leaves pins, marked entries and folders alone', () => {
    const s = state(
      saved('plain', INBOX),
      saved('pin', INBOX, { home: { url: 'https://p.test', title: 'p', pinned: true, at: 1 } }),
      saved('noted', INBOX, { notes: 'x' }),
      saved('under', 'plain'),
      saved('parentOfNoted', INBOX),
      saved('child', 'parentOfNoted', { favorite: true }),
      folder('f', 'Work', INBOX),
      saved('filed', 'f'),
    );
    const found = looseTabs(s);
    expect(found.remove.map((n) => n.id).sort()).toEqual(['plain', 'under']);
    expect(found.kept).toBe(2);
    expect(looseTabs(s, 'elsewhere').remove).toHaveLength(0);
  });

  it('clears them in one step that Undo reverts', async () => {
    const h = harness(state(saved('plain', INBOX), folder('f', 'Work', INBOX), saved('in', 'f')));
    h.addTab(1, 'https://open.test');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const ids = looseTabs(s).remove.map((n) => n.id);
    expect(ids).toHaveLength(2);
    s = (await e.execute({ type: 'bulk', action: 'removeTabs', ids })) as State;
    expect(looseTabs(s).remove.filter((n) => n.url !== 'chrome://newtab/')).toHaveLength(0);
    expect(h.tabs.some((t) => t.url === 'https://open.test')).toBe(false);
    expect(s.nodes.some((n) => n.id === 'in')).toBe(true);
    s = (await e.execute({ type: 'undo' })) as State;
    for (const id of ids) expect(s.nodes.some((n) => n.id === id)).toBe(true);
  });
});

describe('folders repeated after a restart', () => {
  const tree = () =>
    state(
      folder('parent', 'Parent', INBOX),
      folder('shop', 'Shop', 'parent', { nativeEnabled: true }),
      saved('one', 'shop'),
      saved('two', 'shop'),
      folder('other', 'Unrelated', INBOX, { importedGroup: true }),
      folder('agent', '🤖 Shop', INBOX, { importedGroup: true }),
    );

  it('go back into the originals without closing or doubling anything', async () => {
    const h = harness(tree());
    h.addTab(1, 'https://x.test/one', 1, 10);
    h.addTab(2, 'https://x.test/new', 1, 10);
    h.groups.push({
      id: 10,
      windowId: 1,
      title: 'Shop',
      color: 'blue',
      collapsed: false,
      shared: false,
    });
    const seed = h.persisted();
    seed.nodes.push(
      folder('copy', 'Shop', INBOX, { importedGroup: true, nativeEnabled: true }),
      { ...saved('copyOne', 'copy'), url: 'https://x.test/one', home: undefined },
      { ...saved('copyNew', 'copy'), url: 'https://x.test/new', home: undefined },
    );
    seed.session = 'now';
    h.session.sessionId = 'now';
    seed.bindings = [1, 2].map((tabId, index) => ({
      nodeId: ['copyOne', 'copyNew'][index]!,
      tabId,
      windowId: 1,
      groupId: 10,
      index,
      pinned: false,
    }));
    seed.mappings = [
      {
        folderId: 'copy',
        groupId: 10,
        windowId: 1,
        title: 'Shop',
        color: 'blue',
        collapsed: false,
      },
    ];
    await h.repo.save(seed);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    expect(copiedFolders(s).map((x) => [x.copy.id, x.original.id])).toEqual([['copy', 'shop']]);
    s = (await e.execute({ type: 'mergeCopies', ids: ['copy'] })) as State;
    expect(s.nodes.some((n) => n.id === 'copy')).toBe(false);
    const inside = s.nodes.filter((n) => n.parentId === 'shop').map((n) => n.id);
    expect(inside.sort()).toEqual(['copyNew', 'one', 'two']);
    expect(s.bindings.find((b) => b.tabId === 1)!.nodeId).toBe('one');
    expect(h.tabs).toHaveLength(2);
    expect(copiedFolders(s)).toEqual([]);
    await expect(e.execute({ type: 'mergeCopies', ids: ['copy'] })).rejects.toThrow('changed');
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.filter((n) => n.title === 'Shop')).toHaveLength(1);
  });

  it('are not guessed between two folders that fit equally', () => {
    const s = tree();
    s.nodes.push(
      folder('shop2', 'Shop', 'parent'),
      folder('copy', 'Shop', INBOX, { importedGroup: true }),
    );
    expect(copiedFolders(s)).toEqual([]);
  });

  it('lose to the original when duplicates are cleaned', () => {
    const s = tree();
    s.nodes.push(folder('copy', 'Shop', INBOX, { importedGroup: true }), {
      ...saved('0', 'copy'),
      url: 'https://x.test/one',
      home: undefined,
    });
    s.bindings.push({ nodeId: '0', tabId: 1, windowId: 1, groupId: -1, index: 0, pinned: false });
    const [group] = duplicatePreview(s).groups;
    expect(group!.keeperId).toBe('one');
    expect(group!.suggested).toEqual(['0']);
  });
});
