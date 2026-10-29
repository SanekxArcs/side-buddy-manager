import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { children, INBOX, initialState, makeNode, type State } from '../core/model';
import { harness } from './helpers';

const order = (s: State, parentId: string) => children(s, parentId).map((n) => n.title);

describe('folders on top', () => {
  const seed = (foldersFirst = true) => {
    const s = initialState();
    s.foldersFirst = foldersFirst;
    s.nodes.push(
      makeNode('folder', 'B', INBOX, 0),
      { ...makeNode('tab', 'loose', INBOX, 1), url: 'https://loose.test' },
      makeNode('folder', 'A', INBOX, 2),
      makeNode('folder', 'C', INBOX, 3),
    );
    return s;
  };

  it('moves loose tabs below folders and keeps the folder order', async () => {
    const h = harness(seed());
    const e = new Engine(h.api, h.repo);
    const s = (await e.execute({ type: 'read' })) as State;
    expect(order(s, INBOX)).toEqual(['B', 'A', 'C', 'loose']);
  });

  it('leaves the tree alone while the setting is off', async () => {
    const h = harness(seed(false));
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    expect(order(s, INBOX)).toEqual(['B', 'loose', 'A', 'C']);
    s = (await e.execute({ type: 'preferences', foldersFirst: true })) as State;
    expect(s.foldersFirst).toBe(true);
    expect(order(s, INBOX)).toEqual(['B', 'A', 'C', 'loose']);
  });

  it('keeps a tab between folders only when it was dragged there', async () => {
    const h = harness(seed());
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const id = (title: string) => s.nodes.find((n) => n.title === title)!.id;
    s = (await e.execute({
      type: 'move',
      id: id('loose'),
      parentId: INBOX,
      beforeId: id('C'),
    })) as State;
    expect(order(s, INBOX)).toEqual(['B', 'A', 'loose', 'C']);
    s = (await e.execute({ type: 'create', kind: 'folder', title: 'D', parentId: INBOX })) as State;
    h.addTab(1, 'https://new.test');
    e.invalidate();
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(order(s, INBOX)).toEqual(['B', 'A', 'loose', 'C', 'D', 'https://new.test']);
  });

  it('does not keep a tab between folders after it leaves that container', async () => {
    const s0 = seed();
    const sub = makeNode('folder', 'Sub', INBOX, 4);
    s0.nodes.push(sub);
    const h = harness(s0);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const id = (title: string) => s.nodes.find((n) => n.title === title)!.id;
    s = (await e.execute({
      type: 'move',
      id: id('loose'),
      parentId: INBOX,
      beforeId: id('C'),
    })) as State;
    s = (await e.execute({ type: 'move', id: id('loose'), parentId: sub.id })) as State;
    // A drop after the last folder is ordinary; the tab rejoins the tab block.
    s = (await e.execute({
      type: 'move',
      id: id('loose'),
      parentId: INBOX,
    })) as State;
    s = (await e.execute({ type: 'create', kind: 'folder', title: 'D', parentId: INBOX })) as State;
    expect(order(s, INBOX)).toEqual(['B', 'A', 'C', 'Sub', 'D', 'loose']);
  });

  it('sorts folders and tabs as separate blocks', async () => {
    const h = harness(seed());
    const e = new Engine(h.api, h.repo);
    await e.execute({
      type: 'create',
      kind: 'tab',
      title: 'aaa',
      url: 'https://a.test',
      parentId: INBOX,
    });
    const s = (await e.execute({ type: 'sort', id: INBOX, by: 'title' })) as State;
    expect(order(s, INBOX)).toEqual(['A', 'B', 'C', 'aaa', 'loose']);
  });
});
