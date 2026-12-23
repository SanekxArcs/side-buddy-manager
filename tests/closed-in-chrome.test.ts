import { describe, expect, it } from 'vitest';
import { Engine } from '../core/engine';
import { INBOX, type State } from '../core/model';
import { harness } from './helpers';

function setup() {
  const h = harness();
  const e = new Engine(h.api, h.repo);
  const run = async (c: unknown) => (await e.execute(c)) as State;
  const group = (id: number, title: string) =>
    h.groups.push({ id, windowId: 1, title, color: 'green', collapsed: false, shared: false });
  /** The tab closes in Chrome, not through the panel. */
  const close = async (id: number, withWindow = false) => {
    await h.api.tabs.remove(id);
    e.forgetTab(id, withWindow);
    return run({ type: 'reconcile' });
  };
  const has = (s: State, url: string) => s.nodes.some((n) => n.url === url);
  const idOf = (s: State, tabId: number) => s.bindings.find((b) => b.tabId === tabId)!.nodeId;
  return { h, e, run, group, close, has, idOf };
}

describe('tabs an agent closed itself', () => {
  it('leave the panel with their group, although the workspace saves links', async () => {
    const { h, run, group, close } = setup();
    h.addTab(9, 'https://mine.test');
    group(7, '⌛ Claude');
    h.addTab(1, 'https://a.test', 1, 7);
    h.addTab(2, 'https://b.test', 1, 7);
    await run({ type: 'read' });
    let s = await close(1);
    expect(s.nodes.filter((n) => n.type === 'tab').map((n) => n.url)).toEqual([
      'https://mine.test',
      'https://b.test',
    ]);
    s = await close(2);
    expect(s.nodes.some((n) => n.type === 'folder')).toBe(false);
    expect(s.trash!.map((x) => x.node.url)).toEqual(['https://b.test', 'https://a.test']);
  });

  it('stay when you saved or marked them, and go back to the folder they were taken from', async () => {
    const { h, run, group, close, has, idOf } = setup();
    h.addTab(9, 'https://mine.test');
    group(5, 'Research');
    h.addTab(1, 'https://a.test', 1, 5);
    h.addTab(2, 'https://b.test', 1, 5);
    group(7, '⌛ Claude');
    h.addTab(3, 'https://saved.test', 1, 7);
    h.addTab(4, 'https://noted.test', 1, 7);
    let s = await run({ type: 'read' });
    const research = s.nodes.find((n) => n.title === 'Research')!.id;
    await run({ type: 'savePlace', id: idOf(s, 3) });
    await run({ type: 'edit', id: idOf(s, 4), notes: 'Read this' });
    h.tabs.find((t) => t.id === 2)!.groupId = 7;
    s = await run({ type: 'reconcile' });
    expect(s.nodes.find((n) => n.url === 'https://b.test')!.borrowedFrom).toBeDefined();
    await close(3);
    await close(4);
    s = await close(2);
    expect(has(s, 'https://saved.test')).toBe(true);
    expect(has(s, 'https://noted.test')).toBe(true);
    expect(s.nodes.find((n) => n.url === 'https://b.test')!.parentId).toBe(research);
  });
});

describe('Tabs closed in Chrome setting', () => {
  it('keeps the link by default', async () => {
    const { h, run, close } = setup();
    h.addTab(9, 'https://mine.test');
    h.addTab(1, 'https://a.test');
    await run({ type: 'read' });
    const s = await close(1);
    expect(s.nodes.find((n) => n.url === 'https://a.test')!.home).toMatchObject({ auto: true });
  });

  it.each(['unsaved', 'all'] as const)(
    '%s removes a plain tab, also one kept earlier',
    async (mode) => {
      const { h, run, close, has } = setup();
      h.addTab(9, 'https://mine.test');
      h.addTab(1, 'https://a.test');
      h.addTab(2, 'https://saved.test');
      h.addTab(3, 'https://pin.test', 1, -1, true);
      let s = await run({ type: 'read' });
      const at = (url: string) => s.nodes.find((n) => n.url === url)!.id;
      await run({ type: 'savePlace', id: at('https://saved.test') });
      await close(1);
      s = await run({ type: 'preferences', closedInChrome: mode });
      // Reopened from the link Chrome's close left behind, then closed again.
      s = await run({ type: 'open', id: at('https://a.test') });
      const reopened = s.bindings.find((b) => b.nodeId === at('https://a.test'))!.tabId;
      await close(reopened);
      await close(2);
      s = await close(3);
      expect(has(s, 'https://a.test')).toBe(false);
      expect(has(s, 'https://saved.test')).toBe(mode === 'unsaved');
      expect(has(s, 'https://pin.test')).toBe(true);
      expect(s.trash![mode === 'all' ? 1 : 0]!.node.url).toBe('https://a.test');
    },
  );

  it('keeps tabs that close with their window or with Chrome', async () => {
    const { h, run, close, has } = setup();
    h.addTab(9, 'https://mine.test');
    h.addTab(8, 'https://other.test');
    h.addTab(1, 'https://window.test', 2);
    await run({ type: 'preferences', closedInChrome: 'all' });
    expect(has(await close(1), 'https://window.test')).toBe(true);
    // Chrome reports the window closing while other tabs of it are still listed.
    expect(has(await close(8, true), 'https://other.test')).toBe(true);

    h.session.sessionId = 'next browser session';
    h.tabs.splice(0);
    const s = (await new Engine(h.api, h.repo).execute({ type: 'read' })) as State;
    expect(has(s, 'https://mine.test')).toBe(true);
  });
});

describe('clearing the Agents list', () => {
  it('drops links left from closed tabs, keeps marked ones, and can be undone', async () => {
    const { h, run, group, close, has, idOf } = setup();
    h.addTab(9, 'https://mine.test');
    group(7, '✅ Claude');
    h.addTab(1, 'https://left.test', 1, 7);
    h.addTab(2, 'https://live.test', 1, 7);
    group(8, '✅ Kept');
    h.addTab(3, 'https://noted.test', 1, 8);
    let s = await run({ type: 'read' });
    // A saved link without a mark, as earlier versions left behind.
    await run({ type: 'savePlace', id: idOf(s, 1) });
    await run({ type: 'edit', id: idOf(s, 3), notes: 'Keep' });
    await close(1);
    s = await close(3);
    expect(has(s, 'https://left.test')).toBe(true);
    s = await run({ type: 'closeAgentGroups', id: INBOX });
    expect(s.nodes.filter((n) => n.type !== 'workspace').map((n) => n.url ?? n.title)).toEqual([
      'https://mine.test',
      'https://noted.test',
      '✅ Kept',
    ]);
    s = await run({ type: 'undo' });
    expect(has(s, 'https://left.test')).toBe(true);
  });

  it('removes the emptied group together with its last saved link', async () => {
    const { h, run, group, close, idOf } = setup();
    h.addTab(9, 'https://mine.test');
    group(7, '⌛ Claude');
    h.addTab(1, 'https://a.test', 1, 7);
    let s = await run({ type: 'read' });
    const id = idOf(s, 1);
    await run({ type: 'savePlace', id });
    await close(1);
    s = await run({ type: 'closeRemove', id });
    expect(s.nodes.some((n) => n.type === 'folder')).toBe(false);
  });
});
