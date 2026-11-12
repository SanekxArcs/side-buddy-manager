import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { Engine } from '../core/engine';
import { nodeSchema, parseBackup } from '../core/backup';
import { fullBackupSchema, portableLibrary } from '../core/full-backup-format';
import { INBOX, initialState, makeNode, type State, type TreeNode } from '../core/model';
import { harness } from './helpers';

// Compile-time guard: every TreeNode field must be listed in the strict backup schema.
type Missing = Exclude<keyof TreeNode, keyof z.infer<typeof nodeSchema>>;
const noneMissing: [Missing] extends [never] ? true : false = true;

describe('backup node schema', () => {
  it('accepts a node with every TreeNode field set', () => {
    expect(noneMissing).toBe(true);
    const sample = {
      id: 'n',
      parentId: INBOX,
      type: 'tab',
      title: 'Title',
      position: 0,
      pinOrder: 1,
      pinTile: { x: 0, y: 0, w: 1, h: 1 },
      pinGrid: { columns: 4, rows: 2, keepAspect: true },
      expanded: true,
      color: 'blue',
      nativeEnabled: false,
      importedGroup: false,
      closePolicy: 'save',
      url: 'https://a.test/',
      pageTitle: 'Page',
      customTitle: 'Custom',
      home: { url: 'https://a.test/', title: 'Home', pinned: false, at: 1, allowTemporary: true },
      icon: '⭐',
      status: 'Work',
      colorByStatus: false,
      notes: 'Notes',
      favorite: true,
      essential: false,
      keepOpen: true,
      keepAwake: false,
      archived: false,
      agentGroup: true,
      borrowedFrom: { parentId: INBOX, beforeId: 'b' },
      autoRouteDisabled: false,
      placedIn: INBOX,
      lastAccessed: 1,
      openedFrom: 'o',
      pinSource: 'p',
      pinnedFolder: false,
      reviewedAt: 1,
      pending: false,
      updatedAt: 1,
    } satisfies Required<TreeNode>;
    expect(nodeSchema.safeParse(sample).success).toBe(true);
  });

  it('exports and imports a folder marked as an agent group', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'folder', title: 'Agents' })) as State;
    const folder = s.nodes.find((n) => n.title === 'Agents')!;
    await e.execute({ type: 'edit', id: folder.id, agentGroup: true });
    const text = (await e.execute({ type: 'export' })) as string;
    expect(parseBackup(text).find((n) => n.title === 'Agents')?.agentGroup).toBe(true);
    s = (await e.execute({ type: 'import', text })) as State;
    expect(s.nodes.filter((n) => n.title === 'Agents')).toHaveLength(2);
  });
});

describe('long addresses and titles from Chrome', () => {
  it('backs up and imports alongside a tab whose URL is longer than 32 KB', async () => {
    const h = harness();
    const long = 'https://app.diagrams.net/#R' + 'x'.repeat(40000);
    h.addTab(1, long);
    const e = new Engine(h.api, h.repo);
    await e.execute({ type: 'read' });
    const text = (await e.execute({ type: 'export' })) as string;
    expect(parseBackup(text).some((n) => n.url === long)).toBe(true);
    await expect(
      e.execute({ type: 'import', text: '{"version":1,"nodes":[]}' }),
    ).resolves.toBeTruthy();
  });

  it('caps Chrome group titles at the schema limit on create and rename', async () => {
    const h = harness();
    h.groups.push({
      id: 900,
      windowId: 1,
      title: 'g'.repeat(600),
      color: 'blue',
      collapsed: false,
      shared: false,
    } as chrome.tabGroups.TabGroup);
    h.addTab(1, 'https://a.test/', 1, 900);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const folderOf = (st: State) => st.nodes.find((n) => n.id === st.mappings[0]!.folderId)!;
    expect(folderOf(s).title.length).toBeLessThanOrEqual(500);
    await expect(e.execute({ type: 'export' })).resolves.toBeTypeOf('string');
    h.groups[0]!.title = 'r'.repeat(700);
    s = (await e.execute({ type: 'reconcile' })) as State;
    expect(folderOf(s).title).toBe('r'.repeat(500));
    await expect(e.execute({ type: 'export' })).resolves.toBeTypeOf('string');
  });
});

describe('titles longer than the backup schema allows', () => {
  it('caps a title taken from a long URL when Chrome reports no page title', async () => {
    const h = harness();
    const url = 'https://login.test/sso?x=' + 'a'.repeat(800);
    h.addTab(1, url).title = '';
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'read' })) as State;
    const tab = s.nodes.find((n) => n.url === url)!;
    expect(tab.title.length).toBeLessThanOrEqual(500);
    await expect(e.execute({ type: 'export' })).resolves.toBeTypeOf('string');
    s = (await e.execute({ type: 'savePlace', id: tab.id })) as State;
    const saved = s.nodes.find((n) => n.id === tab.id)!;
    expect(saved.home?.title.length).toBeLessThanOrEqual(500);
    await expect(e.execute({ type: 'export' })).resolves.toBeTypeOf('string');
  });

  it('heals stored titles, custom titles and home titles on load', async () => {
    const long = 't'.repeat(800);
    const seed = initialState();
    const longNode = (url: string): TreeNode => ({
      ...makeNode('tab', long, INBOX, seed.nodes.length),
      url,
      customTitle: long,
      home: { url, title: long, pinned: false, at: 1 },
    });
    seed.nodes.push(longNode('https://a.test/'));
    // Recently removed and saved copies are exported too, so they must be healed as well.
    seed.trash = [{ id: 'trash-1', at: Date.now(), node: longNode('https://trash.test/') }];
    seed.snapshots = [
      {
        id: 'snap-1',
        title: long,
        at: Date.now(),
        nodes: [longNode('https://snap.test/')],
        rules: [],
      },
    ];
    const h = harness(seed);
    const e = new Engine(h.api, h.repo);
    const s = (await e.execute({ type: 'read' })) as State;
    const n = s.nodes.find((x) => x.url === 'https://a.test/')!;
    expect(n.title.length).toBeLessThanOrEqual(500);
    expect(n.customTitle!.length).toBeLessThanOrEqual(500);
    expect(n.home!.title.length).toBeLessThanOrEqual(500);
    expect(s.snapshots![0]!.title.length).toBeLessThanOrEqual(500);
    expect(fullBackupSchema.shape.library.safeParse(portableLibrary(s)).success).toBe(true);
    await expect(e.execute({ type: 'export' })).resolves.toBeTypeOf('string');
    await e.execute({ type: 'restoreTrash', id: 'trash-1' });
    await expect(e.execute({ type: 'export' })).resolves.toBeTypeOf('string');
  });
});

describe('import cross-references', () => {
  it('points openedFrom and pinSource at the imported copies and drops dangling ones', async () => {
    const h = harness();
    const e = new Engine(h.api, h.repo);
    const base = {
      parentId: 'W',
      position: 0,
      expanded: true,
      color: 'blue',
      nativeEnabled: false,
      closePolicy: 'save',
      updatedAt: 1,
    };
    const text = JSON.stringify({
      version: 1,
      nodes: [
        { ...base, id: 'W', parentId: null, type: 'workspace', title: 'W' },
        { ...base, id: 'A', type: 'tab', title: 'A', url: 'https://a.test/' },
        { ...base, id: 'B', type: 'tab', title: 'B', url: 'https://b.test/', openedFrom: 'A' },
        { ...base, id: 'P', type: 'folder', title: 'P', pinSource: 'A', placedIn: 'P2' },
        { ...base, id: 'P2', type: 'folder', title: 'P2' },
        {
          ...base,
          id: 'C',
          type: 'tab',
          title: 'C',
          url: 'https://c.test/',
          openedFrom: 'missing',
        },
        { ...base, id: 'D', type: 'tab', title: 'D', url: 'https://d.test/', placedIn: 'P2' },
      ],
    });
    const s = (await e.execute({ type: 'import', text })) as State;
    const by = (title: string) => s.nodes.find((n) => n.title === title)!;
    expect(by('A').id).not.toBe('A');
    expect(by('B').openedFrom).toBe(by('A').id);
    expect(by('P').pinSource).toBe(by('A').id);
    expect(by('P').placedIn).toBe(by('P2').id);
    expect(by('D').placedIn).toBe(by('P2').id);
    expect('openedFrom' in by('C')).toBe(false);
  });
});
