import { describe, expect, it } from 'vitest';
import { addressOf, siteMatches, type SearchItem } from '../core/search';

const tab = (url: string, at = 0): SearchItem => ({
  id: url,
  kind: 'tab',
  title: url,
  url,
  path: '',
  at,
});
describe('an address typed into search', () => {
  it.each([
    ['https://example.com/a?b=1#c', 'https://example.com/a?b=1#c'],
    ['  http://example.com  ', 'http://example.com/'],
    ['github.com', 'https://github.com/'],
    ['app.luigisbox.com/admin', 'https://app.luigisbox.com/admin'],
    ['localhost:3000/x', 'http://localhost:3000/x'],
    ['192.168.0.1', 'http://192.168.0.1/'],
    ['приклад.укр', 'https://xn--80aikifvh.xn--j1amh/'],
  ])('%s opens %s', (typed, url) => expect(addressOf(typed)).toBe(url));
  it.each([
    '',
    'github',
    'client portal',
    'two words.com',
    'v1.2',
    'github.c',
    'javascript:alert(1)',
  ])('"%s" stays a search', (typed) => expect(addressOf(typed)).toBeUndefined());
});
describe('sites offered for the start of a name', () => {
  const items = [
    tab('https://github.com/a', 1),
    tab('https://github.com/b', 2),
    tab('https://www.gitlab.com/x', 9),
    tab('https://app.luigisbox.com/admin'),
    tab('http://localhost:3000/'),
    tab('chrome://settings/'),
    { ...tab(''), kind: 'folder' as const, title: 'git folder' },
  ];
  it('puts the most used site first and opens its front page', () =>
    expect(siteMatches('git', items)).toEqual([
      { host: 'github.com', url: 'https://github.com/', prefix: true },
      { host: 'gitlab.com', url: 'https://www.gitlab.com/', prefix: true },
    ]));
  it('finds a site by a later part of its name, but not by its ending', () => {
    expect(siteMatches('luigi', items).map((s) => s.host)).toEqual(['app.luigisbox.com']);
    expect(siteMatches('com', items)).toEqual([]);
  });
  it('understands the Ukrainian keyboard layout', () =>
    expect(siteMatches('пше', items)[0]?.host).toBe('github.com'));
  it('offers nothing for one letter or several words', () => {
    expect(siteMatches('g', items)).toEqual([]);
    expect(siteMatches('git hub', items)).toEqual([]);
  });
});
