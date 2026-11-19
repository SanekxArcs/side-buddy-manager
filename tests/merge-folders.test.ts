import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { type State } from '../core/model';
import { harness } from './helpers';

const byTitle = (s: State, title: string) => s.nodes.find((n) => n.title === title)!;

describe('merging folders', () => {
  it('moves everything into the target, keeps the rules, and undo splits them again', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test/1', 1, 10);
    h.addTab(2, 'https://b.test/2', 1, 20);
    h.groups.push(
      { id: 10, windowId: 1, title: 'Twin', color: 'purple', collapsed: false, shared: false },
      { id: 20, windowId: 1, title: 'Main', color: 'blue', collapsed: false, shared: false },
    );
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const twin = byTitle(s, 'Twin').id;
    const main = byTitle(s, 'Main').id;
    s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'Sub',
      parentId: twin,
    })) as State;
    s = (await e.execute({ type: 'edit', id: twin, notes: 'twin notes' })) as State;
    s = (await e.execute({
      type: 'ruleUpsert',
      rule: {
        id: crypto.randomUUID(),
        folderId: twin,
        kind: 'domain',
        pattern: 'a.test',
        enabled: true,
        priority: 0,
      },
    })) as State;
    const tabInTwin = s.bindings.find((b) => b.tabId === 1)!.nodeId;

    s = (await e.execute({ type: 'mergeFolders', id: twin, targetId: main })) as State;
    expect(s.nodes.some((n) => n.id === twin)).toBe(false);
    expect(s.nodes.find((n) => n.id === tabInTwin)!.parentId).toBe(main);
    expect(byTitle(s, 'Sub').parentId).toBe(main);
    expect(s.rules?.every((r) => r.folderId === main)).toBe(true);
    expect(s.nodes.find((n) => n.id === main)!.notes).toBe('twin notes');
    expect(s.mappings.some((m) => m.folderId === twin)).toBe(false);
    expect(h.tabs.find((t) => t.id === 1)!.groupId).toBe(h.tabs.find((t) => t.id === 2)!.groupId);

    s = (await e.execute({ type: 'undo' })) as State;
    expect(s.nodes.find((n) => n.id === tabInTwin)!.parentId).toBe(twin);
    expect(byTitle(s, 'Sub').parentId).toBe(twin);
  });

  it('refuses to merge a folder into one inside it', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'folder', title: 'Outer' })) as State;
    const outer = byTitle(s, 'Outer').id;
    s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'Inner',
      parentId: outer,
    })) as State;
    await expect(
      e.execute({ type: 'mergeFolders', id: outer, targetId: byTitle(s, 'Inner').id }),
    ).rejects.toThrow(/inside it/);
  });
});
