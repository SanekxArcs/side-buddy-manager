import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { applyPlan, groupingInput, validatePlan } from '../core/ai';
import { duplicateExtras } from '../core/duplicates';
import { getNode, INBOX, initialState, makeNode, type State, type TreeNode } from '../core/model';
import { harness } from './helpers';

function saved(s: State, title: string, url: string, extra: Partial<TreeNode> = {}) {
  const n = {
    ...makeNode('tab', title, extra.parentId ?? INBOX, s.nodes.length),
    url,
    home: { url, title, pinned: false, at: s.nodes.length },
    ...extra,
  };
  s.nodes.push(n);
  return n;
}
const group = (title: string, tabIds: string[], parentId = INBOX) => ({
  title,
  folderId: null,
  parentId,
  tabIds,
  reason: '',
  rules: [],
});

describe('AI grouping covers saved links', () => {
  it('sends saved links with open tabs and leaves archived, pending and non-web items out', () => {
    const s = initialState();
    const archive = { ...makeNode('folder', 'Done', INBOX), archived: true };
    s.nodes.push(archive);
    const link = saved(s, 'Board', 'https://board.test/');
    saved(s, 'Old', 'https://old.test/', { parentId: archive.id });
    s.nodes.push({ ...makeNode('tab', 'Closing', INBOX), url: 'https://x.test/', pending: true });
    saved(s, 'Settings', 'chrome://settings/');
    const input = groupingInput(s);
    expect(input.tabs).toEqual([
      expect.objectContaining({ id: link.id, open: false, windowId: null, saved: true }),
    ]);
    expect(input.folders.map((f) => f.id)).toEqual([INBOX]);
  });

  it('moves a saved link without opening it and skips one that changed since the proposal', () => {
    const s = initialState();
    const a = saved(s, 'A', 'https://a.test/');
    const b = saved(s, 'B', 'https://b.test/');
    const plan = validatePlan({ groups: [group('Project', [a.id, b.id])] }, s);
    b.home!.url = 'https://b.test/elsewhere';
    const before = structuredClone(s);
    const report = applyPlan(s, plan, [plan.groups[0]!.id], false, false);
    expect(report).toMatchObject({ moved: 1, skipped: 1, folders: 1 });
    expect(s.bindings).toEqual(before.bindings);
    const folder = s.nodes.find((n) => n.title === 'Project')!;
    expect(getNode(s, a.id).parentId).toBe(folder.id);
    expect(getNode(s, b.id).parentId).toBe(INBOX);
  });
});

describe('duplicates across open tabs and saved links', () => {
  it('keeps the saved link, the older copy and every annotated or pinned copy', async () => {
    const h = harness();
    h.addTab(1, 'https://board.test/');
    const e = new Engine(h.api, h.repo);
    const s = (await e.execute({ type: 'read' })) as State;
    const open = s.bindings[0]!.nodeId;
    const link = saved(s, 'Board', 'https://board.test/');
    const copy = saved(s, 'Board copy', 'https://board.test/');
    const noted = saved(s, 'Board notes', 'https://board.test/', { notes: 'keep me' });
    const pinned = saved(s, 'Board pin', 'https://board.test/');
    pinned.home!.pinned = true;
    const extras = duplicateExtras(s, [open, link.id, copy.id, noted.id, pinned.id]);
    // The pinned link is protected, so it is kept; everything unannotated after it goes.
    expect(extras.map((d) => d.id).sort()).toEqual([open, link.id, copy.id].sort());
    expect(new Set(extras.map((d) => d.keeperId))).toEqual(new Set([pinned.id]));
    // Without a protected copy, the older saved link stays and the open tab goes.
    pinned.home!.pinned = false;
    const plain = duplicateExtras(s, [open, link.id, copy.id]);
    expect(plain).toEqual([
      { id: copy.id, keeperId: link.id, open: false },
      { id: open, keeperId: link.id, open: true },
    ]);
  });

  it('removes a saved duplicate to Recently removed without touching Chrome', async () => {
    const h = harness();
    h.addTab(1, 'https://other.test/');
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    let s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Board',
      url: 'https://board.test/',
      parentId: INBOX,
    })) as State;
    s = (await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'Board again',
      url: 'https://board.test/',
      parentId: INBOX,
    })) as State;
    const [first, second] = s.nodes.filter((n) => n.url === 'https://board.test/');
    const plan = validatePlan({ groups: [group('Boards', [first!.id, second!.id])] }, s);
    const [extra] = duplicateExtras(s, [first!.id, second!.id]);
    s = (await e.execute({
      type: 'aiApply',
      plan,
      groupIds: plan.groups.map((g) => g.id),
      createRules: false,
      nativeGroups: false,
      duplicateIds: [extra!.id],
    })) as State;
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    expect(s.nodes.some((n) => n.id === extra!.id)).toBe(false);
    expect(s.trash![0]!.node).toMatchObject({
      id: extra!.id,
      home: { url: 'https://board.test/' },
    });
    expect(s.lastAIReport).toMatchObject({ moved: 1, duplicates: 1 });
  });
});
