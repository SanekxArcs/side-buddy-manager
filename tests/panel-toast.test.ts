import { afterEach, describe, expect, it } from 'vitest';
import { commandToast, keepsUndoToast, withoutUndo } from '../lib/panel-toast';
import { Engine } from '../core/engine';
import {
  INBOX,
  initialState,
  makeNode,
  panelState,
  type FolderRule,
  type PanelState,
  type State,
  type TreeNode,
} from '../core/model';
import { setActiveLanguage } from '../lib/i18n-core';
import { harness } from './helpers';

describe('keepsUndoToast', () => {
  it('keeps Undo after commands that do not record history', () => {
    expect(keepsUndoToast({ type: 'read' })).toBe(true);
    expect(keepsUndoToast({ type: 'reconcile' })).toBe(true);
    expect(keepsUndoToast({ type: 'export' })).toBe(true);
    expect(keepsUndoToast({ type: 'edit', id: 'a', expanded: true })).toBe(true);
  });

  it('hides Undo after commands that may record history without a toast', () => {
    expect(keepsUndoToast({ type: 'edit', id: 'a', title: 'New' })).toBe(false);
    expect(keepsUndoToast({ type: 'edit', id: 'a', expanded: false, notes: 'x' })).toBe(false);
    expect(keepsUndoToast({ type: 'undo' })).toBe(false);
  });

  it('keeps Undo after the other history-neutral commands the engine skips', () => {
    expect(keepsUndoToast({ type: 'sleep', id: 'a' })).toBe(true);
    expect(keepsUndoToast({ type: 'sleepWindow', windowId: 1 })).toBe(true);
    expect(keepsUndoToast({ type: 'statusUpsert', name: 'Work', color: 'blue' })).toBe(true);
    expect(keepsUndoToast({ type: 'dismissArchiveHint', id: 'a' })).toBe(true);
    expect(keepsUndoToast({ type: 'preferences', foldersFirst: true })).toBe(true);
    expect(keepsUndoToast({ type: 'transferTab', id: 'a', expectedWindowId: 1 })).toBe(true);
    expect(keepsUndoToast({ type: 'openWindow', id: 'a' })).toBe(true);
    expect(keepsUndoToast({ type: 'returnSeparated' })).toBe(true);
    expect(keepsUndoToast({ type: 'bulk', action: 'sleep', ids: ['a'] })).toBe(true);
  });

  it('hides Undo after undo, redo and history-recording bulk actions', () => {
    expect(keepsUndoToast({ type: 'redo' })).toBe(false);
    expect(keepsUndoToast({ type: 'bulk', action: 'move', ids: ['a'], parentId: 'p' })).toBe(false);
  });

  it('agrees with the engine: sleep leaves history alone, undo changes it', async () => {
    const h = harness();
    h.addTab(1, 'https://a.test/');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const tab = s.nodes.find((n) => n.url === 'https://a.test/')!;
    s = (await e.execute({ type: 'edit', id: tab.id, title: 'Renamed' })) as State;
    const count = s.history!.length;
    expect(count).toBeGreaterThan(0);
    s = (await e.execute({ type: 'sleep', id: tab.id })) as State;
    expect(s.history!.length).toBe(count);
    s = (await e.execute({ type: 'undo' })) as State;
    expect(s.history!.length).toBe(count - 1);
  });
});

describe('withoutUndo', () => {
  it('hides only a visible Undo button', () => {
    expect(withoutUndo({ id: 1, undo: true })).toEqual({ id: 1, undo: false });
    const plain = { id: 2, undo: false };
    expect(withoutUndo(plain)).toBe(plain);
    expect(withoutUndo(null)).toBe(null);
    expect(withoutUndo(undefined)).toBe(undefined);
  });
});

describe('commandToast', () => {
  afterEach(() => setActiveLanguage('en'));

  const node = (
    id: string,
    parentId: string | null = INBOX,
    type: TreeNode['type'] = 'tab',
    extra: Partial<TreeNode> = {},
  ): TreeNode => ({ ...makeNode(type, id, parentId), id, ...extra });
  const home = { url: 'https://a.test/' } as TreeNode['home'];
  const rule: FolderRule = {
    id: 'r',
    folderId: 'folder',
    kind: 'domain',
    pattern: 'a.test',
    enabled: true,
    priority: 0,
  };
  /** The panel's view of a small tree: Inbox, one folder and the given nodes. */
  const panel = (
    nodes: TreeNode[] = [],
    {
      historyCount = 1,
      live = [],
      trash,
    }: { historyCount?: number; live?: string[]; trash?: PanelState['trash'] } = {},
  ): PanelState => {
    const seed = initialState();
    return {
      ...panelState({
        ...seed,
        nodes: [...seed.nodes, node('folder', INBOX, 'folder'), ...nodes],
        bindings: live.map((nodeId, i) => ({ nodeId, tabId: i + 1 }) as State['bindings'][number]),
        ...(trash ? { trash } : {}),
      }),
      historyCount,
    };
  };

  it('offers Undo only when there is history to go back to', () => {
    const move = { type: 'move', id: 'a', parentId: 'folder' } as const;
    expect(commandToast(move, panel(), panel())).toEqual({
      message: 'Moved.',
      undo: true,
      historyCount: 1,
    });
    expect(commandToast(move, panel(), panel([], { historyCount: 0 }))).toEqual({
      message: 'Moved.',
      undo: false,
      historyCount: 0,
    });
  });

  it('confirms without a previous state, and without Undo for a text result', () => {
    const remove = { type: 'remove', id: 'a' } as const;
    expect(commandToast(remove, undefined, panel([], { historyCount: 2 }))).toEqual({
      message: 'Removed.',
      undo: true,
      historyCount: 2,
    });
    expect(commandToast(remove, undefined, panel([], { historyCount: 0 }))?.undo).toBe(false);
    expect(commandToast(remove, panel(), 'done')).toEqual({
      message: 'Removed.',
      undo: false,
      historyCount: undefined,
    });
  });

  it('stays silent for commands that need no confirmation', () => {
    expect(commandToast({ type: 'read' }, panel(), panel())).toBeUndefined();
    expect(commandToast({ type: 'applyRules' }, undefined, panel())).toBeUndefined();
  });

  it('counts the tabs that applying rules moved', () => {
    const before = panel([node('a'), node('b')]);
    expect(commandToast({ type: 'applyRules' }, before, before)).toEqual({
      message: 'Every tab is already where the rules put it.',
      undo: false,
      historyCount: 1,
    });
    // An entry that is new in the result did not move.
    const after = panel([node('a', 'folder'), node('b'), node('new', 'folder')]);
    expect(commandToast({ type: 'applyRules' }, before, after)).toEqual({
      message: 'Tabs moved: 1',
      undo: true,
      historyCount: 1,
    });
  });

  it('withholds Undo in every language when the rules moved nothing', () => {
    setActiveLanguage('uk');
    expect(commandToast({ type: 'applyRules' }, panel(), panel())).toEqual({
      message: 'Усі вкладки вже лежать за правилами.',
      undo: false,
      historyCount: 1,
    });
  });

  it('adds the moved tabs to the rule confirmations and keeps their Undo', () => {
    const before = panel([node('a')]);
    const after = panel([node('a', 'folder')]);
    expect(commandToast({ type: 'rulesAdd', rules: [rule] }, before, before)).toMatchObject({
      message: 'Rules added: 1',
      undo: true,
    });
    expect(commandToast({ type: 'rulesAdd', rules: [rule] }, before, after)).toMatchObject({
      message: 'Rules added: 1 · Tabs moved: 1',
      undo: true,
    });
    expect(commandToast({ type: 'ruleUpsert', rule }, before, before)).toMatchObject({
      message: 'Rule turned on.',
      undo: true,
    });
    expect(
      commandToast({ type: 'ruleUpsert', rule: { ...rule, enabled: false } }, before, after),
    ).toMatchObject({ message: 'Rule turned off.', undo: true });
  });

  it('counts a batch, with Undo only for saved addresses', () => {
    const closed = panel([node('a'), node('b')]);
    const open = panel([node('a'), node('b')], { live: ['a', 'b'] });
    const saved = panel([node('a', INBOX, 'tab', { home }), node('b')]);
    const ids = ['a', 'b'];
    expect(commandToast({ type: 'bulk', action: 'save', ids }, closed, saved)).toMatchObject({
      message: 'Addresses saved: 1',
      undo: true,
    });
    expect(commandToast({ type: 'bulk', action: 'open', ids }, closed, open)).toMatchObject({
      message: 'Tabs opened: 2',
      undo: false,
    });
    expect(commandToast({ type: 'bulk', action: 'close', ids }, open, closed)).toMatchObject({
      message: 'Tabs saved and closed: 2',
      undo: false,
    });
    expect(commandToast({ type: 'openTree', id: 'folder' }, closed, open)).toMatchObject({
      message: 'Tabs opened: 2',
      undo: false,
    });
    expect(commandToast({ type: 'saveCloseTree', id: 'folder' }, open, closed)).toMatchObject({
      message: 'Tabs saved and closed: 2',
      undo: false,
    });
    expect(commandToast({ type: 'bulk', action: 'open', ids }, open, open)).toBeUndefined();
  });

  it('never offers Undo for a snapshot, an undo or a redo', () => {
    const undoOf = (command: Parameters<typeof commandToast>[0]) =>
      commandToast(command, panel(), panel());
    expect(undoOf({ type: 'snapshot', id: INBOX })).toMatchObject({
      message: 'Snapshot saved.',
      undo: false,
    });
    expect(undoOf({ type: 'undo' })).toMatchObject({ message: 'Undone.', undo: false });
    expect(undoOf({ type: 'redo' })).toMatchObject({ message: 'Redone.', undo: false });
  });

  it('names the place an item was restored to', () => {
    const a = node('a', 'folder');
    const trash = [{ id: 'trashed', node: a }] as PanelState['trash'];
    expect(
      commandToast({ type: 'restoreTrash', id: 'trashed' }, panel([], { trash }), panel([a])),
    ).toMatchObject({ message: 'Restored in “folder”.', undo: true });
  });

  it('names a single restored copy and counts several', () => {
    const restore = { type: 'restoreSnapshot', id: 's' } as const;
    const one = [node('Copy', null, 'workspace'), node('a', 'Copy')];
    expect(commandToast(restore, panel(), panel(one))).toMatchObject({
      message: 'Copy restored as “Copy”.',
      undo: true,
    });
    const two = [...one, node('Other', null, 'workspace')];
    expect(commandToast(restore, panel(), panel(two))).toMatchObject({
      message: 'Copies restored: 2',
      undo: true,
    });
  });
});
