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
import { themes } from '../core/themes';
import { ALL_LINKS, UNGROUPED, UNMATCHED } from '../core/activity';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Every file below `dir`, with forward slashes. */
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`],
  );
}
/** Keys of a literal, or of every branch of a conditional; undefined when any branch is dynamic. */
function literals(n: ts.Expression): string[] | undefined {
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return [n.text];
  if (ts.isParenthesizedExpression(n)) return literals(n.expression);
  if (ts.isConditionalExpression(n)) {
    const a = literals(n.whenTrue),
      b = literals(n.whenFalse);
    return a && b ? [...a, ...b] : undefined;
  }
  return undefined;
}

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
    const files = [...walk('components'), ...walk('entrypoints'), ...walk('lib')].filter(
      (f) => /\.tsx?$/.test(f) && !f.endsWith('.d.ts') && f !== 'lib/locales.ts',
    );
    const missing = new Set<string>();
    const strict = new Set([
      'components/bookmarks/SiteCheckPage.tsx',
      'lib/bookmarks/site-check.ts',
      'lib/context-menus.ts',
    ]);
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
          ts.isIdentifier(n.expression) &&
          n.expression.text === 't' &&
          n.arguments[0]
        ) {
          // Literal keys, including every branch of a conditional, must have a row.
          const keys = literals(n.arguments[0]);
          if (keys) for (const key of keys) if (!messages[key.trim()]) missing.add(key.trim());
          if (!keys && strict.has(file)) dynamic.push(`${file}: ${n.getText(sf)}`);
        }
        ts.forEachChild(n, visit);
      };
      visit(sf);
    }
    expect([...missing]).toEqual([]);
    expect(dynamic).toEqual([]);
    for (const [key, values] of Object.entries(messages))
      for (const value of values)
        expect((value.match(/\{\d+\}/g) ?? []).sort(), key).toEqual(
          (key.match(/\{\d+\}/g) ?? []).sort(),
        );
  });
  it('has rows for interface names that come from data', () => {
    for (const theme of themes) expect(messages[theme.name], theme.name).toBeDefined();
    for (const key of [UNGROUPED, UNMATCHED, ALL_LINKS]) expect(messages[key], key).toBeDefined();
  });
  it('has rows for literal errors that can reach the interface', () => {
    // Developer-only or never-shown messages.
    const allowed = new Set([
      'Bookmark not found',
      'Cancelled.',
      'Backup preferences unavailable.',
      'Unknown Work Buddy command',
      'No active page',
      'This page is not tracked by the extension.',
      'Invalid translation row',
    ]);
    const files = [
      ...new Set([
        ...walk('core'),
        ...walk('lib'),
        ...walk('shared'),
        ...walk('components'),
        ...walk('entrypoints'),
      ]),
    ].filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.d.ts') && f !== 'lib/locales.ts');
    const callees = /^(Error|AIError|SyncAbort|setError|setMessage|toast\.error|toast\.success)$/;
    // Template literals map to "{0}"-style keys, the same shape errorText matches at runtime.
    const keyOf = (arg: ts.Expression) => {
      if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) return arg.text;
      if (ts.isTemplateExpression(arg))
        return arg.head.text + arg.templateSpans.map((s, i) => '{' + i + '}' + s.literal.text).join('');
      return undefined;
    };
    const missing: string[] = [];
    for (const file of files) {
      const sf = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
        file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
      );
      const visit = (n: ts.Node) => {
        const arg = (ts.isNewExpression(n) || ts.isCallExpression(n)) && n.arguments?.[0];
        const callee =
          arg && (ts.isIdentifier(n.expression) || ts.isPropertyAccessExpression(n.expression))
            ? n.expression.getText(sf)
            : '';
        const key = arg && callees.test(callee) ? keyOf(arg) : undefined;
        if (key !== undefined && /[A-Za-z]{2}/.test(key) && !allowed.has(key)) {
          if (!messages[key]) missing.push(`${file}: ${key}`);
          // errorText skips templates with fewer than 12 letters outside placeholders.
          else if (/\{\d+\}/.test(key) && key.replace(/\{\d+\}/g, '').replace(/[^A-Za-z]/g, '').length < 12)
            missing.push(`${file}: ${key} (too short for errorText to match)`);
        }
        ts.forEachChild(n, visit);
      };
      visit(sf);
    }
    expect(missing).toEqual([]);
  });
  it('keeps interface text in JSX behind translation calls', () => {
    const allowed = new Set([
      'Side Buddy Manager',
      'Side Buddy Manager v',
      'Side Buddy Manager ·',
      'tunerfest.app/support',
      'English',
      'Polski',
      'Aa',
      'https://',
    ]);
    const attributes = new Set(['aria-label', 'title', 'placeholder', 'alt']);
    const found: string[] = [];
    const files = [...walk('components'), ...walk('entrypoints')].filter((f) => f.endsWith('.tsx'));
    for (const file of files) {
      const sf = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      const visit = (n: ts.Node) => {
        if (ts.isJsxText(n)) {
          const text = n.getText(sf).trim();
          if (/[A-Za-z]{2,}/.test(text) && !allowed.has(text)) found.push(`${file}: ${text}`);
        }
        if (
          ts.isJsxAttribute(n) &&
          attributes.has(n.name.getText(sf)) &&
          n.initializer &&
          ts.isStringLiteral(n.initializer) &&
          /[A-Za-z]{2,}/.test(n.initializer.text) &&
          !allowed.has(n.initializer.text)
        )
          found.push(`${file}: ${n.name.getText(sf)}=${n.initializer.text}`);
        ts.forEachChild(n, visit);
      };
      visit(sf);
    }
    expect(found).toEqual([]);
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
    expect(errorText('AIError: Gemini rate limit reached. Wait a minute and try again.')).toBe(
      messages['Gemini rate limit reached. Wait a minute and try again.']![0],
    );
    expect(errorText('Cannot read properties of undefined')).toBe(
      'Cannot read properties of undefined',
    );
    expect(errorText('Close tab failed')).toBe('Close tab failed');
    expect(
      errorText('Error: Work Buddy sync returned HTTP 400 for 2026-11-10: Invalid activity day'),
    ).toBe('Синхронізація Work Buddy повернула HTTP 400 за 2026-11-10: Invalid activity day');
    setLanguage('pl');
    expect(t('Settings')).toBe('Ustawienia');
    storage.set('nested-language', 'unknown');
    expect(readLanguage()).toBe('en');
  });
});
