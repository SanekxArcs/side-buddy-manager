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
