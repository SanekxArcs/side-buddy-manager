import { describe, it, expect } from 'vitest';
import {
  children,
  closeNode,
  getNode,
  initialState,
  INBOX,
  makeNode,
  moveNode,
  subtree,
} from '../core/model';
import { exportBackup, importBackup, parseBackup } from '../core/backup';

describe('tree invariants', () => {
  it('supports deep nesting without a depth limit and rejects cycles', () => {
    const s = initialState();
    let parent = INBOX;
    for (let i = 0; i < 1500; i++) {
      const n = makeNode('folder', `Folder ${i}`, parent);
      s.nodes.push(n);
      parent = n.id;
    }
    expect(subtree(s, INBOX)).toHaveLength(1501);
    expect(() => moveNode(s, s.nodes[1]!.id, parent)).toThrow(/descendants/);
    expect(() => moveNode(s, parent, parent)).toThrow(/itself/);
    expect(parseBackup(exportBackup(s))).toHaveLength(1501);
  });
  it('moves and reorders across parents, keeping a valid tree', () => {
    const s = initialState();
    const a = makeNode('folder', 'A', INBOX);
    const b = makeNode('folder', 'B', INBOX);
    const tab = { ...makeNode('tab', 'Link', a.id), url: 'https://example.com' };
    s.nodes.push(a, b, tab);
    moveNode(s, tab.id, b.id);
    expect(tab.parentId).toBe(b.id);
    moveNode(s, b.id, INBOX, a.id);
    expect(children(s, INBOX).map((n) => n.id)).toEqual([b.id, a.id]);
    expect(() => moveNode(s, a.id, tab.id)).toThrow(/cannot contain/);
    expect(() => moveNode(s, INBOX, a.id)).toThrow(/root/);
  });
  it.each(['ask', 'save', 'remove'] as const)('applies workspace close policy %s', (policy) => {
    const s = initialState();
    s.nodes[0]!.closePolicy = policy;
    const n = { ...makeNode('tab', 'A', INBOX), url: 'https://example.com' };
    s.nodes.push(n);
    s.bindings.push({ nodeId: n.id, tabId: 1, windowId: 1, groupId: -1, index: 0, pinned: false });
    closeNode(s, n.id);
    expect(s.bindings).toHaveLength(0);
    if (policy === 'remove') expect(s.nodes.some((a) => a.id === n.id)).toBe(false);
    else expect(getNode(s, n.id).pending).toBe(policy === 'ask');
  });
});
describe('portable backups', () => {
  it('merges with remapped IDs, retains saved hierarchy, and omits runtime data', () => {
    const s = initialState();
    const folder = makeNode('folder', 'F', INBOX);
    const n = { ...makeNode('tab', 'Link', folder.id), url: 'https://example.com', pending: true };
    s.nodes.push(folder, n);
    const text = exportBackup(s);
    expect(text).not.toMatch(/bindings|tabId|groupId|session/);
    importBackup(s, text);
    expect(new Set(s.nodes.map((n) => n.id)).size).toBe(6);
    const imported = s.nodes.filter((a) => a.type === 'tab' && a.id !== n.id)[0]!;
    expect(imported.parentId).not.toBe(folder.id);
    expect(imported.pending).toBe(false);
    expect(getNode(s, imported.parentId!).title).toBe('F');
  });
  it('rejects orphaned nodes, duplicate IDs, cycles, and malformed data atomically', () => {
    const s = initialState();
    const before = structuredClone(s);
    const node = makeNode('folder', 'A', 'missing');
    for (const nodes of [[node], [s.nodes[0], s.nodes[0]], [{ ...node, parentId: node.id }]]) {
      expect(() => importBackup(s, JSON.stringify({ version: 1, nodes }))).toThrow();
      expect(s).toEqual(before);
    }
    expect(() => parseBackup('{"version":99,"nodes":[]}')).toThrow();
    expect(() => parseBackup('not json')).toThrow();
    expect(() =>
      parseBackup(JSON.stringify({ version: 1, nodes: [{ ...s.nodes[0], nativeEnabled: true }] })),
    ).toThrow(/Only folders/);
  });
});
