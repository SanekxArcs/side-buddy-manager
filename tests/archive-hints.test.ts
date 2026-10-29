import { describe, it, expect } from 'vitest';
import { Engine } from '../core/engine';
import { archiveSuggestions } from '../core/folder-archive';
import { INBOX, initialState, makeNode, type State, type TreeNode } from '../core/model';
import { harness } from './helpers';

const DAY = 86_400_000;
const now = Date.UTC(2026, 9, 29);

function tree() {
  const s = initialState();
  const folder = (title: string, parentId = INBOX, extra: Partial<TreeNode> = {}) => {
    const n = { ...makeNode('folder', title, parentId, s.nodes.length), updatedAt: now, ...extra };
    s.nodes.push(n);
    return n;
  };
  const tab = (parentId: string, daysAgo: number) => {
    const at = now - daysAgo * DAY;
    const n = {
      ...makeNode('tab', `Tab ${s.nodes.length}`, parentId, s.nodes.length),
      url: `https://t${s.nodes.length}.test/`,
      home: { url: `https://t${s.nodes.length}.test/`, title: 'Tab', pinned: false, at },
      lastAccessed: at,
      updatedAt: at,
    };
    s.nodes.push(n);
    return n;
  };
  return { s, folder, tab };
}
const titles = (s: State) => archiveSuggestions(s, INBOX, now).map((h) => h.n.title);

describe('archive suggestions', () => {
  it('lists folders whose tabs were not used for the configured days', () => {
    const { s, folder, tab } = tree();
    tab(folder('Old').id, 40);
    tab(folder('Fresh').id, 2);
    const mixed = folder('Mixed');
    tab(mixed.id, 50);
    tab(mixed.id, 1);
    folder('Empty');
    expect(archiveSuggestions(s, INBOX, now)).toEqual([
      { n: expect.objectContaining({ title: 'Old' }), idleDays: 40 },
    ]);
    s.archiveAfterDays = 60;
    expect(titles(s)).toEqual([]);
    s.archiveAfterDays = 0;
    expect(titles(s)).toEqual([]);
  });

  it('shows only the topmost stale folder and skips open, favorite and archived ones', () => {
    const { s, folder, tab } = tree();
    const parent = folder('Parent');
    tab(folder('Child', parent.id).id, 45);
    const busy = folder('Busy');
    tab(folder('Stale inside busy', busy.id).id, 45);
    tab(busy.id, 1);
    tab(folder('Favorite', INBOX, { favorite: true }).id, 90);
    tab(folder('Archived', INBOX, { archived: true }).id, 90);
    const open = tab(folder('Open').id, 90);
    s.bindings.push({
      nodeId: open.id,
      tabId: 1,
      windowId: 1,
      groupId: -1,
      index: 0,
      pinned: false,
    });
    // Parent stands for Child; Busy was used yesterday, so only its stale subfolder shows.
    expect(titles(s).sort()).toEqual(['Parent', 'Stale inside busy']);
  });

  it('keeping a folder restarts the clock for it and everything inside', () => {
    const { s, folder, tab } = tree();
    const parent = folder('Parent', INBOX, { reviewedAt: now - 5 * DAY });
    tab(folder('Child', parent.id).id, 45);
    expect(titles(s)).toEqual([]);
    expect(archiveSuggestions(s, INBOX, now + 26 * DAY)[0]).toMatchObject({ idleDays: 31 });
  });
});

describe('archive suggestion commands', () => {
  it('records keep and status answers without undo steps, and saves the day setting', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    let s = (await e.execute({ type: 'statusUpsert', name: 'Paused', color: 'grey' })) as State;
    s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'Old',
      parentId: INBOX,
    })) as State;
    const id = s.nodes.find((n) => n.title === 'Old')!.id;
    const history = s.history!.length;
    s = (await e.execute({ type: 'dismissArchiveHint', id })) as State;
    const kept = s.nodes.find((n) => n.id === id)!.reviewedAt!;
    expect(kept).toBeGreaterThan(0);
    expect(s.history).toHaveLength(history);
    s = (await e.execute({ type: 'edit', id, status: 'Paused' })) as State;
    expect(s.nodes.find((n) => n.id === id)!.reviewedAt).toBeGreaterThanOrEqual(kept);
    await expect(e.execute({ type: 'dismissArchiveHint', id: INBOX })).rejects.toThrow(
      'Choose a folder.',
    );
    s = (await e.execute({ type: 'preferences', archiveAfterDays: 14 })) as State;
    expect(s.archiveAfterDays).toBe(14);
    expect(s.foldersFirst).toBeFalsy();
  });
});
