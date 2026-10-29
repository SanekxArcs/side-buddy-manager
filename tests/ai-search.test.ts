import { describe, it, expect, vi } from 'vitest';
import { initialState, INBOX, makeNode, type State } from '../core/model';
import { rankSearch, highlight, bookmarkItems, type SearchItem } from '../core/search';
import { validatePlan, applyPlan, generateJSON, proposeGroups } from '../core/ai';
import { harness } from './helpers';
import { Engine } from '../core/engine';
function seed() {
  const s = initialState();
  const f = makeNode('folder', 'Existing', INBOX);
  s.nodes.push(f);
  for (let i = 0; i < 3; i++) {
    const n = {
      ...makeNode('tab', `Tab ${i}`, INBOX, i),
      url: `https://${i === 0 ? 'design' : 'video'}.test/${i}`,
    };
    s.nodes.push(n);
    s.bindings.push({
      nodeId: n.id,
      tabId: i + 1,
      windowId: i === 0 ? 1 : 2,
      groupId: -1,
      index: i,
      pinned: i === 0,
    });
  }
  return s;
}
function raw(s: State) {
  const tabs = s.nodes.filter((n) => n.type === 'tab');
  return {
    groups: [
      {
        title: 'Existing',
        folderId: s.nodes.find((n) => n.type === 'folder')!.id,
        parentId: INBOX,
        tabIds: [tabs[0]!.id],
        reason: 'Design project',
        rules: [],
      },
      {
        title: 'Video',
        folderId: null,
        parentId: INBOX,
        tabIds: tabs.slice(1).map((n) => n.id),
        reason: 'Video resources',
        rules: [{ kind: 'domain', pattern: 'video.test' }],
      },
    ],
  };
}
describe('AI grouping validation and application', () => {
  it('validates proposals without mutating the tree and drops foreign or duplicate tabs', () => {
    const s = seed(),
      before = structuredClone(s);
    const p = validatePlan(raw(s), s);
    expect(s).toEqual(before);
    expect(p.tabCount).toBe(3);
    const tabs = s.nodes.filter((n) => n.type === 'tab');
    const bad = raw(s);
    bad.groups[1]!.tabIds.push(bad.groups[0]!.tabIds[0]!, 'invented');
    const repaired = validatePlan(bad, s);
    expect(repaired.groups.map((g) => g.tabIds)).toEqual([
      [tabs[0]!.id],
      tabs.slice(1).map((n) => n.id),
    ]);
    bad.groups[0]!.tabIds = ['invented'];
    expect(validatePlan(bad, s).groups.map((g) => g.title)).toEqual(['Video']);
    for (const g of bad.groups) g.tabIds = ['invented'];
    expect(() => validatePlan(bad, s)).toThrow(/usable groups/i);
  });
  it('repairs garbled folder and parent references and rejects malformed replies', () => {
    const s = seed();
    const existing = s.nodes.find((n) => n.type === 'folder')!;
    const reply = raw(s);
    reply.groups[0]!.folderId = 'fake';
    // Same title under the parent: the reply meant the existing folder.
    expect(validatePlan(reply, s).groups[0]!.folderId).toBe(existing.id);
    reply.groups[0]!.title = 'Brand new';
    expect(validatePlan(reply, s).groups[0]).toMatchObject({ folderId: null, parentId: INBOX });
    reply.groups[0]!.folderId = INBOX;
    expect(validatePlan(reply, s).groups[0]).toMatchObject({ folderId: null, parentId: INBOX });
    reply.groups[0]!.folderId = existing.id;
    reply.groups[0]!.parentId = 'fake';
    expect(validatePlan(reply, s).groups[0]).toMatchObject({
      folderId: existing.id,
      parentId: INBOX,
    });
    reply.groups[0]!.folderId = null;
    expect(validatePlan(reply, s).groups[0]!.parentId).toBe(INBOX);
    expect(() => validatePlan({ groups: 'invalid' }, s)).toThrow(/invalid grouping/i);
  });
  it('sends short labels instead of IDs and maps the reply back', async () => {
    const s = seed();
    const existing = s.nodes.find((n) => n.type === 'folder')!;
    const tabs = s.nodes.filter((n) => n.type === 'tab');
    let prompt = '';
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      prompt = JSON.parse(String(init.body)).contents[0].parts[0].text;
      const data = JSON.parse(prompt.slice(prompt.lastIndexOf('DATA:') + 5));
      const folder = data.folders.find((f: { title: string }) => f.title === 'Existing');
      const reply = {
        groups: [
          {
            title: 'Existing',
            folderId: folder.id,
            parentId: folder.parentId,
            tabIds: data.tabs.map((t: { id: string }) => t.id),
            reason: 'All',
            rules: [],
          },
        ],
      };
      return new Response(
        JSON.stringify({
          candidates: [
            { finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(reply) }] } },
          ],
        }),
      );
    });
    try {
      const plan = await proposeGroups(s, { apiKey: 'k', model: 'm' }, false);
      for (const n of [existing, ...tabs]) expect(prompt).not.toContain(n.id);
      expect(prompt).toContain('"t1"');
      expect(plan.groups[0]).toMatchObject({
        folderId: existing.id,
        parentId: INBOX,
        tabIds: tabs.map((n) => n.id),
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('reuses existing groups, creates new ones, preserves saved homes and pins, and creates rules only when enabled', () => {
    const s = seed();
    const first = s.nodes.find((n) => n.type === 'tab')!;
    first.home = { url: 'https://design.test/home', title: 'Home', pinned: true, at: 1 };
    const p = validatePlan(raw(s), s);
    const a = structuredClone(s);
    const report = applyPlan(
      a,
      p,
      p.groups.map((g) => g.id),
      false,
      true,
    );
    expect(report).toEqual({ moved: 3, skipped: 0, folders: 1, rules: 0 });
    expect(a.nodes.find((n) => n.id === first.id)?.home).toEqual(first.home);
    expect(a.bindings[0]?.pinned).toBe(true);
    expect(a.nodes.find((n) => n.title === 'Video')?.nativeEnabled).toBe(true);
    const b = structuredClone(s);
    expect(
      applyPlan(
        b,
        p,
        p.groups.map((g) => g.id),
        true,
        true,
      ).rules,
    ).toBe(1);
    expect(b.rules?.[0]?.pattern).toBe('video.test');
  });
  it('skips tabs that closed, navigated or moved after analysis and rejects expired proposals', () => {
    const s = seed();
    const p = validatePlan(raw(s), s);
    const ids = s.nodes.filter((n) => n.type === 'tab').map((n) => n.id);
    s.nodes.find((n) => n.id === ids[0])!.url = 'https://design.test/changed';
    s.bindings = s.bindings.filter((b) => b.nodeId !== ids[1]);
    s.nodes.find((n) => n.id === ids[2])!.parentId = s.nodes.find((n) => n.type === 'folder')!.id;
    const r = applyPlan(
      s,
      p,
      p.groups.map((g) => g.id),
      true,
      true,
    );
    expect(r).toEqual({ moved: 0, skipped: 3, folders: 0, rules: 0 });
    expect(() => applyPlan(s, { ...p, at: Date.now() - 21 * 60000 }, [], true, true)).toThrow(
      /expired/i,
    );
  });
  it('does not change anything when a selected destination disappeared', () => {
    const s = seed();
    const p = validatePlan(raw(s), s);
    s.nodes = s.nodes.filter((n) => n.type !== 'folder');
    const before = structuredClone(s);
    expect(() =>
      applyPlan(
        s,
        p,
        p.groups.map((g) => g.id),
        true,
        true,
      ),
    ).toThrow(/removed/i);
    expect(s).toEqual(before);
  });
  it('drops broad rule suggestions that would capture tabs belonging in other groups', () => {
    const s = seed();
    const data = raw(s);
    data.groups[0]!.rules = [{ kind: 'url', pattern: '.test' }] as never;
    const p = validatePlan(data, s);
    expect(p.groups[0]!.rules).toEqual([]);
  });
  it('projects an AI batch into real engine mappings and supports tree undo', async () => {
    const h = harness();
    h.addTab(1, 'https://design.test/0');
    h.addTab(2, 'https://video.test/1', 2);
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({ type: 'create', kind: 'folder', title: 'Existing' })) as State;
    const plan = validatePlan(raw(s), s);
    s = (await e.execute({
      type: 'aiApply',
      plan,
      groupIds: plan.groups.map((g) => g.id),
      createRules: true,
      nativeGroups: true,
    })) as State;
    expect(s.lastAIReport?.moved).toBe(2);
    expect(s.mappings).toHaveLength(2);
    s = (await e.execute({ type: 'undo' })) as State;
    expect(s.nodes.some((n) => n.title === 'Video')).toBe(false);
    expect(h.tabs).toHaveLength(2);
  });
});
describe('ranked library search', () => {
  const item = (id: string, title: string, url = '', path = ''): SearchItem => ({
    id,
    title,
    url,
    path,
    kind: 'tab',
  });
  it('ranks title prefixes and words above URL/path matches and requires every term', () => {
    const items = [
      item('url', 'Other', 'https://site.test/design'),
      item('title', 'Design project'),
      item('word', 'Client design'),
      item('path', 'Other', '', 'Design / Notes'),
    ];
    expect(rankSearch('design', items).map((n) => n.id)).toEqual(['title', 'word', 'url', 'path']);
    expect(rankSearch('client design', items).map((n) => n.id)).toEqual(['word']);
  });
  it('supports accents, Ukrainian text, typo tolerance and source filters', () => {
    const items = [
      item('a', 'Résumé'),
      item('b', 'Knowledge library'),
      { ...item('c', 'Проєкт клієнта'), kind: 'bookmark' as const },
      { ...item('d', 'Saved home'), homeUrl: 'https://a.test' },
    ];
    expect(rankSearch('resume', items)[0]?.id).toBe('a');
    expect(rankSearch('knowldge', items)[0]?.id).toBe('b');
    expect(rankSearch('клієнта', items, 'bookmarks')[0]?.id).toBe('c');
    expect(rankSearch('', items, 'saved').map((n) => n.id)).toEqual(['d']);
  });
  it('puts matching folders and workspaces before links, then browser bookmarks', () => {
    const items: SearchItem[] = [
      { ...item('bookmark', 'Project'), kind: 'bookmark', favorite: true, at: 100 },
      { ...item('link', 'Project'), favorite: true, at: 90 },
      { ...item('folder', 'Client project'), kind: 'folder', at: 1 },
      { ...item('workspace', 'Project'), kind: 'workspace', at: 2 },
      { ...item('unrelated', 'Other folder'), kind: 'folder' },
    ];
    expect(rankSearch('project', items).map((n) => n.id)).toEqual([
      'workspace',
      'folder',
      'link',
      'bookmark',
    ]);
    expect(rankSearch('project', items, 'all', 1)[0]?.id).toBe('workspace');
    expect(rankSearch('project', items, 'tabs').map((n) => n.id)).toEqual(['link']);
    expect(rankSearch('project', items, 'bookmarks').map((n) => n.id)).toEqual(['bookmark']);
    expect(rankSearch('', items)[0]?.id).toBe('bookmark');
  });
  it('searches English names, URLs and paths typed on Ukrainian keyboard keys', () => {
    const items: SearchItem[] = [
      { ...item('folder', 'Project dashboard'), kind: 'folder' },
      item('url', 'Other', 'https://project.test'),
      item('path', 'Notes', '', 'Project / Docs'),
      item('keys', "qwertyuiop[]asdfghjkl;'zxcvbnm,.\\"),
      item('not-a-match', 'Unrelated'),
    ];
    for (const query of ['зкщоусе', 'ЗКЩОУСЕ', 'proоусе']) {
      expect(rankSearch(query, items).map((n) => n.id)).toEqual(['folder', 'url', 'path']);
    }
    expect(rankSearch('зкщоусе вфірищфкв', items).map((n) => n.id)).toEqual(['folder']);
    expect(rankSearch('йцукенгшщзхїфівапролджєячсмитьбюґ', items)[0]?.id).toBe('keys');
    expect(rankSearch('зкщоусе missing', items)).toEqual([]);
    expect(highlight('Project dashboard', 'ЗКЩОУСЕ')).toContainEqual({
      text: 'Project',
      match: true,
    });
  });
  it('highlights literal punctuation safely and indexes nested Chrome bookmarks', () => {
    expect(highlight('Résumé', 'résumé')).toContainEqual({ text: 'Résumé', match: true });
    expect(highlight('Café', 'cafe')).toEqual([{ text: 'Café', match: true }]);
    expect(highlight('Visit the Café today', 'cafe')).toEqual([
      { text: 'Visit the ', match: false },
      { text: 'Café', match: true },
      { text: ' today', match: false },
    ]);
    expect(highlight('Café menu', 'café')).toEqual([
      { text: 'Café', match: true },
      { text: ' menu', match: false },
    ]);
    expect(highlight('React [docs]', '[docs]')).toContainEqual({ text: '[docs]', match: true });
    const items = bookmarkItems([
      {
        id: '1',
        syncing: false,
        title: 'Bar',
        children: [
          {
            id: '2',
            syncing: false,
            title: 'Client',
            children: [{ id: '3', syncing: false, title: 'Docs', url: 'https://a.test' }],
          },
        ],
      },
    ]);
    expect(items[0]?.path).toBe('Bar / Client');
  });
});
describe('Gemini structured client', () => {
  it('sends JSON schema requests without logging keys and accepts only completed JSON', async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"groups":[]}' }] } }],
          }),
        ),
    ) as unknown as typeof fetch;
    expect(
      await generateJSON(
        { apiKey: 'test-only', model: 'test-model' },
        'prompt',
        { type: 'object' },
        fetcher,
      ),
    ).toEqual({ groups: [] });
    const options = (fetcher as ReturnType<typeof vi.fn>).mock.calls[0]![1];
    expect(JSON.parse(options.body).generationConfig.responseMimeType).toBe('application/json');
  });
  it('surfaces quota, malformed JSON and truncated responses without applying changes', async () => {
    await expect(
      generateJSON(
        { apiKey: 'test', model: 'test' },
        '',
        {},
        async () => new Response('', { status: 429 }),
      ),
    ).rejects.toThrow(/quota/i);
    for (const reply of [
      { candidates: [{ finishReason: 'MAX_TOKENS' }] },
      { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'bad json' }] } }] },
    ])
      await expect(
        generateJSON(
          { apiKey: 'test', model: 'test' },
          '',
          {},
          async () => new Response(JSON.stringify(reply)),
        ),
      ).rejects.toThrow();
  });
});
