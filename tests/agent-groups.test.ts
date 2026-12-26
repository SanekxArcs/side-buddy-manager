import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../core/engine';
import { INBOX, type State } from '../core/model';
import { agentGroups } from '../core/agent-groups';
import { archiveSuggestions, folderSections } from '../core/folder-archive';
import { harness } from './helpers';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const MINUTE = 60000;
const accessed = (tab: chrome.tabs.Tab, at: number) =>
  Object.assign(tab, { lastAccessed: at } as Partial<chrome.tabs.Tab>);
function group(h: ReturnType<typeof harness>, id: number, title: string) {
  h.groups.push({ id, windowId: 1, title, color: 'grey', collapsed: false, shared: false });
}
const titles = (rows: { n: { title: string } }[]) => rows.map((r) => r.n.title);

describe('agent tab groups', () => {
  it('lists emoji-titled Chrome groups under Agents and leaves other groups in the tree', async () => {
    const h = harness();
    group(h, 7, '✅ Claude');
    group(h, 8, '⌛ Luma integration');
    group(h, 9, 'Research');
    h.addTab(1, 'https://a.test', 1, 7);
    h.addTab(2, 'https://b.test', 1, 8);
    h.addTab(3, 'https://c.test', 1, 9);
    h.addTab(4, 'https://loose.test');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    expect(
      agentGroups(s)
        .map((n) => n.title)
        .sort(),
    ).toEqual(['⌛ Luma integration', '✅ Claude'].sort());
    let lists = folderSections(s, INBOX);
    expect(titles(lists.normal)).toEqual(
      expect.arrayContaining(['Research', 'https://c.test', 'https://loose.test']),
    );
    expect(titles(lists.normal)).not.toContain('✅ Claude');
    expect(titles(lists.normal)).not.toContain('https://a.test');
    expect(titles(lists.agents)).toEqual(
      expect.arrayContaining(['✅ Claude', 'https://a.test', '⌛ Luma integration']),
    );
    expect(lists.agents.every((r) => r.view === 'agents')).toBe(true);

    // The folder menu overrides the guess either way.
    const claude = s.nodes.find((n) => n.title === '✅ Claude')!;
    const research = s.nodes.find((n) => n.title === 'Research')!;
    await e.execute({ type: 'edit', id: claude.id, agentGroup: false });
    s = (await e.execute({ type: 'edit', id: research.id, agentGroup: true })) as State;
    lists = folderSections(s, INBOX);
    expect(lists.agentRoots.map((n) => n.title).sort()).toEqual(
      ['Research', '⌛ Luma integration'].sort(),
    );
    expect(titles(lists.normal)).toContain('✅ Claude');

    // Turning the section off returns guessed groups to the tree; chosen ones stay.
    s = (await e.execute({ type: 'preferences', agentGroups: false })) as State;
    expect(folderSections(s, INBOX).agentRoots.map((n) => n.title)).toEqual(['Research']);
  });

  it('keeps a folder made in the panel in the tree, emoji or not, and skips agents in archive hints', async () => {
    const h = harness();
    group(h, 7, '✅ Claude');
    h.addTab(1, 'https://a.test', 1, 7);
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    let s = (await e.execute({ type: 'create', kind: 'folder', title: '🔥 Mine' })) as State;
    expect(agentGroups(s).map((n) => n.title)).toEqual(['✅ Claude']);
    const claude = s.nodes.find((n) => n.title === '✅ Claude')!;
    const tab = s.nodes.find((n) => n.parentId === claude.id)!;
    s = (await e.execute({ type: 'saveClose', id: tab.id })) as State;
    expect(archiveSuggestions(s, INBOX, Date.now() + 400 * 86400000)).toEqual([]);
  });

  it('closes a group once nothing changed in it for the configured time', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const start = Date.now();
    const h = harness();
    group(h, 7, '⌛ Working');
    group(h, 8, '✅ Viewed');
    group(h, 9, 'Research');
    const working = accessed(h.addTab(1, 'https://a.test/1', 1, 7), start);
    const kept = accessed(h.addTab(2, 'https://a.test/keep', 1, 7), start);
    const viewed = accessed(h.addTab(3, 'https://b.test', 1, 8), start);
    viewed.active = true;
    accessed(h.addTab(4, 'https://c.test', 1, 9), start);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const keptId = s.bindings.find((b) => b.tabId === kept.id)!.nodeId;
    await e.execute({ type: 'edit', id: keptId, keepOpen: true });
    const history = ((await e.execute({ type: 'read' })) as State).history!.length;

    // Off: the clock runs, nothing closes.
    vi.setSystemTime(start + 120 * MINUTE);
    await e.execute({ type: 'autoCloseAgents' });
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();

    // The agent navigated: the clock restarts, so the group survives the first sweep.
    await e.execute({ type: 'preferences', agentCloseAfterMinutes: 60 });
    working.url = 'https://a.test/2';
    await e.execute({ type: 'reconcile' });
    await e.execute({ type: 'autoCloseAgents' });
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();

    vi.setSystemTime(start + 150 * MINUTE);
    await e.execute({ type: 'autoCloseAgents' });
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();

    vi.setSystemTime(start + 181 * MINUTE);
    s = (await e.execute({ type: 'autoCloseAgents' })) as State;
    // The Keep open tab, the group being viewed and the ordinary group stay.
    expect(h.mocks.tabs.remove.mock.calls.map((c) => c[0])).toEqual([working.id]);
    expect(h.tabs.map((t) => t.id)).toEqual([2, 3, 4]);
    expect(s.trash!.map((item) => item.node.url)).toEqual(['https://a.test/2']);
    expect(s.lastAutoClose).toEqual({ at: start + 181 * MINUTE, count: 1, agents: true });
    expect(s.history).toHaveLength(history); // timer commands leave no undo entry

    // Once the user looks away, the viewed group goes too, and its folder with it.
    viewed.active = false;
    await e.execute({ type: 'reconcile' });
    s = (await e.execute({ type: 'autoCloseAgents' })) as State;
    expect(h.tabs.map((t) => t.id)).toEqual([2, 4]);
    expect(s.nodes.some((n) => n.title === '✅ Viewed')).toBe(false);
    expect(s.nodes.some((n) => n.title === 'Research')).toBe(true);
  });

  it('closes every agent group of the workspace on request, with undo', async () => {
    const h = harness();
    group(h, 7, '✅ Claude');
    group(h, 8, 'Research');
    h.addTab(1, 'https://a.test', 1, 7);
    h.addTab(2, 'https://b.test', 1, 7);
    h.addTab(3, 'https://c.test', 1, 8);
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    let s = (await e.execute({ type: 'closeAgentGroups', id: INBOX })) as State;
    expect(h.tabs.map((t) => t.id)).toEqual([3]);
    expect(s.nodes.some((n) => n.title === '✅ Claude')).toBe(false);
    expect(s.trash).toHaveLength(2);
    expect(s.history).toHaveLength(1);
    s = (await e.execute({ type: 'read' })) as State;
    expect(s.nodes.some((n) => n.title === 'Research')).toBe(true);
    expect(s.error).toBeUndefined();
  });

  /** The agent moves a tab into a new group of its own, the way Claude in Chrome does. */
  function borrow(h: ReturnType<typeof harness>, tabId: number, groupId: number, title: string) {
    group(h, groupId, title);
    h.tabs.find((t) => t.id === tabId)!.groupId = groupId;
    for (let i = h.groups.length - 1; i >= 0; i--)
      if (!h.tabs.some((t) => t.groupId === h.groups[i]!.id)) h.groups.splice(i, 1);
  }

  it('closes a tab the agent opened itself, also when it was seen before it was grouped', async () => {
    const h = harness();
    h.addTab(1, 'https://mine.test');
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    e.observeNewTab(2, h.addTab(2, 'https://agent.test'));
    await e.execute({ type: 'reconcile' });
    h.groups.push({
      id: 7,
      windowId: 1,
      title: '⌛ Task',
      color: 'grey',
      collapsed: false,
      shared: false,
    });
    for (const t of h.tabs) t.groupId = 7; // The agent also borrows the user's tab.
    await e.execute({ type: 'reconcile' });
    await e.execute({ type: 'closeAgentGroups' });
    expect(h.mocks.tabs.remove.mock.calls).toEqual([[2]]);
    expect(h.tabs.map((t) => t.id)).toEqual([1]);
  });
  it('returns a tab an agent took from a group to its place when the agent group closes', async () => {
    const h = harness();
    group(h, 9, 'Research');
    h.addTab(1, 'https://a.test', 1, 9);
    h.addTab(2, 'https://b.test', 1, 9);
    h.addTab(3, 'https://c.test', 1, 9);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const research = s.nodes.find((n) => n.title === 'Research')!;
    const nodeOf = (tabId: number) => s.bindings.find((b) => b.tabId === tabId)!.nodeId;
    const [a, b, c] = [nodeOf(1), nodeOf(2), nodeOf(3)];

    borrow(h, 2, 20, '⌛ Task');
    h.addTab(4, 'https://agent.test', 1, 20); // a tab the agent opened itself
    s = (await e.execute({ type: 'reconcile' })) as State;
    const task = s.nodes.find((n) => n.title === '⌛ Task')!;
    expect(agentGroups(s).map((n) => n.id)).toEqual([task.id]);
    expect(s.nodes.find((n) => n.id === b)).toMatchObject({
      parentId: task.id,
      borrowedFrom: { parentId: research.id, beforeId: c },
    });
    expect(s.nodes.find((n) => n.url === 'https://agent.test')!.borrowedFrom).toBeUndefined();

    s = (await e.execute({ type: 'closeAgentGroups', id: task.id })) as State;
    const order = s.nodes
      .filter((n) => n.parentId === research.id)
      .sort((x, y) => x.position - y.position)
      .map((n) => n.id);
    expect(order).toEqual([a, b, c]);
    expect(s.nodes.find((n) => n.id === b)!.borrowedFrom).toBeUndefined();
    expect(h.tabs.map((t) => [t.id, t.groupId])).toEqual([
      [1, 9],
      [2, 9],
      [3, 9],
    ]);
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.some((n) => n.id === task.id)).toBe(false);
    expect(s.nodes.find((n) => n.id === b)!.parentId).toBe(research.id);
  });

  it('keeps the folder of a single borrowed tab and returns it when the idle group closes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const start = Date.now();
    const h = harness();
    group(h, 9, 'Research');
    accessed(h.addTab(1, 'https://a.test', 1, 9), start);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'preferences', agentCloseAfterMinutes: 30 })) as State;
    const research = s.nodes.find((n) => n.title === 'Research')!;

    // Chrome drops the emptied Research group; its folder must not adopt the agent's group.
    borrow(h, 1, 20, '⌛ Task');
    s = (await e.execute({ type: 'reconcile' })) as State;
    const task = s.nodes.find((n) => n.title === '⌛ Task')!;
    expect(task.id).not.toBe(research.id);
    expect(s.nodes.find((n) => n.id === research.id)?.title).toBe('Research');
    expect(h.groups.find((g) => g.id === 20)!.title).toBe('⌛ Task');
    await e.execute({ type: 'autoCloseAgents' });

    vi.setSystemTime(start + 31 * MINUTE);
    s = (await e.execute({ type: 'autoCloseAgents' })) as State;
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    expect(s.nodes.find((n) => n.url === 'https://a.test')!.parentId).toBe(research.id);
    const regrouped = h.groups.find((g) => g.id === h.tabs[0]!.groupId)!;
    expect(regrouped.title).toBe('Research');
    expect(s.lastAutoClose).toBeUndefined();
  });

  it('forgets where a borrowed tab came from once you move it yourself', async () => {
    const h = harness();
    group(h, 9, 'Research');
    h.addTab(1, 'https://a.test', 1, 9);
    h.addTab(2, 'https://b.test', 1, 9);
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    borrow(h, 2, 20, '✅ Task');
    let s = (await e.execute({ type: 'reconcile' })) as State;
    const id = s.bindings.find((b) => b.tabId === 2)!.nodeId;
    expect(s.nodes.find((n) => n.id === id)!.borrowedFrom).toBeDefined();
    s = (await e.execute({ type: 'move', id, parentId: INBOX })) as State;
    expect(s.nodes.find((n) => n.id === id)!.borrowedFrom).toBeUndefined();

    // Dragged out of the agent group in Chrome: forgotten as well.
    borrow(h, 1, 21, '⌛ Other');
    s = (await e.execute({ type: 'reconcile' })) as State;
    const other = s.bindings.find((b) => b.tabId === 1)!.nodeId;
    expect(s.nodes.find((n) => n.id === other)!.borrowedFrom).toBeDefined();
    h.tabs.find((t) => t.id === 1)!.groupId = -1;
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(s.nodes.find((n) => n.id === other)!.borrowedFrom).toBeUndefined();
  });
});
