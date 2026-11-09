import { describe, expect, it } from 'vitest';
import { HUB, backgroundOnly, buildMap, derivedHops, layoutMap, pathRuns } from '../lib/activity-map';
import type { ActivityHop, ActivityInterval, AmbientInterval, HopKind } from '../core/activity';

const T = Date.UTC(2026, 10, 8, 9);
let n = 0;
const row = (domain: string, start: number, end: number, tabId = 1, visitId = String(++n)): ActivityInterval => ({
  id: 'r' + ++n,
  visitId,
  day: '2026-11-08',
  start: T + start * 60000,
  end: T + end * 60000,
  timezone: 'UTC',
  tabId,
  url: `https://${domain}/p${n}`,
  title: domain,
  domain,
  workspace: 'Inbox',
  folder: '',
});
const end = (domain: string, tabId = 1) => ({ tabId, url: `https://${domain}/`, title: domain, domain, workspace: 'Inbox' });
const hop = (kind: HopKind, from: string | null, to: string, at: number): ActivityHop => ({
  id: 'h' + ++n,
  day: '2026-11-08',
  at: T + at * 60000,
  kind,
  from: from ? end(from) : null,
  to: end(to),
});

describe('activity map', () => {
  it('derives moves from visit order for days without recorded paths', () => {
    const rows = [row('a.test', 0, 5), row('b.test', 5, 9, 2), row('b.test', 9, 10, 2), row('c.test', 60, 70)];
    const hops = derivedHops(rows);
    expect(hops.map((h) => [h.kind, h.from?.domain ?? null, h.to.domain])).toEqual([
      ['typed', null, 'a.test'],
      ['switch', 'a.test', 'b.test'],
      ['link', 'b.test', 'b.test'],
      ['typed', null, 'c.test'],
    ]);
    expect(hops[3]!.gap).toBe(50 * 60000);
  });

  it('builds sites, edges, the New tab hub and same-site links', () => {
    const rows = [row('www.a.test', 0, 10), row('b.test', 10, 12, 2)];
    const hops = [
      hop('typed', null, 'www.a.test', 0),
      hop('link', 'www.a.test', 'www.a.test', 3),
      hop('opened', 'www.a.test', 'b.test', 10),
      hop('switch', 'b.test', 'www.a.test', 12),
      hop('switch', 'www.a.test', 'b.test', 13),
    ];
    const ambient: AmbientInterval[] = [{ ...row('b.test', 14, 20, 2), reason: 'audio' }];
    const map = buildMap(rows, hops, ambient);
    expect(map.derived).toBe(false);
    expect(map.nodes.map((x) => x.id)).toEqual([HUB, 'a.test', 'b.test']);
    const a = map.nodes.find((x) => x.id === 'a.test')!;
    expect(a).toMatchObject({ ms: 10 * 60000, inner: 1 });
    expect(map.nodes.find((x) => x.id === 'b.test')!.audioMs).toBe(6 * 60000);
    const ab = map.edges.find((e) => e.id === 'a.test>b.test')!;
    expect(ab).toMatchObject({ count: 2, kinds: { opened: 1, switch: 1 } });
    expect(map.edges.map((e) => e.id).sort()).toEqual(['__new>a.test', 'a.test>b.test', 'b.test>a.test']);
    // Replay: only what happened up to a moment.
    const early = buildMap(rows, hops, ambient, T + 5 * 60000);
    expect(early.nodes.map((x) => x.id)).toEqual([HUB, 'a.test']);
    expect(early.nodes.find((x) => x.id === 'a.test')!.ms).toBe(5 * 60000);
  });

  it('lays out deterministically inside the box', () => {
    const rows = ['a', 'b', 'c', 'd', 'e'].map((d, i) => row(d + '.test', i * 5, i * 5 + 4, i));
    const map = buildMap(rows, undefined);
    const one = layoutMap(map, 340, 360),
      two = layoutMap(map, 340, 360);
    expect([...one.entries()]).toEqual([...two.entries()]);
    for (const p of one.values()) {
      expect(p.x - p.r).toBeGreaterThanOrEqual(0);
      expect(p.x + p.r).toBeLessThanOrEqual(340);
      expect(p.y - p.r).toBeGreaterThanOrEqual(0);
      expect(p.y + p.r).toBeLessThanOrEqual(360);
    }
  });

  it('groups hops into runs and lists background-only sites', () => {
    const hops = [hop('typed', null, 'a.test', 0), hop('link', 'a.test', 'b.test', 1), hop('search', null, 'c.test', 5)];
    const runs = pathRuns(hops);
    expect(runs.map((r) => r.sites)).toEqual([['c.test'], ['a.test', 'b.test']]);
    const ambient: AmbientInterval[] = [
      { ...row('music.test', 0, 30, 9), reason: 'audio' },
      { ...row('a.test', 0, 3, 1), reason: 'visible' },
    ];
    expect(backgroundOnly([row('a.test', 0, 1)], ambient).map((b) => b.domain)).toEqual(['music.test']);
  });
});
