import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { type State } from '../core/model';
import { harness } from './helpers';

// Chrome restores a window's tabs a few at a time: some tabs show up before they have an
// address. The folder of their group must not split into a second copy at the top level.
describe('a grouped folder after a browser restart', () => {
  it('stays in place with all its tabs when some tabs come back without an address yet', async () => {
    const h = harness();
    const urls = [
      'https://a.test/1',
      'https://a.test/2',
      'https://docs.test/x',
      'https://b.test/y',
    ];
    urls.forEach((url, i) => h.addTab(i + 1, url, 1, 10));
    h.groups.push({
      id: 10,
      windowId: 1,
      title: 'Multi',
      color: 'purple',
      collapsed: false,
      shared: false,
    });
    let e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const folderId = s.mappings[0]!.folderId;
    s = (await e.execute({ type: 'create', kind: 'folder', title: 'Parent' })) as State;
    const parentId = s.nodes.find((n) => n.title === 'Parent')!.id;
    s = (await e.execute({ type: 'move', id: folderId, parentId })) as State;
    const before = new Map(
      s.bindings.map((b) => [s.nodes.find((n) => n.id === b.nodeId)!.url, b.nodeId]),
    );

    // Browser restart: every tab and group gets a new id; two tabs have no address yet.
    delete h.session.sessionId;
    h.tabs.forEach((t, i) => {
      t.id = 101 + i;
      t.groupId = 20;
    });
    h.groups[0]!.id = 20;
    h.tabs[2]!.url = '';
    h.tabs[3]!.url = '';
    e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    h.tabs[2]!.url = urls[2]!;
    h.tabs[3]!.url = urls[3]!;
    s = (await e.execute({ type: 'reconcile' })) as State;

    expect(s.nodes.filter((n) => n.type === 'folder' && n.title === 'Multi')).toHaveLength(1);
    expect(s.mappings[0]!.folderId).toBe(folderId);
    expect(s.nodes.find((n) => n.id === folderId)!.parentId).toBe(parentId);
    expect(s.nodes.filter((n) => n.type === 'tab')).toHaveLength(4);
    for (const url of urls) {
      const b = s.bindings.find((b) => s.nodes.find((n) => n.id === b.nodeId)!.url === url)!;
      expect(b.nodeId).toBe(before.get(url));
      expect(s.nodes.find((n) => n.id === b.nodeId)!.parentId).toBe(folderId);
    }
  });
});
