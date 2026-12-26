import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine } from '../core/engine';
import { INBOX, initialState, makeNode, type State } from '../core/model';
import { harness } from './helpers';

/** A worker restart inside the same browser session: no startup recovery window. */
function setup(seed: State = initialState()) {
  seed.session = 'session-1';
  const h = harness(seed);
  h.session.sessionId = 'session-1';
  return h;
}

/** Chrome opens a tab, the worker hears onCreated, then reconciles. */
async function open(
  h: ReturnType<typeof harness>,
  e: Engine,
  id: number,
  url: string,
  extra: Partial<chrome.tabs.Tab> = {},
) {
  const tab = Object.assign(h.addTab(id, url), extra);
  e.observeOpener(id, tab.openerTabId);
  e.observeNewTab(id);
  return (await e.execute({ type: 'reconcile' })) as State;
}

describe('prevent duplicates', () => {
  it('shows the open tab and closes a new one at the same address', async () => {
    const h = setup();
    h.addTab(1, 'https://docs.test/page');
    h.addTab(2, 'https://other.test');
    const e = new Engine(h.api, h.repo);
    const before = (await e.execute({ type: 'read' })) as State;
    const existing = before.bindings.find((b) => b.tabId === 1)!.nodeId;
    const s = await open(h, e, 3, 'https://docs.test/page', { active: true, openerTabId: 2 });
    expect(h.mocks.tabs.remove).toHaveBeenCalledWith(3);
    expect(h.mocks.tabs.update).toHaveBeenCalledWith(1, { active: true });
    expect(h.tabs.some((t) => t.id === 3)).toBe(false);
    expect(s.nodes.filter((n) => n.url === 'https://docs.test/page')).toHaveLength(1);
    expect(s.bindings.some((b) => b.tabId === 3)).toBe(false);
    expect(s.focusRequest?.id).toBe(existing);
  });

  it('closes a background copy without switching to the open tab', async () => {
    const h = setup();
    h.addTab(1, 'https://docs.test/page');
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    await open(h, e, 3, 'https://docs.test/page', { openerTabId: 1 });
    expect(h.mocks.tabs.remove).toHaveBeenCalledWith(3);
    expect(h.mocks.tabs.update).not.toHaveBeenCalled();
  });

  it('turns a new tab into the saved link at that address, in its folder', async () => {
    const seed = initialState();
    const folder = makeNode('folder', 'Project', INBOX, 0);
    const saved = { ...makeNode('tab', 'Spec', folder.id, 0), url: 'https://spec.test/' };
    seed.nodes.push(folder, saved);
    const h = setup(seed);
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    const s = await open(h, e, 5, 'https://spec.test/', { active: true });
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    expect(s.bindings.find((b) => b.tabId === 5)?.nodeId).toBe(saved.id);
    expect(s.nodes.filter((n) => n.type === 'tab')).toHaveLength(1);
    expect(s.nodes.find((n) => n.id === saved.id)?.parentId).toBe(folder.id);
    expect(s.focusRequest?.id).toBe(saved.id);
  });

  it('checks a blank new tab once the user types an address', async () => {
    const h = setup();
    h.addTab(1, 'https://docs.test/page');
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    let s = await open(h, e, 4, 'chrome://newtab/', { active: true });
    expect(s.bindings.some((b) => b.tabId === 4)).toBe(true);
    const blank = h.tabs.find((t) => t.id === 4)!;
    blank.url = 'https://docs.test/page';
    e.observeTabUrl(4, blank.url);
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(h.mocks.tabs.remove).toHaveBeenCalledWith(4);
    expect(s.bindings.some((b) => b.tabId === 4)).toBe(false);
    expect(s.nodes.filter((n) => n.type === 'tab')).toHaveLength(1);
  });

  it('keeps a blank new tab the user marked before typing an address', async () => {
    const h = setup();
    h.addTab(1, 'https://docs.test/page');
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    let s = await open(h, e, 4, 'chrome://newtab/', { active: true });
    const own = s.bindings.find((b) => b.tabId === 4)!.nodeId;
    await e.execute({ type: 'edit', id: own, notes: 'Keep me' });
    const blank = h.tabs.find((t) => t.id === 4)!;
    blank.url = 'https://docs.test/page';
    e.observeTabUrl(4, blank.url);
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    expect(s.bindings.find((b) => b.tabId === 4)?.nodeId).toBe(own);
  });

  describe('with an agent at work', () => {
    const page = 'https://docs.test/page';
    function group(h: ReturnType<typeof harness>, id: number, title: string) {
      h.groups.push({ id, windowId: 1, title, color: 'grey', collapsed: false, shared: false });
    }
    const wait = (ms: number) => {
      const now = Date.now();
      vi.spyOn(Date, 'now').mockReturnValue(now + ms);
    };
    afterEach(() => void vi.restoreAllMocks());

    it.each(['⌛ Task', '✅ Claude', 'Claude', 'Claude (MCP)'])(
      'lets a tab in %s repeat an open or saved page',
      async (title) => {
        const seed = initialState();
        seed.agentGroups = false; // The section being off changes nothing.
        const saved = { ...makeNode('tab', 'Spec', INBOX, 0), url: 'https://spec.test/' };
        seed.nodes.push(saved);
        const h = setup(seed);
        h.addTab(1, page);
        group(h, 7, title);
        h.addTab(2, 'https://a.test', 1, 7);
        const e = new Engine(h.api, h.repo);
        await e.execute({ type: 'read' });
        await open(h, e, 3, page, { groupId: 7 });
        await open(h, e, 4, 'https://spec.test/', { groupId: 7, active: true });
        // A link the agent clicked, before Chrome groups the new tab.
        const s = await open(h, e, 5, page, { openerTabId: 2 });
        expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
        expect(h.mocks.tabs.update).not.toHaveBeenCalled();
        expect(s.bindings.find((b) => b.tabId === 4)!.nodeId).not.toBe(saved.id);
      },
    );

    it('still checks an ordinary group', async () => {
      const h = setup();
      h.addTab(1, page);
      group(h, 7, 'Claude notes');
      h.addTab(2, 'https://a.test', 1, 7);
      const e = new Engine(h.api, h.repo);
      await e.execute({ type: 'read' });
      await open(h, e, 3, page, { groupId: 7, openerTabId: 2 });
      expect(h.mocks.tabs.remove).toHaveBeenCalledWith(3);
    });

    it('waits for a tab opened by an extension to be grouped and named', async () => {
      const h = setup();
      h.addTab(1, page);
      h.addTab(2, 'https://other.test');
      const e = new Engine(h.api, h.repo);
      await e.execute({ type: 'read' });
      await open(h, e, 3, page);
      expect(e.recheckIn()).toBeGreaterThan(0);
      group(h, 7, '');
      h.tabs.find((t) => t.id === 3)!.groupId = 7;
      await e.execute({ type: 'reconcile' });
      h.groups[0]!.title = '⌛ Task';
      await e.execute({ type: 'reconcile' });
      wait(2000);
      await e.execute({ type: 'reconcile' });
      expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
      expect(e.recheckIn()).toBeUndefined();
    });

    it('checks a background tab that joined no group, a moment later', async () => {
      const h = setup();
      h.addTab(1, page);
      h.addTab(2, 'https://other.test');
      const e = new Engine(h.api, h.repo);
      await e.execute({ type: 'read' });
      await open(h, e, 3, page);
      expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
      wait(2000);
      await e.execute({ type: 'reconcile' });
      expect(h.mocks.tabs.remove).toHaveBeenCalledWith(3);
      expect(e.recheckIn()).toBeUndefined();
    });

    it("keeps the user's tab when an agent has just opened a copy of it", async () => {
      const h = setup();
      h.addTab(1, 'https://other.test');
      const e = new Engine(h.api, h.repo);
      await e.execute({ type: 'read' });
      await open(h, e, 2, page);
      wait(600);
      // The agent's copy is grouped, but the group has no name yet.
      group(h, 7, '');
      await open(h, e, 3, page, { groupId: 7 });
      wait(600); // The user's tab is checked now, the agent's is not yet.
      await e.execute({ type: 'reconcile' });
      expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
      h.groups[0]!.title = '⌛ Task';
      await e.execute({ type: 'reconcile' });
      wait(1500);
      await e.execute({ type: 'reconcile' });
      expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    });

    it('closes the later of two copies opened in the background together', async () => {
      const h = setup();
      h.addTab(1, 'https://other.test');
      const e = new Engine(h.api, h.repo);
      await e.execute({ type: 'read' });
      await open(h, e, 2, page);
      await open(h, e, 3, 'https://between.test');
      await open(h, e, 4, page);
      wait(1500);
      await e.execute({ type: 'reconcile' });
      expect(h.mocks.tabs.remove.mock.calls).toEqual([[4]]);
    });

    it("does not send the user to the agent's copy", async () => {
      const seed = initialState();
      const saved = { ...makeNode('tab', 'Doc', INBOX, 0), url: page };
      const h = setup(seed);
      group(h, 7, '⌛ Task');
      h.addTab(1, page, 1, 7);
      h.addTab(2, 'https://other.test');
      const e = new Engine(h.api, h.repo);
      await e.execute({ type: 'read' });
      await open(h, e, 3, page, { active: true, openerTabId: 2 });
      expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
      const s = (await e.execute({
        type: 'create',
        kind: 'tab',
        title: saved.title,
        parentId: INBOX,
        url: page,
      })) as State;
      h.tabs.splice(2);
      await e.execute({ type: 'open', id: s.nodes.at(-1)!.id });
      expect(h.mocks.tabs.create).toHaveBeenCalled();
    });

    it('keeps a tab a rule would move in the agent group', async () => {
      const seed = initialState();
      const folder = makeNode('folder', 'Docs', INBOX, 0);
      seed.nodes.push(folder);
      seed.rules = [
        {
          id: 'r',
          folderId: folder.id,
          kind: 'domain',
          pattern: 'docs.test',
          priority: 0,
          enabled: true,
        },
      ];
      const h = setup(seed);
      group(h, 7, '⌛ Task');
      h.addTab(1, 'https://a.test', 1, 7);
      const e = new Engine(h.api, h.repo);
      await e.execute({ type: 'read' });
      let s = await open(h, e, 2, page, { groupId: 7 });
      expect(h.tabs.find((t) => t.id === 2)!.groupId).toBe(7);
      s = await open(h, e, 3, 'https://docs.test/mine', { openerTabId: undefined, active: true });
      const parent = (tab: number) =>
        s.nodes.find((n) => n.id === s.bindings.find((b) => b.tabId === tab)!.nodeId)!.parentId;
      expect(parent(2)).not.toBe(folder.id);
      expect(parent(3)).toBe(folder.id);
    });
  });

  it('opens copies as before when turned off', async () => {
    const h = setup();
    h.addTab(1, 'https://docs.test/page');
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    await e.execute({ type: 'preferences', preventDuplicates: false });
    const s = await open(h, e, 3, 'https://docs.test/page', { active: true, openerTabId: 1 });
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    expect(s.bindings.some((b) => b.tabId === 3)).toBe(true);
  });

  it("keeps Chrome's Duplicate and the panel's duplicate command", async () => {
    const h = setup();
    h.addTab(1, 'https://docs.test/page');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    // Chrome's Duplicate: right after the original, no opener.
    s = await open(h, e, 2, 'https://docs.test/page');
    expect(s.bindings.some((b) => b.tabId === 2)).toBe(true);
    const id = s.bindings.find((b) => b.tabId === 1)!.nodeId;
    s = (await e.execute({ type: 'duplicate', id })) as State;
    const copy = h.tabs.at(-1)!;
    e.observeNewTab(copy.id!);
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    expect(s.bindings.some((b) => b.tabId === copy.id)).toBe(true);
  });

  it('leaves tabs alone while Chrome restores the last session', async () => {
    const h = harness();
    h.addTab(1, 'https://docs.test/page');
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    const s = await open(h, e, 3, 'https://docs.test/page', { active: true, openerTabId: 1 });
    expect(h.mocks.tabs.remove).not.toHaveBeenCalled();
    expect(s.bindings.some((b) => b.tabId === 3)).toBe(true);
  });
});
