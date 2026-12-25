import { z } from 'zod';
import { librarySchema, nodeSchema, ruleSchema, validateTree } from './backup';
import { activityRuleSchema, trackerSettingsSchema, validDay } from './activity';
import { AUTO_SNAPSHOT_LIMIT, MANUAL_SNAPSHOT_LIMIT, MAX_URL_CHARS, type State } from './model';
import { taskStoreSchema, TASK_LIMIT } from './tasks';
import { habitViewSchema } from './habit-view';
import { workdaySettingsSchema, workdayStoreSchema } from './workday';
import { accentIds, CUSTOM_ACCENT, darkThemeIds, lightThemeIds, themeIds } from './themes';
export const MAX_FULL_BACKUP_BYTES = 256 * 1024 * 1024;
export const TRANSFER_CHARS = 512 * 1024;
const id = z.string().min(1).max(128),
  time = z.number().finite();
const snapshot = z
  .object({
    id,
    title: z.string().max(500),
    at: time,
    workspaceId: id.optional(),
    nodes: z.array(nodeSchema).max(50000),
    rules: z.array(ruleSchema).max(5000),
    liveNodeIds: z.array(id).max(50000).optional(),
    /** Never in `nodes`, by design; absent in older files. */
    dropIds: z.array(id).max(50000).optional(),
    automatic: z.boolean().optional(),
  })
  .strict();
const openTab = z
  .object({
    nodeId: id,
    window: z.string().max(128),
    index: z.number().int().nonnegative(),
    pinned: z.boolean(),
    active: z.boolean(),
  })
  .strict();
const day = z.string().refine(validDay, 'Invalid activity day.');
const page = z.object({
  tabId: z.number().int(),
  url: z.string().max(MAX_URL_CHARS),
  title: z.string().max(1000),
  domain: z.string().max(253),
  workspace: z.string().max(1000),
  folder: z.string().max(10000),
  folderId: z.string().max(128).optional(),
  project: z.string().max(12000).optional(),
  projectId: z.string().max(128).optional(),
});
const interval = page.extend({
  id: z.string().min(1).max(256),
  visitId: z.string().max(256),
  day,
  start: time,
  end: time,
  timezone: z.string().max(256),
});
const hopEnd = z
  .object({
    tabId: z.number().int(),
    url: z.string().max(MAX_URL_CHARS),
    title: z.string().max(1000),
    domain: z.string().max(253),
    workspace: z.string().max(1000),
  })
  .strict();
/** Format version 3 added `hops` and `ambient`; version 2 files have neither. */
export const FULL_BACKUP_VERSION = 3;
export const activityBackupSchema = z
  .object({
    settings: trackerSettingsSchema.strict(),
    rules: z.array(activityRuleSchema.strict()).max(200),
    intervals: z
      .array(interval.strict().refine((r) => r.end >= r.start, 'Invalid activity interval.'))
      .max(2000000),
    hops: z
      .array(
        z
          .object({
            id: z.string().min(1).max(256),
            day,
            at: time,
            kind: z.enum(['link', 'opened', 'switch', 'typed', 'search', 'bookmark', 'back']),
            from: hopEnd.nullable(),
            to: hopEnd,
            gap: z.number().finite().nonnegative().optional(),
          })
          .strict(),
      )
      .max(2000000),
    ambient: z
      .array(
        interval
          .extend({ reason: z.enum(['audio', 'visible']) })
          .strict()
          .refine((r) => r.end >= r.start, 'Invalid activity interval.'),
      )
      .max(2000000),
    summaries: z
      .array(
        z
          .object({
            day,
            generatedAt: time,
            model: z.string().max(1000),
            language: z.enum(['en', 'uk', 'pl']).optional(),
            inputDigest: z.string().max(128).optional(),
            inputThrough: time.optional(),
            inputTotalMs: z.number().finite().nonnegative().optional(),
            summary: z.string().max(100000),
            highlights: z.array(z.string().max(10000)).max(1000),
            suggestions: z.array(z.string().max(10000)).max(1000),
          })
          .strict(),
      )
      .max(50000),
  })
  .strict();
type ActivityBackupV3 = z.infer<typeof activityBackupSchema>;
/** Format 2 files, and partial reads, have no `hops` or `ambient`: keep the local rows. */
export type ActivityBackup = Omit<ActivityBackupV3, 'hops' | 'ambient'> &
  Partial<Pick<ActivityBackupV3, 'hops' | 'ambient'>>;
export const preferencesSchema = z
  .object({
    theme: z.enum(themeIds),
    darkTheme: z.enum(darkThemeIds).optional(),
    lightTheme: z.enum(lightThemeIds).optional(),
    accent: z.union([z.enum(accentIds), z.string().regex(CUSTOM_ACCENT)]).optional(),
    language: z.enum(['en', 'uk', 'pl']),
    menuPosition: z.enum(['top', 'bottom']).optional(),
    workspace: id.nullable(),
    trackerDay: day.nullable(),
    archiveExpanded: z
      .record(z.string().max(150), z.boolean())
      .refine((v) => Object.keys(v).length <= 100000),
  })
  .strict();
export type BackupPreferences = z.infer<typeof preferencesSchema>;
const settingsSchema = z
  .object({
    ai: z
      .object({
        apiKey: z.string().max(100000).optional(),
        model: z.string().max(1000),
        recapLanguage: z.enum(['en', 'uk', 'pl']).optional(),
      })
      .strict()
      .nullable(),
    models: z
      .array(z.object({ id: z.string().max(1000), name: z.string().max(1000) }).strict())
      .max(10000)
      .nullable(),
  })
  .strict();
/** Tasks, habits and their uploaded pictures. Absent in files written before tasks existed. */
const tasksBackupSchema = z
  .object({
    enabled: z.boolean(),
    place: z.enum(['off', 'before', 'after']),
    /** Absent in files written before dictation had its own language. */
    voiceLanguage: z.enum(['auto', 'en', 'uk', 'pl']).optional(),
    /** Rows the list in the tabs view shows before it scrolls; absent in older files. */
    rows: z.number().int().min(3).max(20).optional(),
    /** Minutes the snooze button puts a reminder off; absent in older files. */
    snooze: z.number().int().min(1).max(10080).optional(),
    store: taskStoreSchema,
    /** How habits are shown, their categories and parts of the day; absent in older files. */
    habitView: habitViewSchema.optional(),
    icons: z
      .record(
        z.string().min(1).max(64),
        z.object({ data: z.string().max(400000), at: time }).strict(),
      )
      .refine((v) => Object.keys(v).length <= TASK_LIMIT),
  })
  .strict();
export const fullBackupSchema = z
  .object({
    kind: z.literal('nested-tabs-full-backup'),
    formatVersion: z.literal(FULL_BACKUP_VERSION),
    appVersion: z.string().max(100),
    createdAt: time,
    includesApiKey: z.boolean(),
    preferences: preferencesSchema,
    settings: settingsSchema,
    access: z.object({ bookmarks: z.boolean(), gemini: z.boolean() }).strict(),
    library: librarySchema
      .extend({
        snapshots: z.array(snapshot).max(MANUAL_SNAPSHOT_LIMIT + AUTO_SNAPSHOT_LIMIT),
        history: z.array(snapshot).max(30),
        redo: z.array(snapshot).max(30),
        trash: z.array(z.object({ id, at: time, node: nodeSchema }).strict()).max(100),
        openTabs: z.array(openTab).max(50000),
      })
      .strict(),
    activity: activityBackupSchema,
    tasks: tasksBackupSchema.optional(),
    /** The work day: its schedule and every recorded day. Absent in files written before it existed. */
    workday: z.object({ settings: workdaySettingsSchema, store: workdayStoreSchema }).strict().optional(),
  })
  .strict();
/** Read-only: files written before path and background history joined the backup. */
const fullBackupV2Schema = fullBackupSchema.extend({
  formatVersion: z.literal(2),
  activity: activityBackupSchema.omit({ hops: true, ambient: true }),
});
export type FullBackup = Omit<z.infer<typeof fullBackupSchema>, 'formatVersion' | 'activity'> & {
  formatVersion: 2 | typeof FULL_BACKUP_VERSION;
  activity: ActivityBackup;
};
function unique(values: string[], message: string) {
  if (new Set(values).size !== values.length) throw Error(message);
}
/** `bytes` is the UTF-8 size when the caller already measured it; it must describe `text`. */
export function parseFullBackup(text: string, bytes?: number): FullBackup {
  if ((bytes ?? new TextEncoder().encode(text).byteLength) > MAX_FULL_BACKUP_BYTES)
    throw Error('Full backup exceeds 256 MB.');
  const raw: unknown = JSON.parse(text),
    v2 = (raw as { formatVersion?: unknown } | null)?.formatVersion === 2;
  const data: FullBackup = (v2 ? fullBackupV2Schema : fullBackupSchema).parse(raw),
    library = data.library;
  validateTree(library.nodes, library.rules, library.statuses);
  if (!library.nodes.some((n) => n.id === 'inbox' && n.type === 'workspace'))
    throw Error('Full backup is missing Inbox.');
  for (const list of [library.snapshots, library.history, library.redo]) {
    unique(
      list.map((s) => s.id),
      'Duplicate snapshot IDs in full backup.',
    );
    for (const saved of list) {
      validateTree(saved.nodes, saved.rules, undefined, saved.workspaceId);
      const ids = new Set(saved.nodes.map((n) => n.id));
      if (saved.liveNodeIds?.some((id) => !ids.has(id)))
        throw Error('Invalid snapshot live references.');
    }
  }
  unique(
    library.trash.map((n) => n.id),
    'Duplicate trash IDs in full backup.',
  );
  unique(
    library.openTabs.map((n) => n.nodeId),
    'Duplicate open tab references in full backup.',
  );
  const ids = new Map(library.nodes.map((n) => [n.id, n]));
  if (library.openTabs.some((t) => ids.get(t.nodeId)?.type !== 'tab'))
    throw Error('Invalid open tab references.');
  unique(
    data.activity.intervals.map((r) => r.id),
    'Duplicate activity IDs in full backup.',
  );
  unique(
    (data.activity.hops ?? []).map((r) => r.id),
    'Duplicate activity IDs in full backup.',
  );
  unique(
    (data.activity.ambient ?? []).map((r) => r.id),
    'Duplicate activity IDs in full backup.',
  );
  unique(
    data.activity.summaries.map((r) => r.day),
    'Duplicate summary days in full backup.',
  );
  unique(
    data.activity.rules.map((r) => r.id),
    'Duplicate time rule IDs in full backup.',
  );
  if (!data.includesApiKey && data.settings.ai?.apiKey)
    throw Error('Backup key flag does not match its contents.');
  return data;
}
export function fullBackupCounts(data: FullBackup) {
  return {
    workspaces: data.library.nodes.filter((n) => n.type === 'workspace').length,
    folders: data.library.nodes.filter((n) => n.type === 'folder').length,
    tabs: data.library.nodes.filter((n) => n.type === 'tab').length,
    rules: data.library.rules?.length ?? 0,
    snapshots: data.library.snapshots.length,
    trash: data.library.trash.length,
    history: data.library.history.length + data.library.redo.length,
    intervals: data.activity.intervals.length,
    summaries: data.activity.summaries.length,
    tasks: data.tasks?.store.tasks.length ?? 0,
    workdays: Object.keys(data.workday?.store.days ?? {}).length,
    hasApiKey: !!data.settings.ai?.apiKey,
  };
}
export function portableLibrary(s: State): FullBackup['library'] {
  const live = new Map(s.bindings.map((b) => [b.nodeId, b]));
  const nodeIds = new Set(s.nodes.map((n) => n.id));
  return {
    version: 1,
    // Pending close prompts are transient, as in exportBackup.
    nodes: structuredClone(s.nodes).map((n) => (n.type === 'tab' ? { ...n, pending: false } : n)),
    rules: structuredClone(s.rules ?? []),
    statuses: structuredClone(s.statuses ?? []),
    snapshots: structuredClone(s.snapshots ?? []),
    history: structuredClone(s.history ?? []),
    redo: structuredClone(s.redo ?? []),
    trash: structuredClone(s.trash ?? []),
    openTabs: [
      ...s.bindings.map((b) => ({
        nodeId: b.nodeId,
        window: String(b.windowId),
        index: b.index,
        pinned: b.pinned,
        active: !!b.active,
      })),
      ...(s.backupOpenTabs ?? []).filter((b) => !live.has(b.nodeId) && nodeIds.has(b.nodeId)),
    ],
  };
}
