import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';
import { groupingInput, groupingScope, proposeGroups, validatePlan } from '../core/ai';
import { initialState, INBOX, makeNode, type State } from '../core/model';
import { previewRules, routingFingerprint, ruleDestination } from '../core/rules';
import { Engine } from '../core/engine';
import { harness } from './helpers';
import { messages } from '../lib/locales';
import { errorText, readLanguage, setLanguage, t } from '../lib/i18n';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function fixture() {
  const s = initialState(),
    project = makeNode('workspace', 'Chosen project', null),
    folder = makeNode('folder', 'Destination', project.id),
    privateFolder = makeNode('folder', 'Secret folder', INBOX),
    chosen = { ...makeNode('tab', 'Chosen title', project.id), url: 'https://chosen.test/path' },
    excluded = {
      ...makeNode('tab', 'Excluded title', folder.id),
      url: 'https://excluded.test/private',
    },
    secret = {
      ...makeNode('tab', 'Secret title', privateFolder.id),
      url: 'https://secret.test/private',
    };
  s.nodes.push(project, folder, privateFolder, chosen, excluded, secret);
  for (const [index, n] of [chosen, excluded, secret].entries())
    s.bindings.push({
      nodeId: n.id,
      tabId: index + 1,
      windowId: index + 1,
      groupId: -1,
      index,
      pinned: false,
    });
  return { s, project, folder, chosen, excluded, secret, privateFolder };
}
describe('scope is applied before AI transport and proposal validation', () => {
  it('sends only selected tabs and folders in explicitly allowed workspaces', async () => {
    const { s, chosen, project, folder } = fixture();
    const fetcher = vi.fn(async (_url, options) => {
      const prompt = JSON.parse(options.body).contents[0].parts[0].text as string;
      expect(prompt).toContain(chosen.url);
      expect(prompt).toContain(folder.title);
      expect(prompt).not.toMatch(
        /secret\.test|Secret folder|Secret title|excluded\.test|Excluded title/,
      );
      return new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: 'STOP',
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      groups: [
                        {
                          title: 'Group',
                          folderId: folder.id,
                          parentId: project.id,
                          tabIds: [chosen.id],
                          reason: 'Relevant',
                          rules: [],
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      );
    });
    vi.stubGlobal('fetch', fetcher);
    const plan = await proposeGroups(
      s,
      { apiKey: 'fixture-key', model: 'fixture' },
      false,
      [chosen.id],
      [project.id],
    );
    expect(plan.tabCount).toBe(1);
    expect(Object.keys(plan.fingerprints)).toEqual([chosen.id]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('rejects closed, duplicated and mismatched selections before sending', async () => {
    const { s, chosen, project } = fixture();
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    for (const ids of [[], [chosen.id, chosen.id], ['missing']])
      await expect(
        proposeGroups(s, { apiKey: 'fixture', model: 'fixture' }, false, ids, [project.id]),
      ).rejects.toThrow();
    expect(() => groupingScope(s, [chosen.id], [INBOX])).toThrow(/workspace scope/);
    expect(() => groupingScope(s, [chosen.id], [project.id, project.id])).toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('rejects provider suggestions for unsent tabs or destinations', () => {
    const { s, chosen, secret, project, privateFolder } = fixture();
    const scoped = groupingScope(s, [chosen.id], [project.id]);
    const group = {
      title: 'Group',
      folderId: null,
      parentId: project.id,
      tabIds: [secret.id],
      reason: '',
      rules: [],
    };
    // An unsent tab is never moved; with nothing else left there is no usable group.
    expect(() => validatePlan({ groups: [group] }, scoped)).toThrow(/usable groups/);
    // A destination outside the scope is never used, even if its title matches.
    const plan = validatePlan(
      {
        groups: [
          { ...group, tabIds: [chosen.id], folderId: privateFolder.id, title: privateFolder.title },
        ],
      },
      scoped,
    );
    expect(plan.groups[0]).toMatchObject({ folderId: null, parentId: project.id });
    expect(plan.groups[0]!.tabIds).toEqual([chosen.id]);
    expect(groupingInput(groupingScope(s, [chosen.id])).folders.map((n) => n.id)).toEqual([
      project.id,
    ]);
  });
});

describe('routing review', () => {
  it('explains the actual winner, conflicts and protected tabs without mutating the tree', () => {
    const { s, chosen, folder, excluded } = fixture();
    excluded.url = chosen.url;
    excluded.autoRouteDisabled = true;
    const low = {
      id: 'z',
      folderId: folder.id,
      kind: 'domain' as const,
      pattern: 'chosen.test',
      enabled: true,
      priority: 10,
    };
    const high = { ...low, id: 'b', kind: 'url' as const, pattern: '/path', priority: 0 };
    const tie = { ...high, id: 'a' };
    s.rules = [low, high, tie];
    const before = structuredClone(s),
      rows = previewRules(s);
    const row = rows.find((r) => r.node.id === chosen.id)!;
    expect(row.matches.map((r) => r.id)).toEqual(['a', 'b', 'z']);
    expect(row.winner.id).toBe('a');
    expect(row.moves).toBe(true);
    expect(ruleDestination(s, chosen)).toBe(row.winner.folderId);
    expect(rows.find((r) => r.node.id === excluded.id)).toMatchObject({
      protected: true,
      moves: false,
    });
    chosen.home = { url: chosen.url!, title: chosen.title, at: Date.now(), pinned: false };
    expect(previewRules(s).find((r) => r.node.id === chosen.id)?.protected).toBe(true);
    delete chosen.home;
    expect(s).toEqual(before);
  });
  it('rejects a stale preview after a browser URL change, then accepts a fresh review', async () => {
    const h = harness();
    h.addTab(1, 'https://routing.test/first');
    const e = new Engine(h.api, h.repo);
    let s = (await e.execute({
      type: 'create',
      kind: 'folder',
      title: 'Target',
      parentId: INBOX,
    })) as State;
    const folder = s.nodes.find((n) => n.title === 'Target')!;
    const rule = {
      id: 'review-rule',
      folderId: folder.id,
      kind: 'domain',
      pattern: 'routing.test',
      enabled: true,
      priority: 0,
    };
    const fingerprint = routingFingerprint(s);
    h.tabs[0]!.url = 'https://routing.test/changed';
    e.invalidate();
    await expect(
      e.execute({ type: 'ruleUpsert', rule, expectedRouting: fingerprint }),
    ).rejects.toThrow(/since this preview/);
    s = (await e.execute({ type: 'read' })) as State;
    expect(s.rules).toEqual([]);
    expect(s.history?.some((h) => h.title === 'ruleUpsert')).toBeFalsy();
    s = (await e.execute({
      type: 'ruleUpsert',
      rule,
      expectedRouting: routingFingerprint(s),
    })) as State;
    expect(s.nodes.find((n) => n.url === h.tabs[0]!.url)?.parentId).toBe(folder.id);
  });
});

describe('explicit UI localization', () => {
  it('covers every static translation call in the UI, with matching parameters', () => {
    const files = readdirSync('components')
      .filter((f) => f.endsWith('.tsx'))
      .map((f) => 'components/' + f);
    files.push(
      'components/ui/dialog.tsx',
      'entrypoints/palette/main.tsx',
      'components/bookmarks/SiteCheckPage.tsx',
      'lib/bookmarks/site-check.ts',
    );
    const missing = new Set<string>();
    const strict = new Set(['components/bookmarks/SiteCheckPage.tsx', 'lib/bookmarks/site-check.ts']);
    const dynamic: string[] = [];
    for (const file of files) {
      const sf = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      const visit = (n: ts.Node) => {
        if (
          ts.isCallExpression(n) &&
          n.expression.getText(sf) === 't' &&
          n.arguments[0] &&
          (ts.isStringLiteral(n.arguments[0]) || ts.isNoSubstitutionTemplateLiteral(n.arguments[0]))
        ) {
          const key = n.arguments[0].text.trim();
          if (!messages[key]) missing.add(key);
        }
        if (
          ts.isCallExpression(n) &&
          n.expression.getText(sf) === 't' &&
          n.arguments[0] &&
          !ts.isStringLiteral(n.arguments[0]) &&
          !ts.isNoSubstitutionTemplateLiteral(n.arguments[0]) &&
          strict.has(file.replace(/\\/g, '/'))
        )
          dynamic.push(`${file}: ${n.getText(sf)}`);
        ts.forEachChild(n, visit);
      };
      visit(sf);
    }
    expect([...missing]).toEqual([]);
    expect(dynamic).toEqual([]);
    for (const [key, values] of Object.entries(messages))
      for (const value of values)
        expect(value.match(/\{\d+\}/g) ?? []).toEqual(key.match(/\{\d+\}/g) ?? []);
  });
  it('preserves user content and whitespace, translates errors and defaults safely', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    expect(readLanguage()).toBe('en');
    setLanguage('uk');
    expect(t('__proto__')).toBe('__proto__');
    expect(errorText('constructor')).toBe('constructor');
    expect(t('Select {0}', ['Folder <script>'])).toBe('Вибрати Folder <script>');
    expect(t('{0} saved', [3])).toBe('3 збережених');
    expect(errorText('Error: Gemini request failed (429). No changes were made.')).toBe(
      'Запит Gemini завершився помилкою (429). Змін не внесено.',
    );
    setLanguage('pl');
    expect(t('Settings')).toBe('Ustawienia');
    storage.set('nested-language', 'unknown');
    expect(readLanguage()).toBe('en');
  });
});
