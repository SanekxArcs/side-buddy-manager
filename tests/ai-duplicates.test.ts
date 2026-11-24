import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { validatePlan } from '../core/ai';
import { duplicateExtras } from '../core/duplicates';
import { INBOX, type State } from '../core/model';
import { harness } from './helpers';

const url = 'https://copies.test/page';
async function fixture() {
  const h = harness();
  h.addTab(1, url);
  h.addTab(2, url);
  h.addTab(3, url, 1, -1, true);
  h.addTab(4, 'https://other.test/');
  const e = new Engine(h.api, h.repo);
  const s = (await e.execute({ type: 'read' })) as State;
  const node = (tabId: number) => s.bindings.find((b) => b.tabId === tabId)!.nodeId;
  return { h, e, s, node };
}
const group = (title: string, tabIds: string[]) => ({
  title,
  folderId: null,
  parentId: INBOX,
  tabIds,
  reason: '',
  rules: [],
});

describe('duplicate cleanup during AI grouping', () => {
  it('lists only unprotected extra copies among the given tabs', async () => {
    const { s, node } = await fixture();
    // The pinned copy is protected, so it stays as the keeper; both others are extras.
    expect(
      duplicateExtras(s, [1, 2, 3, 4].map(node))
        .map((d) => d.id)
        .sort(),
    ).toEqual([node(1), node(2)].sort());
    expect(duplicateExtras(s, [1, 2, 3, 4].map(node))[0]!.keeperId).toBe(node(3));
    // A pinned copy is never grouped but still keeps its address, so one grouped copy goes.
    expect(duplicateExtras(s, [node(1), node(4)]).map((d) => d.id)).toEqual([node(1)]);
    expect(duplicateExtras(s, [node(1), node(2)]).map((d) => d.id)).toHaveLength(2);
  });

  it('closes reviewed copies to Recently removed and groups the rest', async () => {
    const { h, e, s, node } = await fixture();
    const plan = validatePlan(
      { groups: [group('Copies', [1, 2, 3].map(node)), group('Other', [node(4)])] },
      s,
    );
    const after = (await e.execute({
      type: 'aiApply',
      plan,
      groupIds: plan.groups.map((g) => g.id),
      createRules: false,
      nativeGroups: false,
      duplicateIds: [node(1), node(2)],
    })) as State;
    expect(h.tabs.map((t) => t.id).sort()).toEqual([3, 4]);
    expect(after.nodes.some((n) => n.id === node(1) || n.id === node(2))).toBe(false);
    expect(after.trash!.map((x) => x.node.id).sort()).toEqual([node(1), node(2)].sort());
    // The pinned copy stays in the pin bar; only the other group's tab moves.
    expect(after.lastAIReport).toMatchObject({ moved: 1, duplicates: 2 });
  });

  it('refuses copies that are not safe extras of the applied groups', async () => {
    const { h, e, s, node } = await fixture();
    const plan = validatePlan({ groups: [group('Copies', [1, 2, 3].map(node))] }, s);
    const apply = (duplicateIds: string[]) =>
      e.execute({
        type: 'aiApply',
        plan,
        groupIds: plan.groups.map((g) => g.id),
        createRules: false,
        nativeGroups: false,
        duplicateIds,
      });
    await expect(apply([node(3)])).rejects.toThrow(/Duplicates changed/);
    await expect(apply([node(4)])).rejects.toThrow(/Duplicates changed/);
    expect(h.tabs).toHaveLength(4);
  });

  it('closes no duplicates when the plan itself is rejected', async () => {
    const { h, e, s, node } = await fixture();
    const plan = {
      ...validatePlan({ groups: [group('Copies', [1, 2, 3].map(node))] }, s),
      at: Date.now() - 21 * 60000,
    };
    await expect(
      e.execute({
        type: 'aiApply',
        plan,
        groupIds: plan.groups.map((g) => g.id),
        createRules: false,
        nativeGroups: false,
        duplicateIds: [node(1), node(2)],
      }),
    ).rejects.toThrow(/expired/);
    expect(h.tabs).toHaveLength(4);
    expect(h.persisted().trash ?? []).toEqual([]);
    expect(h.persisted().nodes.some((n) => n.id === node(1))).toBe(true);
  });
});
