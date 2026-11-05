import { describe, expect, it } from 'vitest';
import { initialState, makeNode, type State, type TreeNode } from '../core/model';
import { candidatePatterns, suggestRules } from '../core/rule-suggestions';

function build(folders: Record<string, string[]>, loose: string[] = []) {
  const s: State = initialState();
  const byName: Record<string, TreeNode> = {};
  for (const [name, urls] of Object.entries(folders)) {
    const folder = makeNode('folder', name, 'inbox', s.nodes.length);
    s.nodes.push(folder);
    byName[name] = folder;
    for (const url of urls)
      s.nodes.push({ ...makeNode('tab', url, folder.id, s.nodes.length), url });
  }
  for (const url of loose) s.nodes.push({ ...makeNode('tab', url, 'inbox', s.nodes.length), url });
  return { s, byName };
}

describe('candidate patterns', () => {
  it('derives the domain, path prefixes and id-like query values', () => {
    expect(
      candidatePatterns(
        'https://app.luigisbox.com/admin/batch_jobs/queue?tracker_id=349277-1074555',
      ),
    ).toEqual([
      { kind: 'domain', pattern: 'app.luigisbox.com' },
      { kind: 'url', pattern: 'app.luigisbox.com/admin' },
      { kind: 'url', pattern: 'app.luigisbox.com/admin/batch_jobs' },
      { kind: 'url', pattern: 'tracker_id=349277-1074555' },
    ]);
    expect(
      candidatePatterns('https://app.luigisbox.com/admin/projects/849226/sites/1279520/edit?t=nav'),
    ).toContainEqual({
      kind: 'url',
      pattern: 'app.luigisbox.com/admin/projects/849226/sites/1279520',
    });
    expect(candidatePatterns('chrome://extensions')).toEqual([]);
  });
});

describe('rule suggestions', () => {
  it('suggests an exclusive domain and leaves shared domains alone', () => {
    const { s, byName } = build(
      {
        Video: ['https://www.youtube.com/watch?v=1', 'https://youtube.com/watch?v=2'],
        Docs: ['https://docs.google.com/a', 'https://docs.google.com/b'],
      },
      ['https://docs.google.com/c'],
    );
    expect(suggestRules(s)).toEqual([
      { folderId: byName.Video!.id, kind: 'domain', pattern: 'youtube.com', covers: 2 },
    ]);
  });
  it('finds the project ids that separate folders on one shared domain', () => {
    const base = 'https://app.luigisbox.com/admin';
    const { s, byName } = build({
      'Client A': [
        `${base}/batch_jobs/queue?tracker_id=349277-1074555`,
        `${base}/projects/849226/sites/1279520/edit?t=nav-search-autocomplete`,
        `${base}/projects/849226/sites/1279520/analytics?tracker_id=349277-1074555`,
      ],
      'Client B': [
        `${base}/batch_jobs/queue?tracker_id=111-222`,
        `${base}/projects/5/sites/6/edit`,
      ],
    });
    const a = suggestRules(s, byName['Client A']!.id);
    expect(a.map((x) => x.pattern)).toEqual([
      'tracker_id=349277-1074555',
      'app.luigisbox.com/admin/projects/849226',
    ]);
    expect(a.every((x) => x.kind === 'url')).toBe(true);
    const b = suggestRules(s, byName['Client B']!.id);
    expect(b).toEqual([]); // one tab per pattern: nothing shared by two tabs
  });
  it('skips patterns an existing rule already covers and archived folders', () => {
    const { s, byName } = build({
      Video: ['https://youtube.com/watch?v=1', 'https://youtube.com/watch?v=2'],
      Old: ['https://old.test/a', 'https://old.test/b'],
    });
    byName.Old!.archived = true;
    s.rules = [
      {
        id: 'r1',
        folderId: byName.Video!.id,
        kind: 'domain',
        pattern: 'youtube.com',
        enabled: true,
        priority: 0,
      },
    ];
    expect(suggestRules(s)).toEqual([]);
  });
});
