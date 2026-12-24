import { z } from 'zod';
import { t } from '../lib/i18n-core';
export interface ActivityPage {
  tabId: number;
  url: string;
  title: string;
  domain: string;
  workspace: string;
  folder: string;
  folderId?: string;
  project?: string;
  projectId?: string;
}
export interface ActivityCursor {
  id: string;
  since: number;
  page: ActivityPage;
  session: string;
}
/**
 * How one focused page led to the next. `link`, `back` and `opened` follow the page you were
 * on; `typed`, `search` and `bookmark` start fresh (drawn from the New tab hub); `switch` is
 * moving to a tab that was already open.
 */
export type HopKind = 'link' | 'opened' | 'switch' | 'typed' | 'search' | 'bookmark' | 'back';
export const INDEPENDENT_HOPS: readonly HopKind[] = ['typed', 'search', 'bookmark'];
export interface HopEnd {
  tabId: number;
  url: string;
  title: string;
  domain: string;
  workspace: string;
}
export interface ActivityHop {
  id: string;
  day: string;
  at: number;
  kind: HopKind;
  /** null: started from a new tab, the address bar or a bookmark. */
  from: HopEnd | null;
  to: HopEnd;
  /** Time away from Chrome or idle before this hop, when there was a pause. */
  gap?: number;
}
export type AmbientReason = 'audio' | 'visible';
export interface AmbientCursor extends ActivityCursor {
  key: string;
  reason: AmbientReason;
}
/** A tab that played sound or stayed in view while another tab or app had the focus. */
export interface AmbientInterval extends ActivityInterval {
  reason: AmbientReason;
}
export function hopEnd(page: ActivityPage): HopEnd {
  return {
    tabId: page.tabId,
    url: page.url,
    title: page.title,
    domain: page.domain,
    workspace: page.workspace,
  };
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
  enabled: z.boolean().default(false),
  idleSeconds: z.number().int().min(15).max(3600).default(60),
  urlMode: z.enum(['domain', 'clean', 'full']).default('clean'),
  retentionDays: z.union([z.literal(0), z.literal(7), z.literal(30), z.literal(90)]).default(30),
  excludedDomains: z.array(z.string().min(1).max(253)).max(200).default([]),
  privacyReviewed: z.boolean().default(false),
  activeProjectId: z.string().min(1).max(128).nullable().optional(),
  /** Remember how one page led to the next, for the day map. */
  recordPaths: z.boolean().default(true),
  /** Also note tabs playing sound or showing in another window while you work elsewhere. */
  recordBackground: z.boolean().default(true),
});
export type TrackerSettings = z.infer<typeof trackerSettingsSchema>;
export const DEFAULT_TRACKER: TrackerSettings = trackerSettingsSchema.parse({});
/** Preserve existing recording choices until the user explicitly reviews them. */
export function normalizeTrackerSettings(raw: unknown): TrackerSettings {
  const legacy = raw && typeof raw === 'object' && !('urlMode' in raw);
  return trackerSettingsSchema.parse(legacy ? { urlMode: 'full', retentionDays: 0, ...raw } : raw);
}
export function activityAddress(url: string, settings: TrackerSettings): string | null {
  const domain = webDomain(url);
  if (!domain || settings.excludedDomains.some((d) => domain === d || domain.endsWith('.' + d)))
    return null;
  const parsed = new URL(url);
  parsed.username = '';
  parsed.password = '';
  if (settings.urlMode === 'domain') return parsed.origin + '/';
  if (settings.urlMode === 'clean') {
    parsed.search = '';
    parsed.hash = '';
  }
  return parsed.href;
}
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
  language?: 'en' | 'uk' | 'pl';
  inputDigest?: string;
  inputThrough?: number;
  inputTotalMs?: number;
}
export function activitySummaryPayload(
  day: string,
  source: ActivityInterval[],
  settings: TrackerSettings,
  rules: ActivityRule[],
) {
  const rows = [...source]
    .sort((a, b) => a.start - b.start || a.id.localeCompare(b.id))
    .flatMap((row) => {
      const url = activityAddress(row.url, settings);
      return url
        ? [{ ...row, url, title: settings.urlMode === 'domain' ? row.domain : row.title }]
        : [];
    });
  if (!rows.length) throw Error('No activity for this day after privacy exclusions.');
  const links = new Map<
    string,
    { url: string; title: string; ms: number; workspace: string; folder: string }
  >();
  for (const row of rows) {
    const key = JSON.stringify([row.url, row.workspace, row.folder, row.project]);
    const prior = links.get(key);
    if (prior) prior.ms += Math.max(0, row.end - row.start);
    else
      links.set(key, {
        url: row.url,
        title: row.title,
        ms: Math.max(0, row.end - row.start),
        workspace: row.project ? '' : row.workspace,
        folder: row.project ?? row.folder,
      });
  }
  const all = [...links.values()].sort((a, b) => b.ms - a.ms),
    included = all.slice(0, 2000);
  return {
    day,
    totalMs: rows.reduce((sum, r) => sum + Math.max(0, r.end - r.start), 0),
    omitted: all.length - included.length,
    visits: new Set(rows.map((r) => r.visitId)).size,
    domainTransitions: rows
      .slice(1)
      .filter(
        (row, index) =>
          row.domain !== rows[index]!.domain &&
          row.start >= rows[index]!.end &&
          row.start - rows[index]!.end <= 1000,
      ).length,
    shortVisits: rows.filter((row) => row.end - row.start < 10000).length,
    through: rows.reduce((end, row) => Math.max(end, row.end), 0),
    projects: [
      ...new Set(included.map((r) => [r.workspace, r.folder].filter(Boolean).join(' / '))),
    ].slice(0, 500),
    links: included,
    rules: rules.filter(
      (rule) =>
        rule.enabled &&
        (rule.kind === 'domain' || settings.urlMode === 'full') &&
        rows.some((row) => trackerGroup(row, 'rules', [rule]) === rule.name),
    ),
  };
}
export interface ActivitySummaryPreview {
  id: string;
  day: string;
  at: number;
  privacyEpoch: number;
  payload: ReturnType<typeof activitySummaryPayload>;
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
    a.tabId === b.tabId &&
    a.url === b.url &&
    a.workspace === b.workspace &&
    a.folder === b.folder &&
    a.projectId === b.projectId &&
    a.project === b.project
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
/** Fallback group names; the UI translates them only where they are not user data. */
export const UNGROUPED = 'Ungrouped',
  UNMATCHED = 'Unmatched',
  ALL_LINKS = 'All links';
export function trackerGroup(row: ActivityPage, mode: string, rules: ActivityRule[]) {
  if (mode === 'domain') return row.domain;
  if (mode === 'project')
    return (
      row.project || (row.folder ? `${row.workspace} / ${row.folder}` : row.workspace || UNGROUPED)
    );
  if (mode === 'rules')
    return (
      rules.find(
        (r) =>
          r.enabled &&
          (r.kind === 'url'
            ? row.url.toLowerCase().includes(r.pattern.toLowerCase())
            : row.domain === r.pattern.toLowerCase() ||
              row.domain.endsWith('.' + r.pattern.toLowerCase())),
      )?.name ?? UNMATCHED
    );
  return ALL_LINKS;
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
    ? t('{0}h {1}m', [hours, String(min % 60).padStart(2, '0')])
    : min
      ? t('{0}m', [min])
      : t('{0}s', [sec]);
}
