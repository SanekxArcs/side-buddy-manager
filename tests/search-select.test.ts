import { describe, expect, it } from 'vitest';
import { INBOX, initialState, makeNode } from '../core/model';
import { containerItems, searchItems } from '../lib/container-items';

function fixture() {
  const state = initialState();
  const work = { ...makeNode('workspace', 'Work', null), id: 'work' };
  const zeta = { ...makeNode('folder', 'Zeta', INBOX), id: 'zeta' };
  const alpha = { ...makeNode('folder', 'alpha', 'work'), id: 'alpha' };
  const ten = { ...makeNode('folder', 'Client 10', 'zeta'), id: 'ten' };
  const two = { ...makeNode('folder', 'Client 2', 'zeta'), id: 'two' };
  const deep = { ...makeNode('folder', 'Archive', 'two'), id: 'deep' };
  state.nodes.push(zeta, deep, ten, work, two, alpha);
  return state;
}

describe('project choices', () => {
  it('lists workspaces first, then folders level by level, each level by name', () => {
    const state = fixture();
    const items = containerItems(
      state,
      state.nodes.filter((n) => n.type !== 'tab'),
    );
    expect(items.map((item) => item.name)).toEqual([
      state.nodes.find((n) => n.id === INBOX)!.title,
      'Work',
      'alpha',
      'Zeta',
      'Client 2',
      'Client 10',
      'Archive',
    ]);
    expect(items.at(-1)).toMatchObject({
      id: 'deep',
      hint: expect.stringMatching(/Zeta \/ Client 2$/),
    });
    expect(items.at(-1)!.label).toMatch(/Zeta \/ Client 2 \/ Archive$/);
  });
  it('finds by the first letters, names that start with them first, and by the path', () => {
    const state = fixture();
    const items = containerItems(
      state,
      state.nodes.filter((n) => n.type !== 'tab'),
    );
    // Names that start with the letters first, then what sits under such a folder.
    expect(searchItems(items, 'cl').map((item) => item.name)).toEqual([
      'Client 2',
      'Client 10',
      'Archive',
    ]);
    expect(
      searchItems(items, 'A')
        .map((item) => item.name)
        .slice(0, 2),
    ).toEqual(['alpha', 'Archive']);
    // Words of the path find what sits under it.
    expect(searchItems(items, 'zeta 10').map((item) => item.id)).toEqual(['ten']);
    expect(searchItems(items, 'nothing like this')).toEqual([]);
    expect(searchItems(items, '  ')).toBe(items);
  });
});
