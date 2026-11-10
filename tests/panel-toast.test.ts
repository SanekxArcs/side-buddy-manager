import { describe, expect, it } from 'vitest';
import { keepsUndoToast, withoutUndo } from '../lib/panel-toast';
import { Engine } from '../core/engine';
import type { State } from '../core/model';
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
