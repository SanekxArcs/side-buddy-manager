import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { INBOX, children, getNode, type State } from '../core/model';
import { parseCommand } from '../core/commands';
import { harness } from './helpers';

const byTitle = (s: State, title: string) => s.nodes.find((n) => n.title === title)!;

async function setup() {
  const h = harness();
  h.addTab(1, 'https://inbox.test/', 1);
  const e = new Engine(h.api, h.repo);
  await e.execute({ type: 'read' });
  await e.execute({ type: 'create', kind: 'workspace', title: 'Work', color: 'red' });
  let s = (await e.execute({ type: 'create', kind: 'workspace', title: 'Home' })) as State;
  const work = byTitle(s, 'Work').id;
  const home = byTitle(s, 'Home').id;
  await e.execute({ type: 'create', kind: 'folder', title: 'Project', parentId: work });
  s = (await e.execute({
    type: 'create',
    kind: 'tab',
    title: 'Docs',
    url: 'https://docs.test/',
    parentId: work,
  })) as State;
  return { h, e, s, work, home };
}

describe('workspaces', () => {
  it('creates a workspace with a color', async () => {
    const { s, work } = await setup();
    expect(getNode(s, work).color).toBe('red');
  });

  it('merges a workspace into another and undo splits it again', async () => {
    const { e, work, home } = await setup();
    let s = (await e.execute({ type: 'removeWorkspaces', ids: [work], moveTo: home })) as State;
    expect(s.nodes.some((n) => n.id === work)).toBe(false);
    expect(byTitle(s, 'Project').parentId).toBe(home);
    expect(byTitle(s, 'Docs').parentId).toBe(home);
    s = (await e.execute({ type: 'undo' })) as State;
    expect(byTitle(s, 'Project').parentId).toBe(work);
  });

  it('deletes a workspace with everything inside, saved links going to the trash', async () => {
    const { e, work } = await setup();
    const s = (await e.execute({ type: 'removeWorkspaces', ids: [work] })) as State;
    expect(s.nodes.some((n) => n.id === work || n.title === 'Project')).toBe(false);
    expect(s.trash?.some((x) => x.node.title === 'Docs')).toBe(true);
  });

  it('merges every workspace into Inbox in one undoable step', async () => {
    const { e, work, home } = await setup();
    let s = (await e.execute({
      type: 'removeWorkspaces',
      ids: [work, home],
      moveTo: INBOX,
    })) as State;
    expect(children(s, null).map((n) => n.id)).toEqual([INBOX]);
    expect(byTitle(s, 'Project').parentId).toBe(INBOX);
    expect(s.bindings).toHaveLength(1);
    s = (await e.execute({ type: 'undo' })) as State;
    expect(children(s, null)).toHaveLength(3);
  });

  it('never removes Inbox and refuses to merge into a workspace that goes', async () => {
    const { e, work, home } = await setup();
    await expect(e.execute({ type: 'removeWorkspaces', ids: [INBOX] })).rejects.toThrow(/Inbox/);
    await expect(
      e.execute({ type: 'removeWorkspaces', ids: [work, home], moveTo: home }),
    ).rejects.toThrow(/stays/);
  });

  it('reorders workspaces', async () => {
    const { e, home } = await setup();
    const s = (await e.execute({ type: 'reorderWorkspace', id: home, to: 0 })) as State;
    expect(children(s, null)[0]!.id).toBe(home);
  });

  it('puts new tabs in the current workspace, or Inbox when that is turned off', async () => {
    const { h, e, work } = await setup();
    await e.execute({ type: 'setActiveWorkspace', id: work });
    h.addTab(2, 'https://new.test/', 1);
    let s = (await e.execute({ type: 'reconcile' })) as State;
    expect(getNode(s, s.bindings.find((b) => b.tabId === 2)!.nodeId).parentId).toBe(work);
    await e.execute({ type: 'preferences', newTabsToCurrent: false });
    h.addTab(3, 'https://other.test/', 1);
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(getNode(s, s.bindings.find((b) => b.tabId === 3)!.nodeId).parentId).toBe(INBOX);
  });

  it('forgets the start and current workspace when it is removed', async () => {
    const { e, work } = await setup();
    await e.execute({ type: 'setActiveWorkspace', id: work });
    await e.execute({ type: 'preferences', startWorkspace: work });
    const s = (await e.execute({ type: 'removeWorkspaces', ids: [work], moveTo: INBOX })) as State;
    expect(s.startWorkspace).toBeUndefined();
    expect(s.activeWorkspace).toBe(INBOX);
  });

  it('marks a follow reveal so the panel can stay in its workspace', async () => {
    const { e, s: before } = await setup();
    const tab = before.bindings[0]!.nodeId;
    const s = (await e.execute({ type: 'reveal', id: tab, follow: true })) as State;
    expect(s.focusRequest).toMatchObject({ id: tab, follow: true });
    expect(parseCommand({ type: 'reveal', id: tab, follow: true })).toMatchObject({ follow: true });
  });

  it('does not add undo history when switching workspaces', async () => {
    const { e, work } = await setup();
    const before = ((await e.execute({ type: 'read' })) as State).history?.length;
    const s = (await e.execute({ type: 'setActiveWorkspace', id: work })) as State;
    expect(s.history?.length).toBe(before);
    expect(s.activeWorkspace).toBe(work);
  });
});
