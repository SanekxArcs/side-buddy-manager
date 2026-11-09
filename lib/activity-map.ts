import type {
  ActivityHop,
  ActivityInterval,
  AmbientInterval,
  HopEnd,
  HopKind,
} from '../core/activity';

/** The New tab hub: where independent starts (typed, search, bookmark) come from. */
export const HUB = '__new';
const PAUSE_MS = 30 * 60000;
const MAX_NODES = 40;

export interface MapPage {
  url: string;
  title: string;
  ms: number;
}
export interface MapNode {
  id: string;
  /** A page address for the favicon. */
  url: string;
  ms: number;
  audioMs: number;
  visibleMs: number;
  visits: number;
  /** Links followed inside the same site. */
  inner: number;
  pages: MapPage[];
  /** Order of first appearance, used for replay and a stable layout. */
  first: number;
}
export interface MapEdge {
  id: string;
  from: string;
  to: string;
  count: number;
  kinds: Partial<Record<HopKind, number>>;
  /** The kind most of these hops had; decides the line style. */
  kind: HopKind;
  first: number;
}
export interface MapGraph {
  nodes: MapNode[];
  edges: MapEdge[];
  hops: ActivityHop[];
  derived: boolean;
}

const end = (r: { tabId: number; url: string; title: string; domain: string; workspace: string }): HopEnd => ({
  tabId: r.tabId,
  url: r.url,
  title: r.title,
  domain: r.domain,
  workspace: r.workspace,
});

/** Days recorded before paths existed: follow the order of visits instead. */
export function derivedHops(rows: ActivityInterval[]): ActivityHop[] {
  const sorted = [...rows].sort((a, b) => a.start - b.start);
  const hops: ActivityHop[] = [];
  let prev: ActivityInterval | undefined;
  for (const row of sorted) {
    if (prev && prev.visitId === row.visitId) {
      prev = row;
      continue;
    }
    const linked = prev && row.start - prev.end <= PAUSE_MS;
    if (!(linked && prev!.url === row.url && prev!.tabId === row.tabId))
      hops.push({
        id: 'derived:' + row.id,
        day: row.day,
        at: row.start,
        kind: !linked ? 'typed' : prev!.tabId === row.tabId ? 'link' : 'switch',
        from: linked ? end(prev!) : null,
        to: end(row),
        ...(prev && !linked ? { gap: row.start - prev.end } : {}),
      });
    prev = row;
  }
  return hops;
}

const host = (domain: string) => domain.replace(/^www\./, '');

/** Time of `[start, end)` that falls before `until`. */
const before = (start: number, stop: number, until: number) =>
  Math.max(0, Math.min(stop, until) - start);

export function buildMap(
  rows: ActivityInterval[],
  recorded: ActivityHop[] | undefined,
  ambient: AmbientInterval[] = [],
  until = Infinity,
): MapGraph {
  const derived = !recorded?.length;
  const hops = (derived ? derivedHops(rows) : recorded!).filter((h) => h.at <= until);
  const nodes = new Map<string, MapNode & { pageMap: Map<string, MapPage> }>();
  let order = 0;
  const node = (domain: string, url: string, at: number) => {
    const id = host(domain);
    let n = nodes.get(id);
    if (!n) {
      n = { id, url, ms: 0, audioMs: 0, visibleMs: 0, visits: 0, inner: 0, pages: [], first: at, pageMap: new Map() };
      nodes.set(id, n);
      order++;
    }
    n.first = Math.min(n.first, at);
    return n;
  };
  const visits = new Map<string, Set<string>>();
  for (const r of rows) {
    if (r.start > until) continue;
    const ms = before(r.start, r.end, until);
    const n = node(r.domain, r.url, r.start);
    n.ms += ms;
    const page = n.pageMap.get(r.url) ?? { url: r.url, title: r.title, ms: 0 };
    page.ms += ms;
    page.title = r.title || page.title;
    n.pageMap.set(r.url, page);
    const seen = visits.get(n.id) ?? new Set();
    seen.add(r.visitId);
    visits.set(n.id, seen);
  }
  for (const a of ambient) {
    if (a.start > until) continue;
    const n = nodes.get(host(a.domain));
    // Background time only rings sites you also visited; the rest is listed separately.
    if (!n) continue;
    if (a.reason === 'audio') n.audioMs += before(a.start, a.end, until);
    else n.visibleMs += before(a.start, a.end, until);
  }
  const edges = new Map<string, MapEdge & { first: number }>();
  let starts = 0;
  for (const h of hops) {
    const to = node(h.to.domain, h.to.url, h.at);
    const from = h.from ? host(h.from.domain) : HUB;
    if (!h.from) starts++;
    else node(h.from.domain, h.from.url, h.at);
    if (from === to.id) {
      to.inner++;
      continue;
    }
    const id = `${from}>${to.id}`;
    const e = edges.get(id) ?? { id, from, to: to.id, count: 0, kinds: {}, kind: h.kind, first: h.at };
    e.count++;
    e.kinds[h.kind] = (e.kinds[h.kind] ?? 0) + 1;
    edges.set(id, e);
  }
  for (const e of edges.values())
    e.kind = (Object.entries(e.kinds) as [HopKind, number][]).sort((a, b) => b[1] - a[1])[0]![0];
  for (const n of nodes.values()) {
    n.visits = visits.get(n.id)?.size ?? 0;
    n.pages = [...n.pageMap.values()].sort((a, b) => b.ms - a.ms);
  }
  // Keep the busiest sites, and everything a kept edge needs, readable in a side panel.
  const kept = [...nodes.values()]
    .sort((a, b) => b.ms - a.ms || b.visits - a.visits)
    .slice(0, MAX_NODES)
    .map(({ pageMap: _, ...n }) => n);
  const ids = new Set(kept.map((n) => n.id));
  if (starts) {
    const firstStart = hops.find((h) => !h.from)?.at ?? 0;
    kept.push({ id: HUB, url: '', ms: 0, audioMs: 0, visibleMs: 0, visits: starts, inner: 0, pages: [], first: firstStart });
    ids.add(HUB);
  }
  return {
    nodes: kept.sort((a, b) => a.first - b.first || (a.id === HUB ? -1 : b.id === HUB ? 1 : 0)),
    edges: [...edges.values()].filter((e) => ids.has(e.from) && ids.has(e.to)),
    hops,
    derived,
  };
}

export const nodeRadius = (n: MapNode, max: number) =>
  n.id === HUB ? 13 : 7 + Math.sqrt(max ? n.ms / max : 0) * 15;

export interface Point {
  x: number;
  y: number;
}

/**
 * A small deterministic force layout: sites repel, hops pull them together, the New tab hub
 * sits in the middle. Same input, same picture, so a day looks the same every time.
 */
export function layoutMap(graph: Pick<MapGraph, 'nodes' | 'edges'>, width: number, height: number) {
  const { nodes, edges } = graph;
  const max = Math.max(1, ...nodes.map((n) => n.ms));
  const r = new Map(nodes.map((n) => [n.id, nodeRadius(n, max)]));
  const pos = new Map<string, Point>();
  const golden = Math.PI * (3 - Math.sqrt(5));
  nodes.forEach((n, i) => {
    if (n.id === HUB) return pos.set(n.id, { x: 0, y: 0 });
    const d = 30 + 18 * Math.sqrt(i + 1);
    pos.set(n.id, { x: Math.cos(i * golden) * d, y: Math.sin(i * golden) * d });
  });
  const list = nodes.map((n) => n.id);
  let temperature = 40;
  for (let step = 0; step < 300; step++) {
    const force = new Map(list.map((id) => [id, { x: 0, y: 0 }]));
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = pos.get(list[i]!)!,
          b = pos.get(list[j]!)!;
        let dx = a.x - b.x,
          dy = a.y - b.y;
        let dist = Math.hypot(dx, dy);
        if (dist < 0.01) {
          dx = 0.01 * (i + 1);
          dy = 0.01 * (j + 1);
          dist = Math.hypot(dx, dy);
        }
        const room = r.get(list[i]!)! + r.get(list[j]!)! + 26;
        const push = (room * room) / dist;
        const fa = force.get(list[i]!)!,
          fb = force.get(list[j]!)!;
        fa.x += (dx / dist) * push;
        fa.y += (dy / dist) * push;
        fb.x -= (dx / dist) * push;
        fb.y -= (dy / dist) * push;
      }
    for (const e of edges) {
      const a = pos.get(e.from)!,
        b = pos.get(e.to)!;
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const dist = Math.max(0.01, Math.hypot(dx, dy));
      const want = r.get(e.from)! + r.get(e.to)! + 40;
      const pull = ((dist - want) * (1 + Math.log2(e.count))) / 6;
      const fa = force.get(e.from)!,
        fb = force.get(e.to)!;
      fa.x += (dx / dist) * pull;
      fa.y += (dy / dist) * pull;
      fb.x -= (dx / dist) * pull;
      fb.y -= (dy / dist) * pull;
    }
    for (const id of list) {
      if (id === HUB) continue;
      const p = pos.get(id)!,
        f = force.get(id)!;
      // Gravity keeps unconnected sites from drifting off.
      f.x -= p.x * 0.06;
      f.y -= p.y * 0.06 * (width / height);
      const len = Math.hypot(f.x, f.y);
      if (len > 0) {
        const move = Math.min(len, temperature);
        p.x += (f.x / len) * move;
        p.y += (f.y / len) * move;
      }
    }
    temperature = Math.max(0.5, temperature * 0.985);
  }
  // Fit the centres into the box, keeping room for circles and the labels under them.
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const id of list) {
    const p = pos.get(id)!;
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const big = Math.max(0, ...list.map((id) => r.get(id)!));
  const padX = Math.min(width / 3, big + 24),
    padTop = Math.min(height / 3, big + 8),
    padBottom = Math.min(height / 3, big + 18);
  const scale = Math.min(
    1.6,
    (width - padX * 2) / Math.max(1, maxX - minX),
    (height - padTop - padBottom) / Math.max(1, maxY - minY),
  );
  const ox = (width - (maxX - minX) * scale) / 2 - minX * scale;
  const oy = padTop + (height - padTop - padBottom - (maxY - minY) * scale) / 2 - minY * scale;
  const placed = new Map<string, Point & { r: number }>();
  for (const id of list) {
    const p = pos.get(id)!;
    placed.set(id, { x: p.x * scale + ox, y: p.y * scale + oy, r: r.get(id)! });
  }
  return placed;
}

/** Runs of hops that follow each other without a fresh start, newest first. */
export function pathRuns(hops: ActivityHop[]) {
  const runs: { start: number; end: number; first: number; last: number; sites: string[] }[] = [];
  hops.forEach((h, i) => {
    const run = runs[runs.length - 1];
    if (!run || !h.from || h.gap) {
      runs.push({
        start: h.at,
        end: h.at,
        first: i,
        last: i,
        sites: [...(h.from ? [host(h.from.domain)] : []), host(h.to.domain)],
      });
      return;
    }
    run.end = h.at;
    run.last = i;
    const site = host(h.to.domain);
    if (run.sites[run.sites.length - 1] !== site) run.sites.push(site);
  });
  return runs.reverse();
}

/** Background time on sites you never focused, e.g. music in another window. */
export function backgroundOnly(rows: ActivityInterval[], ambient: AmbientInterval[]) {
  const focused = new Set(rows.map((r) => host(r.domain)));
  const totals = new Map<string, { domain: string; url: string; audioMs: number; visibleMs: number }>();
  for (const a of ambient) {
    const d = host(a.domain);
    if (focused.has(d)) continue;
    const t = totals.get(d) ?? { domain: d, url: a.url, audioMs: 0, visibleMs: 0 };
    if (a.reason === 'audio') t.audioMs += a.end - a.start;
    else t.visibleMs += a.end - a.start;
    totals.set(d, t);
  }
  return [...totals.values()].sort((a, b) => b.audioMs + b.visibleMs - (a.audioMs + a.visibleMs));
}
