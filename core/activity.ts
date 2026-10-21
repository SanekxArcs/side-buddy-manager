import { z } from 'zod';
export interface ActivityPage {
  tabId: number;
  url: string;
  title: string;
  domain: string;
  workspace: string;
  folder: string;
}
export interface ActivityCursor {
  id: string;
  since: number;
  page: ActivityPage;
  session: string;
}
export interface ActivityInterval extends ActivityPage {
  id: string;
  visitId: string;
  day: string;
  start: number;
  end: number;
  timezone: string;
}
export const trackerSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  idleSeconds: z.number().int().min(15).max(3600).default(60),
});
export type TrackerSettings = z.infer<typeof trackerSettingsSchema>;
export const DEFAULT_TRACKER: TrackerSettings = { enabled: true, idleSeconds: 60 };
export const activityRuleSchema = z.object({
  id: z.string().max(100),
  name: z.string().trim().min(1).max(100),
  kind: z.enum(['domain', 'url']),
  pattern: z.string().trim().min(1).max(2048),
  enabled: z.boolean(),
});
export type ActivityRule = z.infer<typeof activityRuleSchema>;
export interface ActivitySummary {
  day: string;
  generatedAt: number;
  model: string;
  summary: string;
  highlights: string[];
  suggestions: string[];
}
export function localDay(at = Date.now()) {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function validDay(day: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && localDay(new Date(day + 'T12:00:00').getTime()) === day;
}
export function shiftDay(day: string, offset: number) {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() + offset);
  return localDay(d.getTime());
}
export function webDomain(url: string) {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? u.hostname.toLowerCase() : '';
  } catch {
    return '';
  }
}
export function samePage(a: ActivityPage, b: ActivityPage) {
  return (
    a.tabId === b.tabId && a.url === b.url && a.workspace === b.workspace && a.folder === b.folder
  );
}
export function splitActivity(cursor: ActivityCursor, end: number): ActivityInterval[] {
  const result: ActivityInterval[] = [];
  let start = cursor.since;
  // Gaps after device sleep/crashes are not fabricated as browsing time.
  if (end <= start || end - start > 90000) return result;
  while (start < end) {
    const next = new Date(start);
    next.setHours(24, 0, 0, 0);
    const stop = Math.min(end, next.getTime());
    const day = localDay(start);
    result.push({
      ...cursor.page,
      id: `${cursor.id}:${day}`,
      visitId: cursor.id,
      day,
      start,
      end: stop,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    start = stop;
  }
  return result;
}
export function trackerGroup(row: ActivityPage, mode: string, rules: ActivityRule[]) {
  if (mode === 'domain') return row.domain;
  if (mode === 'project')
    return row.folder ? `${row.workspace} / ${row.folder}` : row.workspace || 'Ungrouped';
  if (mode === 'rules')
    return (
      rules.find(
        (r) =>
          r.enabled &&
          (r.kind === 'url'
            ? row.url.toLowerCase().includes(r.pattern.toLowerCase())
            : row.domain === r.pattern.toLowerCase() ||
              row.domain.endsWith('.' + r.pattern.toLowerCase())),
      )?.name ?? 'Unmatched'
    );
  return 'All links';
}
export function activityTotals(
  rows: ActivityInterval[],
  mode = 'domain',
  rules: ActivityRule[] = [],
) {
  const groups = new Map<
    string,
    {
      name: string;
      ms: number;
      links: Map<
        string,
        {
          url: string;
          title: string;
          ms: number;
          visits: Set<string>;
          workspace: string;
          folder: string;
        }
      >;
    }
  >();
  for (const r of rows) {
    const key = trackerGroup(r, mode, rules);
    let g = groups.get(key);
    if (!g) {
      g = { name: key, ms: 0, links: new Map() };
      groups.set(key, g);
    }
    const ms = Math.max(0, r.end - r.start);
    g.ms += ms;
    let link = g.links.get(r.url);
    if (!link) {
      link = {
        url: r.url,
        title: r.title,
        ms: 0,
        visits: new Set(),
        workspace: r.workspace,
        folder: r.folder,
      };
      g.links.set(r.url, link);
    }
    link.ms += ms;
    link.visits.add(r.visitId);
  }
  return [...groups.values()]
    .sort((a, b) => b.ms - a.ms)
    .map((g) => ({
      ...g,
      links: [...g.links.values()]
        .sort((a, b) => b.ms - a.ms)
        .map((l) => ({ ...l, visits: l.visits.size })),
    }));
}
export function formatActivity(ms: number) {
  const sec = Math.floor(ms / 1000),
    min = Math.floor(sec / 60),
    hours = Math.floor(min / 60);
  return hours
    ? `${hours}h ${String(min % 60).padStart(2, '0')}m`
    : min
      ? `${min}m ${String(sec % 60).padStart(2, '0')}s`
      : `${sec}s`;
}
