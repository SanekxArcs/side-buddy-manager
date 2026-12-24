import { describe, expect, it } from 'vitest';
import { Engine } from '../core/engine';
import { INBOX, makeNode, type State } from '../core/model';
import { harness } from './helpers';

describe('rule routing keeps the order inside the rule folder', () => {
  it('does not move a tab to the end when it navigates within its folder or rules re-run', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test/1');
    h.addTab(2, 'https://a.test/2');
    h.addTab(3, 'https://a.test/3');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    s = (await e.execute({ type: 'create', kind: 'folder', title: 'A' })) as State;
    const folder = s.nodes.find((n) => n.title === 'A')!;
    await e.execute({
      type: 'ruleUpsert',
      rule: {
        id: 'r',
        folderId: folder.id,
        kind: 'domain',
        pattern: 'a.test',
        enabled: true,
        priority: 1,
      },
    });
    const order = (st: State) =>
      st.nodes
        .filter((n) => n.parentId === folder.id)
        .sort((a, b) => a.position - b.position)
        .map((n) => st.bindings.find((b) => b.nodeId === n.id)!.tabId);
    s = (await e.execute({ type: 'read' })) as State;
    expect(order(s)).toEqual([1, 2, 3]);
    h.tabs[0]!.url = 'https://a.test/1b';
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.find((n) => n.url === 'https://a.test/1b')?.parentId).toBe(folder.id);
    expect(order(s)).toEqual([1, 2, 3]);
    s = (await e.execute({ type: 'applyRules' })) as State;
    expect(order(s)).toEqual([1, 2, 3]);
  });
});

describe('restoring from Recently removed', () => {
  it('refuses an address that cannot be saved without changing the tree or trash', async () => {
    const h = harness();
    const seed = (await new Engine(h.api, h.repo).execute({ type: 'read' })) as State;
    const node = { ...makeNode('tab', 'Data', INBOX), id: 'data-tab', url: 'data:text/plain,x' };
    seed.trash = [{ id: 'item', at: Date.now(), node }];
    await h.repo.save(seed);
    const e = new Engine(h.api, h.repo);
    await expect(e.execute({ type: 'restoreTrash', id: 'item' })).rejects.toThrow(
      'This address cannot be saved.',
    );
    const after = h.persisted();
    expect(after.nodes.some((n) => n.id === 'data-tab')).toBe(false);
    expect(after.trash?.map((x) => x.id)).toEqual(['item']);
  });
});

describe('undo keeps Recently removed in step with the tree', () => {
  const start = async () => {
    const e = new Engine(harness().api, harness().repo);
    let s = (await e.execute({ type: 'read' })) as State;
    s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Doc',
      url: 'https://doc.test/',
    })) as State;
    const id = s.nodes.find((n) => n.title === 'Doc')!.id;
    s = (await e.execute({ type: 'closeRemove', id })) as State;
    return { e, s, id };
  };
  const where = (s: State, id: string) => [
    s.nodes.some((n) => n.id === id),
    s.trash!.filter((x) => x.node.id === id).length,
  ];
  it('moves a removed link back and forth without a second copy', async () => {
    const { e, s, id } = await start();
    expect(where(s, id)).toEqual([false, 1]);
    expect(where((await e.execute({ type: 'undo' })) as State, id)).toEqual([true, 0]);
    expect(where((await e.execute({ type: 'redo' })) as State, id)).toEqual([false, 1]);
  });
  it('puts a restored link back into Recently removed', async () => {
    const { e, s, id } = await start();
    const back = (await e.execute({ type: 'restoreTrash', id: s.trash![0]!.id })) as State;
    expect(where(back, id)).toEqual([true, 0]);
    expect(where((await e.execute({ type: 'undo' })) as State, id)).toEqual([false, 1]);
    expect(where((await e.execute({ type: 'redo' })) as State, id)).toEqual([true, 0]);
    expect(where((await e.execute({ type: 'undo' })) as State, id)).toEqual([false, 1]);
  });
});

describe('adding several rules', () => {
  it('is one step to undo', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test/1');
    h.addTab(2, 'https://b.test/2');
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    let s = (await e.execute({ type: 'create', kind: 'folder', title: 'A' })) as State;
    const folderId = s.nodes.find((n) => n.title === 'A')!.id;
    const steps = s.history!.length;
    const rule = (id: string, pattern: string) => ({
      id,
      folderId,
      kind: 'domain' as const,
      pattern,
      enabled: true,
      priority: 0,
    });
    s = (await e.execute({
      type: 'rulesAdd',
      rules: [rule('1', 'a.test'), rule('2', 'b.test')],
    })) as State;
    expect(s.rules).toHaveLength(2);
    expect(s.nodes.filter((n) => n.parentId === folderId)).toHaveLength(2);
    expect(s.history).toHaveLength(steps + 1);
    s = (await e.execute({ type: 'undo' })) as State;
    expect(s.rules).toHaveLength(0);
    expect(s.nodes.filter((n) => n.parentId === folderId)).toHaveLength(0);
  });
});
