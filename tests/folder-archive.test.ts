import { describe, it, expect } from 'vitest';
import { folderSections, isArchived } from '../core/folder-archive';
import { pinLayout } from '../core/pin-grid';
import { initialState, makeNode, INBOX, type State } from '../core/model';
import { searchItems, rankSearch } from '../core/search';
import { Engine } from '../core/engine';
import { parseBackup, exportBackup } from '../core/backup';
import { harness } from './helpers';
import { treeIndex } from '../core/tree-index';
describe('folder archive', () => {
  it('counts the tabs of a folder without the folders archived inside it', () => {
    const s = initialState(),
      parent = makeNode('folder', 'Client', INBOX),
      old = makeNode('folder', 'Old sprint', parent.id);
    old.archived = true;
    s.nodes.push(
      parent,
      old,
      makeNode('tab', 'Now', parent.id),
      makeNode('tab', 'Then', old.id),
      makeNode('tab', 'Before', old.id),
    );
    const index = treeIndex(s);
    expect(index.tabs.get(parent.id)).toBe(3);
    expect(index.kept.get(parent.id)).toBe(1);
    // Opened on its own, the archived folder still says what it holds.
    expect(index.kept.get(old.id)).toBe(2);
  });
  it('separates archived subtrees even below collapsed parents, includes saved pins and avoids duplicate nested archives', () => {
    const s = initialState(),
      parent = makeNode('folder', 'Client', INBOX),
      archived = makeNode('folder', 'Old sprint', parent.id),
      nested = makeNode('folder', 'Nested archive', archived.id),
      tab = makeNode('tab', 'Saved report', nested.id);
    parent.expanded = false;
    archived.archived = true;
    nested.archived = true;
    tab.home = { url: 'https://archive.test/report', title: tab.title, pinned: true, at: 1 };
    s.nodes.push(parent, archived, nested, tab);
    const sections = folderSections(s, INBOX);
    expect(sections.normal.map((r) => r.n.id)).toEqual([parent.id]);
    expect(sections.roots.map((n) => n.id)).toEqual([archived.id]);
    expect(sections.archived.map((r) => r.n.id)).toEqual([
      parent.id,
      archived.id,
      nested.id,
      tab.id,
    ]);
    expect(
      folderSections(s, INBOX, { [`path:${parent.id}`]: false }).archived.map((r) => r.n.id),
    ).toEqual([parent.id]);
    expect(sections.archived[0]?.context).toBe(true);
    parent.expanded = true;
    const active = makeNode('folder', 'Active project', parent.id);
    s.nodes.push(active);
    expect(folderSections(s, INBOX).archived.map((r) => r.n.id)).toEqual([
      parent.id,
      archived.id,
      nested.id,
      tab.id,
    ]);
    expect(folderSections(s, INBOX, { [parent.id]: true }).normal.map((r) => r.n.id)).toEqual([
      parent.id,
      active.id,
      archived.id,
      nested.id,
      tab.id,
    ]);
    expect(pinLayout(s, INBOX).tiles.size).toBe(0);
    expect(isArchived(s, tab.id)).toBe(true);
    expect(rankSearch('Saved report', searchItems(s))[0]?.archived).toBe(true);
    archived.archived = false;
    expect(folderSections(s, INBOX).roots.map((n) => n.id)).toEqual([nested.id]);
  });
  it('persists archive state, protects live tabs and saved homes, supports undo and JSON backup', async () => {
    const h = harness();
    h.addTab(1, 'https://archive.test/live');
    let e = new Engine(h.api, h.repo),
      s = (await e.execute({ type: 'create', kind: 'folder', title: 'Finished client' })) as State;
    const folder = s.nodes.find((n) => n.title === 'Finished client')!,
      id = s.bindings.find((b) => b.tabId === 1)!.nodeId;
    await e.execute({ type: 'move', id, parentId: folder.id });
    await e.execute({ type: 'savePlace', id });
    s = (await e.execute({ type: 'edit', id: folder.id, archived: true })) as State;
    expect(h.tabs).toHaveLength(1);
    expect(s.nodes.find((n) => n.id === id)?.home?.url).toBe('https://archive.test/live');
    e = new Engine(h.api, h.repo);
    s = (await e.execute({ type: 'read' })) as State;
    expect(folderSections(s, INBOX).roots[0]?.id).toBe(folder.id);
    expect(parseBackup(exportBackup(s)).find((n) => n.id === folder.id)?.archived).toBe(true);
    s = (await e.execute({ type: 'edit', id: folder.id, archived: false })) as State;
    expect(folderSections(s, INBOX).roots).toHaveLength(0);
    s = (await e.execute({ type: 'undo' })) as State;
    expect(folderSections(s, INBOX).roots[0]?.id).toBe(folder.id);
  });
});
