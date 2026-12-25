import { describe, expect, it } from 'vitest';
import { findDuplicates } from '../lib/bookmarks/duplicates';
import type { Bookmark } from '../lib/bookmarks/bookmarks';

const bookmark = (id: string, url: string): Bookmark => ({ id, parentId: 'f', index: 0, title: id, url, path: 'f', dateAdded: Number(id.replace(/\D/g, '')) || 0 });
const redundantCount = (groups: ReturnType<typeof findDuplicates>) =>
  groups.filter((g) => g.kind === 'exact').reduce((n, g) => n + g.items.length - 1, 0);

describe('bookmark duplicates', () => {
  it('keeps route fragments apart in exact groups but shows them as similar', () => {
    const groups = findDuplicates([
      bookmark('b1', 'https://mail.google.com/mail/u/0/#inbox/a'),
      bookmark('b2', 'https://mail.google.com/mail/u/0/#inbox/b'),
    ]);
    expect(groups.filter((g) => g.kind === 'exact')).toHaveLength(0);
    expect(groups.filter((g) => g.kind === 'similar')).toHaveLength(1);
    expect(redundantCount(groups)).toBe(0);
  });
  it('does not treat hash-routed SPA pages as exact duplicates', () => {
    const groups = findDuplicates([bookmark('b1', 'https://app.test/#/p/1'), bookmark('b2', 'https://app.test/#/p/2')]);
    expect(groups.filter((g) => g.kind === 'exact')).toHaveLength(0);
  });
  it('still ignores plain anchors, www, protocol, trailing slashes and tracking params', () => {
    const groups = findDuplicates([
      bookmark('b1', 'https://x.test/page#intro'),
      bookmark('b2', 'http://www.x.test/page/'),
      bookmark('b3', 'https://x.test/page?utm_source=a'),
    ]);
    const exact = groups.filter((g) => g.kind === 'exact');
    expect(exact).toHaveLength(1);
    expect(exact[0]!.items.map((b) => b.id).sort()).toEqual(['b1', 'b2', 'b3']);
  });
  it('keeps the same page on different ports apart', () => {
    const groups = findDuplicates([bookmark('b1', 'http://localhost:3000/'), bookmark('b2', 'http://localhost:8080/')]);
    expect(groups.filter((g) => g.kind === 'exact' || g.kind === 'similar')).toHaveLength(0);
  });
  it('still ignores protocol, www and trailing slashes on the same port', () => {
    const groups = findDuplicates([
      bookmark('b1', 'http://x.test:3000/page'),
      bookmark('b2', 'https://www.x.test:3000/page/'),
    ]);
    expect(groups.filter((g) => g.kind === 'exact')).toHaveLength(1);
    expect(redundantCount(groups)).toBe(1);
  });
  it('treats default ports like no port', () => {
    const groups = findDuplicates([
      bookmark('b1', 'https://x.test/page'),
      bookmark('b2', 'http://x.test:80/page'),
      bookmark('b3', 'https://x.test:443/page'),
    ]);
    expect(groups.filter((g) => g.kind === 'exact')).toHaveLength(1);
    expect(redundantCount(groups)).toBe(2);
  });
});
