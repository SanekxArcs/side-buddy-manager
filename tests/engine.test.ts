import { describe, it, expect } from 'vitest';
import { Engine, type Command } from '../core/engine';
import { getNode, INBOX, initialState, makeNode, type State } from '../core/model';
import { harness } from './helpers';

describe('serialized browser reconciliation', () => {
  it.each([false, true])(
    'deletes selected nested folders while preserving content (parent first: %s)',
    async (parentFirst) => {
      const seed = initialState();
      const parent = makeNode('folder', 'Parent', INBOX);
      const child = makeNode('folder', 'Child', parent.id);
      const saved = {
        ...makeNode('tab', 'Saved', child.id),
        url: 'https://saved.test',
        home: { url: 'https://saved.test', title: 'Saved', pinned: false, at: Date.now() },
      };
      seed.nodes.push(parent, child, saved);
      seed.rules = [
        {
          id: crypto.randomUUID(),
          folderId: child.id,
          kind: 'domain',
          pattern: 'saved.test',
          enabled: true,
          priority: 0,
        },
      ];
      const h = harness(seed),
        e = new Engine(h.api, h.repo);
      const s = (await e.execute({
        type: 'bulk',
        ids: parentFirst ? [parent.id, child.id] : [child.id, parent.id],
        action: 'deleteFolders',
      })) as State;
      expect(s.nodes.map((n) => n.id)).toEqual([INBOX, saved.id]);
      expect(getNode(s, saved.id)).toMatchObject({ parentId: INBOX, home: saved.home });
      expect(s.rules).toEqual([]);
      expect(h.api.tabs.remove).not.toHaveBeenCalled();
      const restored = (await e.execute({ type: 'undo' })) as State;
      expect(getNode(restored, child.id).parentId).toBe(parent.id);
      expect(restored.rules).toEqual(seed.rules);
    },
  );

  it('saves addresses only for tabs that have none', async () => {
    const seed = initialState();
    const saved = {
      ...makeNode('tab', 'Saved', INBOX),
      url: 'https://saved.test/deep',
      home: { url: 'https://saved.test/', title: 'Saved', pinned: false, at: 1 },
    };
    const loose = { ...makeNode('tab', 'Loose', INBOX), url: 'https://loose.test/' };
    seed.nodes.push(saved, loose);
    const h = harness(seed);
    const s = (await new Engine(h.api, h.repo).execute({
      type: 'bulk',
      ids: [saved.id, loose.id],
      action: 'save',
    })) as State;
    expect(getNode(s, saved.id).home).toEqual(saved.home);
    expect(getNode(s, loose.id).home?.url).toBe('https://loose.test/');
  });

  it('deletes selected native folders without closing their live tabs', async () => {
    const h = harness();
    h.addTab(1, 'https://live.test', 1, 10);
    h.groups.push({
      id: 10,
      windowId: 1,
      title: 'Claude',
      color: 'red',
      collapsed: false,
      shared: false,
    });
    const e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    const folder = before.mappings[0]!.folderId;
    const after = (await e.execute({
      type: 'bulk',
      ids: [folder],
      action: 'deleteFolders',
    })) as State;
    expect(after.nodes.some((n) => n.id === folder)).toBe(false);
    expect(after.bindings).toHaveLength(1);
    expect(getNode(after, after.bindings[0]!.nodeId).parentId).toBe(INBOX);
    expect(h.tabs).toHaveLength(1);
    expect(h.api.tabs.remove).not.toHaveBeenCalled();
  });

  it('deletes selected empty folders in one undoable batch', async () => {
    const seed = initialState();
    const a = makeNode('folder', 'Claude 1', INBOX);
    const b = makeNode('folder', 'Claude 2', INBOX);
    const keep = makeNode('folder', 'Keep', INBOX);
    seed.nodes.push(a, b, keep);
    const h = harness(seed),
      e = new Engine(h.api, h.repo);
    let s = (await e.execute({
      type: 'bulk',
      ids: [a.id, b.id],
      action: 'deleteEmptyFolders',
    })) as State;
    expect(s.nodes.map((n) => n.id)).toEqual([INBOX, keep.id]);
    expect(h.api.tabs.remove).not.toHaveBeenCalled();
    s = (await e.execute({ type: 'undo' })) as State;
    expect(s.nodes.map((n) => n.id)).toEqual(seed.nodes.map((n) => n.id));
  });

  it('rejects the entire empty-folder deletion batch if any item has content or rules', async () => {
    const seed = initialState();
    const empty = makeNode('folder', 'Empty', INBOX);
    const full = makeNode('folder', 'Full', INBOX);
    const ruled = makeNode('folder', 'Rule', INBOX);
    const child = makeNode('folder', 'Child', full.id);
    seed.nodes.push(empty, full, ruled, child);
    seed.rules = [
      {
        id: crypto.randomUUID(),
        folderId: ruled.id,
        kind: 'domain',
        pattern: 'example.com',
        enabled: true,
        priority: 0,
      },
    ];
    const h = harness(seed),
      e = new Engine(h.api, h.repo);
    for (const id of [full.id, ruled.id, INBOX]) {
      await expect(
        e.execute({ type: 'bulk', ids: [empty.id, id], action: 'deleteEmptyFolders' }),
      ).rejects.toThrow('Select only empty folders');
      expect(h.persisted().nodes.map((n) => n.id)).toEqual(seed.nodes.map((n) => n.id));
    }
    expect(h.api.tabs.remove).not.toHaveBeenCalled();
  });

  it('removes an empty imported Chrome group after its last tab closes', async () => {
    const h = harness();
    h.addTab(1, 'https://agent.test', 1, 10);
    h.groups.push({
      id: 10,
      windowId: 1,
      title: 'Claude',
      color: 'red',
      collapsed: false,
      shared: false,
    });
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'edit', id: INBOX, closePolicy: 'remove' });
    const before = (await e.execute({ type: 'reconcile' })) as State;
    const folder = before.mappings[0]!.folderId;
    expect(getNode(before, folder).importedGroup).toBe(true);
    await h.api.tabs.remove(1);
    const after = (await e.execute({ type: 'reconcile' })) as State;
    expect(after.nodes.some((n) => n.id === folder)).toBe(false);
    expect(after.mappings).toHaveLength(0);
    expect(
      ((await new Engine(h.api, h.repo).execute({ type: 'read' })) as State).nodes.some(
        (n) => n.id === folder,
      ),
    ).toBe(false);
  });

  it.each(['ask', 'save'] as const)('keeps imported folders with %s links', async (closePolicy) => {
    const h = harness();
    h.addTab(1, 'https://agent.test', 1, 10);
    h.groups.push({
      id: 10,
      windowId: 1,
      title: 'Claude',
      color: 'red',
      collapsed: false,
      shared: false,
    });
    const e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'edit', id: INBOX, closePolicy })) as State;
    const folder = before.mappings[0]!.folderId;
    await h.api.tabs.remove(1);
    const after = (await e.execute({ type: 'reconcile' })) as State;
    expect(after.nodes.some((n) => n.id === folder)).toBe(true);
    expect(after.nodes.some((n) => n.parentId === folder)).toBe(true);
  });

  it('preserves intentional empty folders and imports with metadata, children or rules', async () => {
    const seed = initialState();
    const manual = { ...makeNode('folder', 'My folder', INBOX), nativeEnabled: true };
    const notes = { ...makeNode('folder', 'Notes', INBOX), importedGroup: true, notes: 'Keep' };
    const ruled = { ...makeNode('folder', 'Routed', INBOX), importedGroup: true };
    const nested = { ...makeNode('folder', 'Nested', INBOX), importedGroup: true };
    const child = makeNode('folder', 'Child', nested.id);
    seed.nodes.push(manual, notes, ruled, nested, child);
    seed.rules = [
      {
        id: crypto.randomUUID(),
        folderId: ruled.id,
        kind: 'domain',
        pattern: 'example.com',
        enabled: true,
        priority: 0,
      },
    ];
    const h = harness(seed);
    const s = (await new Engine(h.api, h.repo).execute({ type: 'reconcile' })) as State;
    for (const n of [manual, notes, ruled, nested, child])
      expect(s.nodes.some((v) => v.id === n.id)).toBe(true);
  });

  it('creates a live native new tab in the requested workspace without saving a home or duplicate on reconcile', async () => {
    const h = harness(),
      e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'workspace', title: 'Client' })) as State;
    const ws = s.nodes.find((n) => n.title === 'Client')!;
    s = (await e.execute({ type: 'newTab', parentId: ws.id })) as State;
    const binding = s.bindings[0]!,
      n = getNode(s, binding.nodeId);
    expect(n.parentId).toBe(ws.id);
    expect(n.url).toBe('chrome://newtab/');
    expect(n.home).toBeUndefined();
    expect(binding.active).toBe(true);
    expect(s.focusRequest?.id).toBe(n.id);
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.filter((n) => n.type === 'tab')).toHaveLength(1);
  });
  it('validates new-tab destinations before opening anything', async () => {
    const h = harness(),
      e = new Engine(h.api, h.repo);
    h.addTab(1, 'https://test.example');
    const s = (await e.execute({ type: 'read' })) as State;
    await expect(e.execute({ type: 'newTab', parentId: s.bindings[0]!.nodeId })).rejects.toThrow(
      'Choose a folder',
    );
    expect(h.api.tabs.create).not.toHaveBeenCalled();
  });

  it('rejects unknown commands instead of silently treating them as successful no-ops', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    await expect(
      e.execute({ type: 'unknown-old-worker-command' } as unknown as Command),
    ).rejects.toThrow('Unsupported command');
  });
  it('uses verified Chrome state rather than a stale update response when pinning', async () => {
    const h = harness();
    const t = h.addTab(1, 'https://pin.test');
    const e = new Engine(h.api, h.repo);
    const s = (await e.execute({ type: 'read' })) as State;
    const id = s.bindings[0]!.nodeId;
    h.mocks.tabs.update.mockImplementationOnce(async () => {
      t.pinned = true;
      return { ...t, pinned: false };
    });
    const after = (await e.execute({ type: 'pin', id, pinned: true })) as State;
    expect(after.bindings[0]!.pinned).toBe(true);
    expect(h.mocks.tabs.get).toHaveBeenCalledWith(1);
  });
  it('reports a pin request that Chrome accepted without applying instead of showing success', async () => {
    const h = harness();
    const t = h.addTab(1, 'https://pin.test');
    const e = new Engine(h.api, h.repo);
    const s = (await e.execute({ type: 'read' })) as State;
    const id = s.bindings[0]!.nodeId;
    h.mocks.tabs.update.mockImplementationOnce(async () => structuredClone(t));
    await expect(e.execute({ type: 'pin', id, pinned: true })).rejects.toThrow(
      'Chrome did not pin',
    );
    expect(h.persisted().bindings[0]!.pinned).toBe(false);
  });
  it.each(['ask', 'save', 'remove'] as const)(
    'explicit close-and-remove overrides %s policy without pending entries',
    async (policy) => {
      const h = harness();
      h.addTab(1, 'https://close.test');
      const e = new Engine(h.api, h.repo);
      await e.execute({ type: 'edit', id: INBOX, closePolicy: policy });
      const before = (await e.execute({ type: 'read' })) as State;
      const id = before.bindings[0]!.nodeId;
      const after = (await e.execute({ type: 'closeRemove', id })) as State;
      expect(h.tabs.map((t) => t.url)).toEqual(['chrome://newtab/']); // keeps the window open
      expect(after.bindings).toHaveLength(0);
      expect(after.nodes.some((n) => n.id === id)).toBe(false);
      expect(after.nodes.some((n) => n.pending)).toBe(false);
      expect(
        ((await e.execute({ type: 'reconcile' })) as State).nodes.some((n) => n.id === id),
      ).toBe(false);
    },
  );
  it('keeps a tab entry if Chrome refuses the close-and-remove operation', async () => {
    const h = harness();
    h.addTab(1, 'https://close.test');
    const e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    const id = before.bindings[0]!.nodeId;
    h.mocks.tabs.remove.mockRejectedValueOnce(new Error('Cannot close'));
    await expect(e.execute({ type: 'closeRemove', id })).rejects.toThrow('Cannot close');
    expect(h.persisted().nodes.some((n) => n.id === id)).toBe(true);
    expect(h.persisted().bindings).toHaveLength(1);
  });
  it('pins and unpins live tabs without changing logical identity or folder ownership', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'Pins',
      parentId: INBOX,
    })) as State;
    const folder = s.nodes.find((n) => n.title === 'Pins')!;
    const id = s.bindings[0]!.nodeId;
    await e.execute({ type: 'move', id, parentId: folder.id });
    await e.execute({ type: 'native', id: folder.id, enabled: true });
    s = (await e.execute({ type: 'pin', id, pinned: true })) as State;
    expect(s.bindings[0]).toMatchObject({ nodeId: id, pinned: true, groupId: -1 });
    expect(getNode(s, id).parentId).toBe(folder.id);
    s = (await e.execute({ type: 'pin', id, pinned: false })) as State;
    expect(s.bindings[0]!.pinned).toBe(false);
    expect(s.bindings[0]!.groupId).not.toBe(-1);
    expect(getNode(s, id).parentId).toBe(folder.id);
    h.tabs[0]!.pinned = true;
    h.tabs[0]!.groupId = -1;
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.bindings[0]!.pinned).toBe(true);
    expect(getNode(s, id).parentId).toBe(folder.id);
    h.tabs[0]!.pinned = false;
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.bindings[0]!.pinned).toBe(false);
    expect(s.nodes.filter((n) => n.type === 'tab')).toHaveLength(1);
  });
  it('pins and unpins a saved link without opening it', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    const s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Saved',
      url: 'https://a.test',
    })) as State;
    const id = s.nodes.find((n) => n.type === 'tab')!.id;
    let after = (await e.execute({ type: 'pin', id, pinned: true })) as State;
    expect(getNode(after, id).home?.pinned).toBe(true);
    expect(h.tabs).toHaveLength(0);
    after = (await e.execute({ type: 'pin', id, pinned: false })) as State;
    expect(getNode(after, id).home?.pinned).toBe(false);
    expect(h.tabs).toHaveLength(0);
  });
  it('imports live tabs globally and imports external groups exactly once', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test', 1, 10);
    h.addTab(2, 'https://b.test', 2);
    h.groups.push({
      id: 10,
      windowId: 1,
      title: 'External',
      color: 'green',
      collapsed: false,
      shared: false,
    });
    const e = new Engine(h.api, h.repo);
    const a = (await e.execute({ type: 'read' })) as State;
    expect(a.bindings).toHaveLength(2);
    expect(a.mappings).toHaveLength(1);
    const b = (await e.execute({ type: 'reconcile' })) as State;
    expect(b.nodes).toHaveLength(a.nodes.length);
    expect(b.mappings).toHaveLength(1);
    expect(h.mocks.tabs.group).not.toHaveBeenCalled();
  });
  it('projects one manual folder into separate groups per window; nested folders stay separate', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test', 1);
    h.addTab(2, 'https://b.test', 2);
    h.addTab(3, 'https://pinned.test', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'Project',
      parentId: INBOX,
    })) as State;
    const f = s.nodes.find((n) => n.title === 'Project')!;
    for (const b of s.bindings) await e.execute({ type: 'move', id: b.nodeId, parentId: f.id });
    expect(h.mocks.tabs.group).not.toHaveBeenCalled();
    s = (await e.execute({ type: 'native', id: f.id, enabled: true })) as State;
    expect(s.mappings).toHaveLength(2);
    expect(h.mocks.tabs.group).toHaveBeenCalledTimes(2);
    expect(h.tabs.find((t) => t.id === 3)!.groupId).toBe(-1);
    await e.execute({ type: 'reconcile' });
    expect(h.mocks.tabs.group).toHaveBeenCalledTimes(2);
    s = (await e.execute({ type: 'native', id: f.id, enabled: false })) as State;
    expect(s.mappings).toHaveLength(0);
    expect(h.tabs.every((t) => t.groupId === -1)).toBe(true);
    expect(s.bindings.every((b) => getNode(s, b.nodeId).parentId === f.id)).toBe(true);
  });
  it('accepts native rename, color, collapse, ungroup, and moves between mapped groups', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test', 1, 10);
    h.addTab(2, 'https://b.test', 1, 20);
    h.groups.push(
      { id: 10, windowId: 1, title: 'A', color: 'blue', collapsed: false, shared: false },
      { id: 20, windowId: 1, title: 'B', color: 'green', collapsed: false, shared: false },
    );
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const folder = s.mappings.find((m) => m.groupId === 10)!.folderId;
    Object.assign(h.groups[0]!, { title: 'Renamed', color: 'red', collapsed: true });
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(getNode(s, folder)).toMatchObject({ title: 'Renamed', color: 'red', expanded: false });
    h.tabs[0]!.groupId = 20;
    s = (await e.execute({ type: 'reconcile' })) as State;
    const nodeId = s.bindings.find((b) => b.tabId === 1)!.nodeId;
    expect(getNode(s, nodeId).parentId).toBe(s.mappings.find((m) => m.groupId === 20)!.folderId);
    h.tabs[0]!.groupId = -1;
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(getNode(s, nodeId).parentId).toBe(INBOX);
  });
  it('keeps pending closures after worker restart and resolves them without reopening', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test');
    let e = new Engine(h.api, h.repo);
    await e.execute({ type: 'edit', id: INBOX, closePolicy: 'ask' });
    let s = (await e.execute({ type: 'read' })) as State;
    const id = s.bindings[0]!.nodeId;
    h.tabs.splice(0);
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(getNode(s, id).pending).toBe(true);
    e = new Engine(h.api, h.repo);
    s = (await e.execute({ type: 'read' })) as State;
    expect(getNode(s, id).pending).toBe(true);
    s = (await e.execute({ type: 'resolve', id, decision: 'save' })) as State;
    expect(getNode(s, id).pending).toBe(false);
    expect(h.mocks.tabs.create).not.toHaveBeenCalled();
  });
  it('recovers stable node and folder IDs when all browser IDs change after restart', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test', 1, 10);
    h.addTab(2, 'https://a.test', 1, 10);
    h.groups.push({
      id: 10,
      windowId: 1,
      title: 'F',
      color: 'blue',
      collapsed: false,
      shared: false,
    });
    let e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    delete h.session.sessionId;
    h.tabs[0]!.id = 101;
    h.tabs[1]!.id = 102;
    h.tabs.forEach((t) => (t.groupId = 20));
    h.groups[0]!.id = 20;
    e = new Engine(h.api, h.repo);
    const after = (await e.execute({ type: 'read' })) as State;
    expect(after.nodes.map((n) => n.id).sort()).toEqual(before.nodes.map((n) => n.id).sort());
    expect(after.bindings).toHaveLength(2);
    expect(after.mappings[0]!.folderId).toBe(before.mappings[0]!.folderId);
  });
  it('reattaches delayed session restoration rather than duplicating pending entries', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test');
    let e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    const id = before.bindings[0]!.nodeId;
    h.tabs.splice(0);
    delete h.session.sessionId;
    e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    h.addTab(42, 'https://a.test');
    const after = (await e.execute({ type: 'reconcile' })) as State;
    expect(after.bindings[0]!.nodeId).toBe(id);
    expect(after.nodes.filter((n) => n.type === 'tab')).toHaveLength(1);
    expect(getNode(after, id).pending).toBe(false);
  });
  it('retains bindings across a worker restart, but does not steal an existing saved link for a new tab', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test');
    let e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Saved duplicate',
      url: 'https://new.test',
      parentId: INBOX,
    });
    e = new Engine(h.api, h.repo);
    h.addTab(2, 'https://new.test');
    const after = (await e.execute({ type: 'read' })) as State;
    expect(after.bindings.find((b) => b.tabId === 1)!.nodeId).toBe(before.bindings[0]!.nodeId);
    expect(after.nodes.filter((n) => n.url === 'https://new.test')).toHaveLength(2);
  });
  it('focuses a live tab without duplicating it and serializes simultaneous reopen commands', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    const s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Saved',
      url: 'https://a.test',
      parentId: INBOX,
    })) as State;
    const id = s.nodes.find((n) => n.type === 'tab')!.id;
    await Promise.all([e.execute({ type: 'open', id }), e.execute({ type: 'open', id })]);
    expect(h.mocks.tabs.create).toHaveBeenCalledTimes(1);
    expect(h.mocks.windows.update).toHaveBeenCalledTimes(1);
  });
  it('moves a live tab across windows, preserving logical identity', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test', 1);
    const e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    h.tabs[0]!.windowId = 2;
    e.invalidate(); // native onAttached/onDetached event
    const after = (await e.execute({ type: 'read' })) as State;
    expect(after.bindings[0]!.nodeId).toBe(before.bindings[0]!.nodeId);
    expect(after.bindings[0]!.windowId).toBe(2);
  });
  it('keeps identity when Chrome replaces a prerendered tab', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test');
    const e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    h.tabs[0]!.id = 99;
    const after = (await e.execute({ type: 'replace', added: 99, removed: 1 })) as State;
    expect(after.bindings[0]!.nodeId).toBe(before.bindings[0]!.nodeId);
    expect(after.nodes).toHaveLength(before.nodes.length);
    expect(after.nodes.some((n) => n.pending)).toBe(false);
  });
  it('preserves descendants and open tabs when deleting a container', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'F',
      parentId: INBOX,
    })) as State;
    const f = s.nodes.find((n) => n.title === 'F')!;
    const id = s.bindings[0]!.nodeId;
    await e.execute({ type: 'move', id, parentId: f.id });
    await e.execute({ type: 'native', id: f.id, enabled: true });
    s = (await e.execute({ type: 'deleteContainer', id: f.id })) as State;
    expect(getNode(s, id).parentId).toBe(INBOX);
    expect(h.tabs).toHaveLength(1);
    expect(s.mappings).toHaveLength(0);
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
  });
  it('deletes a container with its contents: closes tabs, trashes links, drops rules; undo restores', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test');
    h.addTab(2, 'https://b.test');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'F',
      parentId: INBOX,
    })) as State;
    const f = s.nodes.find((n) => n.title === 'F')!;
    s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'Sub',
      parentId: f.id,
    })) as State;
    const sub = s.nodes.find((n) => n.title === 'Sub')!;
    s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Saved',
      url: 'https://saved.test',
      parentId: sub.id,
    })) as State;
    const live = s.bindings.find((b) => b.tabId === 1)!.nodeId;
    await e.execute({ type: 'move', id: live, parentId: f.id });
    await e.execute({
      type: 'ruleUpsert',
      rule: {
        id: 'r',
        folderId: sub.id,
        kind: 'domain',
        pattern: 'x.test',
        enabled: true,
        priority: 1,
      },
    });
    s = (await e.execute({ type: 'deleteContainer', id: f.id, withContents: true })) as State;
    expect(h.mocks.tabs.remove).toHaveBeenCalledWith(1);
    expect(s.nodes.map((n) => n.title)).not.toEqual(expect.arrayContaining(['F', 'Sub', 'Saved']));
    expect(s.nodes.some((n) => n.id === live)).toBe(false);
    expect(s.bindings.map((b) => b.tabId)).toEqual([2]);
    expect(s.rules).toEqual([]);
    expect(s.trash!.map((x) => x.node.title).sort()).toEqual(['Saved', 'https://a.test']);
    s = (await e.execute({ type: 'undo' })) as State;
    expect(s.nodes.map((n) => n.title)).toEqual(expect.arrayContaining(['F', 'Sub', 'Saved']));
  });
  it('reports API failures, saves a recovery snapshot, and keeps the command queue usable', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    const s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Link',
      url: 'https://a.test',
    })) as State;
    h.mocks.tabs.create.mockRejectedValueOnce(new Error('Chrome unavailable'));
    await expect(
      e.execute({ type: 'open', id: s.nodes.find((n) => n.type === 'tab')!.id }),
    ).rejects.toThrow('Chrome unavailable');
    expect(h.persisted().error).toBe('Chrome unavailable');
    await expect(e.execute({ type: 'read' })).resolves.toHaveProperty('version', 1);
  });
  it('a pinned tab that comes back in the same session rejoins its closed pin', async () => {
    const h = harness();
    h.addTab(1, 'https://pin.test/a', 1, -1, true);
    h.addTab(2, 'https://other.test/', 1);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const pin = s.bindings.find((b) => b.tabId === 1)!.nodeId;
    // The window closes while Chrome keeps running, then is reopened with new tab ids.
    h.tabs.splice(0);
    e.invalidate();
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(getNode(s, pin).home?.pinned).toBe(true);
    const count = s.nodes.length;
    h.addTab(11, 'https://pin.test/a', 1, -1, true);
    e.invalidate();
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes).toHaveLength(count);
    expect(s.bindings.find((b) => b.tabId === 11)!.nodeId).toBe(pin);
  });
  it('joins an open pinned tab with the closed pin it doubled', async () => {
    const h = harness();
    h.addTab(1, 'https://pin.test/a', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const live = s.bindings[0]!.nodeId;
    const seed = structuredClone(h.persisted());
    const old = {
      ...makeNode('tab', 'Pin', INBOX, 5),
      url: 'https://pin.test/a',
      home: { url: 'https://pin.test/a', title: 'Pin', pinned: true, at: 1 },
      pinOrder: 0,
      pinTile: { x: 2, y: 0, w: 1, h: 1 },
    };
    seed.nodes.push(old);
    const h2 = harness(seed);
    h2.addTab(1, 'https://pin.test/a', 1, -1, true);
    Object.assign(h2.session, h.session);
    const e2 = new Engine(h2.api, h2.repo);
    s = (await e2.execute({ type: 'read' })) as State;
    expect(s.nodes.some((n) => n.id === live)).toBe(false);
    expect(s.bindings).toHaveLength(1);
    expect(s.bindings[0]!.nodeId).toBe(old.id);
    expect(getNode(s, old.id).pinTile).toEqual({ x: 2, y: 0, w: 1, h: 1 });
  });
  it('keeps an open pinned tab with notes beside the closed pin at its address', async () => {
    const h = harness();
    h.addTab(1, 'https://pin.test/a', 1, -1, true);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const live = s.bindings[0]!.nodeId;
    const seed = structuredClone(h.persisted());
    getNode(seed, live).notes = 'Keep me';
    const old = {
      ...makeNode('tab', 'Pin', INBOX, 5),
      url: 'https://pin.test/a',
      home: { url: 'https://pin.test/a', title: 'Pin', pinned: true, at: 1 },
      pinOrder: 0,
    };
    seed.nodes.push(old);
    const h2 = harness(seed);
    h2.addTab(1, 'https://pin.test/a', 1, -1, true);
    Object.assign(h2.session, h.session);
    const e2 = new Engine(h2.api, h2.repo);
    s = (await e2.execute({ type: 'read' })) as State;
    expect(getNode(s, live).notes).toBe('Keep me');
    expect(s.nodes.some((n) => n.id === old.id)).toBe(true);
    expect(s.bindings[0]!.nodeId).toBe(live);
  });
  it('keeps a new pin saved where a closed pin had wandered', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    const sync = async () => (await e.execute({ type: 'reconcile' })) as State;
    h.addTab(9, 'https://other.test/');
    const tab = h.addTab(10, 'https://pin.test/a', 1, -1, true);
    let s = await sync();
    const old = s.bindings.find((b) => b.tabId === 10)!.nodeId;
    tab.url = 'https://docs.test/b';
    e.observeTabUrl(10, tab.url);
    await sync();
    h.tabs.splice(h.tabs.indexOf(tab), 1);
    e.forgetTab(10);
    await sync();
    h.addTab(11, 'https://docs.test/b');
    s = await sync();
    const own = s.bindings.find((b) => b.tabId === 11)!.nodeId;
    expect(own).not.toBe(old);
    await e.execute({ type: 'pin', id: own, pinned: true });
    e.invalidate();
    s = await sync();
    expect(getNode(s, old).home).toMatchObject({ url: 'https://pin.test/a', pinned: true });
    expect(getNode(s, own).home).toMatchObject({ url: 'https://docs.test/b', pinned: true });
    expect(s.bindings.find((b) => b.tabId === 11)!.nodeId).toBe(own);
  });
});
