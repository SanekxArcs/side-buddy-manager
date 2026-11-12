import { describe, expect, it } from 'vitest';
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
