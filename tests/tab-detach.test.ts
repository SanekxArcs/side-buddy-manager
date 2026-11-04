import { describe, expect, it } from 'vitest';
import { Engine } from '../core/engine';
import { INBOX, type State } from '../core/model';
import { parseCommand } from '../core/commands';
import { harness } from './helpers';

async function fixture(pinned = false, grouped = false) {
  const h = harness();
  h.addTab(1, 'https://state.test/form', 1, -1, pinned);
  const engine = new Engine(h.api, h.repo);
  let s = (await engine.execute({ type: 'read' })) as State;
  const id = s.bindings.find((b) => b.tabId === 1)!.nodeId;
  s = (await engine.execute({
    type: 'create',
    kind: 'folder',
    title: 'Project',
    parentId: INBOX,
  })) as State;
  const folder = s.nodes.find((n) => n.title === 'Project')!;
  await engine.execute({ type: 'move', id, parentId: folder.id });
  await engine.execute({ type: 'edit', id, title: 'My tab', notes: 'Keep notes', favorite: true });
  await engine.execute({ type: 'savePlace', id });
  if (grouped) await engine.execute({ type: 'native', id: folder.id, enabled: true });
  const before = (await engine.execute({ type: 'read' })) as State;
  return { h, engine, id, folder, before };
}

describe('live tab transfers', () => {
  it.each([
    [false, false],
    [true, false],
    [false, true],
  ])(
    'detaches the last tab once, preserving identity and metadata (pin %s, group %s)',
    async (pinned, grouped) => {
      const { h, engine, id, folder, before } = await fixture(pinned, grouped);
      const command = {
        type: 'transferTab',
        id,
        expectedWindowId: 1,
        left: -600,
        top: 120,
      } as const;
      const s = (await engine.execute(command)) as State;
      expect(h.mocks.windows.create).toHaveBeenCalledExactlyOnceWith({
        tabId: 1,
        type: 'normal',
        focused: true,
        left: -600,
        top: 120,
      });
      expect(h.tabs).toHaveLength(1);
      expect(s.bindings.filter((b) => b.nodeId === id)).toHaveLength(1);
      expect(s.bindings.find((b) => b.nodeId === id)).toMatchObject({
        tabId: 1,
        windowId: 3,
        active: true,
        pinned,
      });
      expect(s.nodes.find((n) => n.id === id)).toMatchObject({
        parentId: folder.id,
        customTitle: 'My tab',
        notes: 'Keep notes',
        favorite: true,
        home: before.nodes.find((n) => n.id === id)!.home,
      });
      expect(s.history).toEqual(before.history);
      expect(h.mocks.tabs.create).not.toHaveBeenCalled();
      expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
      expect(h.mocks.windows.update).toHaveBeenLastCalledWith(3, { focused: true });
      await expect(engine.execute(command)).rejects.toThrow('already moved');
      expect(h.mocks.windows.create).toHaveBeenCalledTimes(1);
      const reconciled = (await engine.execute({ type: 'reconcile' })) as State;
      expect(reconciled.nodes.filter((n) => n.id === id)).toHaveLength(1);
    },
  );

  it('keeps the original tab and binding when window creation fails', async () => {
    const { h, engine, id, before } = await fixture();
    h.mocks.windows.create.mockRejectedValueOnce(Error('Window creation failed'));
    await expect(
      engine.execute({ type: 'transferTab', id, expectedWindowId: 1, left: 700, top: 80 }),
    ).rejects.toThrow('Window creation failed');
    expect(h.tabs).toHaveLength(1);
    expect(h.tabs[0]).toMatchObject({ id: 1, windowId: 1 });
    expect(h.persisted().bindings).toEqual(before.bindings);
    expect(h.persisted().nodes).toEqual(before.nodes);
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
  });

  it('moves to an existing window and activates it without creating a window', async () => {
    const { h, engine, id } = await fixture();
    const s = (await engine.execute({
      type: 'transferTab',
      id,
      expectedWindowId: 1,
      windowId: 2,
    })) as State;
    expect(s.bindings.find((b) => b.nodeId === id)).toMatchObject({ windowId: 2, active: true });
    expect(h.mocks.tabs.move).toHaveBeenCalledExactlyOnceWith(1, { windowId: 2, index: -1 });
    expect(h.mocks.windows.create).not.toHaveBeenCalled();
  });

  it('preserves the original when a cross-window move fails', async () => {
    const { h, engine, id } = await fixture();
    h.mocks.tabs.move.mockRejectedValueOnce(Error('Move failed'));
    await expect(
      engine.execute({ type: 'transferTab', id, expectedWindowId: 1, windowId: 2 }),
    ).rejects.toThrow('Move failed');
    expect(h.tabs).toHaveLength(1);
    expect(h.tabs[0]!.windowId).toBe(1);
  });

  it.each([false, true])('moves from the menu without geometry, pinned=%s', async (pinned) => {
    const { h, engine, id, before } = await fixture(pinned);
    const command = parseCommand({ type: 'transferTab', id, expectedWindowId: 1 });
    const state = (await engine.execute(command)) as State;
    expect(h.mocks.windows.create).toHaveBeenCalledExactlyOnceWith({
      tabId: 1,
      type: 'normal',
      focused: true,
    });
    expect(state.bindings.find((binding) => binding.nodeId === id)).toMatchObject({
      tabId: 1,
      windowId: 3,
      pinned,
    });
    expect(state.nodes.find((node) => node.id === id)).toEqual(
      before.nodes.find((node) => node.id === id),
    );
    expect(h.mocks.tabs.create).not.toHaveBeenCalled();
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
  });

  it('rejects incomplete geometry, stale sources and saved tabs before creating windows', async () => {
    expect(() =>
      parseCommand({ type: 'transferTab', id: 'x', expectedWindowId: 1, left: 0 }),
    ).toThrow('drop position');
    expect(() =>
      parseCommand({ type: 'transferTab', id: 'x', expectedWindowId: 1, top: 0 }),
    ).toThrow('drop position');
    const { h, engine, id } = await fixture();
    await expect(
      engine.execute({ type: 'transferTab', id, expectedWindowId: 2, left: 0, top: 0 }),
    ).rejects.toThrow('already moved');
    await engine.execute({ type: 'saveClose', id });
    await expect(
      engine.execute({ type: 'transferTab', id, expectedWindowId: 1, left: 0, top: 0 }),
    ).rejects.toThrow('open tab');
    expect(h.mocks.windows.create).not.toHaveBeenCalled();
  });
});
