import { z } from 'zod';
import { diagnostics } from './diagnostics';
import { ActivityService } from './activity-service';
import { Engine, type Repository } from './engine';
import { TransferDatabase } from '../db/transfers';
import { AI_ORIGIN } from './ai';
import { BUILD_VERSION } from '../shared/protocol';
import { parseTaskStore, TASKS_KEY } from './tasks';
import { HABIT_VIEW_KEY, parseHabitView } from './habit-view';
import {
  parseWorkdayStore,
  readWorkdaySettings,
  WORKDAY_KEY,
  WORKDAY_SETTINGS_KEY,
} from './workday';
import {
  ICON_KEY,
  ICON_REF,
  readSnooze,
  readTaskRows,
  TASKS_ENABLED,
  TASKS_PLACE,
  TASKS_ROWS,
  TASKS_SNOOZE,
  VOICE_LANGUAGE,
} from './task-service';
import { uid, INBOX, PREFERENCE_KEYS, type State, reopenable } from './model';
import {
  fullBackupCounts,
  parseFullBackup,
  portableLibrary,
  preferencesSchema,
  TRANSFER_CHARS,
  MAX_FULL_BACKUP_BYTES,
  FULL_BACKUP_VERSION,
  type FullBackup,
  type BackupPreferences,
} from './full-backup-format';

const OWNED_SETTINGS = ['nestedAI', 'nestedAIModels', 'nestedPendingPreferences'];
const TASK_SETTINGS = [
  TASKS_KEY,
  TASKS_ENABLED,
  TASKS_PLACE,
  TASKS_ROWS,
  TASKS_SNOOZE,
  VOICE_LANGUAGE,
  HABIT_VIEW_KEY,
];
const WORKDAY_SETTINGS = [WORKDAY_KEY, WORKDAY_SETTINGS_KEY];
const voices = ['auto', 'en', 'uk', 'pl'] as const;
const places = ['off', 'before', 'after'] as const;
const jobId = z.string().uuid();
export const isFullBackupCommand = (type: string) => type.startsWith('fullBackup');
export function restoredTree(backup: FullBackup, current: State): State {
  const library = backup.library;
  const nodes = structuredClone(library.nodes),
    byId = new Map(nodes.map((n) => [n.id, n]));
  const previous = new Map(current.nodes.map((n) => [n.id, n]));
  const capturedPins = new Map(library.openTabs.map((t) => [t.nodeId, t.pinned]));
  for (const node of nodes)
    if (node.type === 'tab' && !node.home && node.url && reopenable(node.url))
      node.home = {
        url: node.url,
        title: node.title,
        pinned: capturedPins.get(node.id) ?? false,
        at: backup.createdAt,
      };
  // Native IDs in a portable file are never trusted. Reuse only live identities verified locally.
  const bindings = current.bindings.flatMap((binding) => {
    const prior = previous.get(binding.nodeId),
      restored = byId.get(binding.nodeId);
    if (!prior) return [];
    if (restored?.type === 'tab' && restored.url === prior.url) return [{ ...binding }];
    const copy = { ...structuredClone(prior), id: uid(), parentId: INBOX, autoRouteDisabled: true };
    nodes.push(copy);
    byId.set(copy.id, copy);
    return [{ ...binding, nodeId: copy.id }];
  });
  if (nodes.length > 50000)
    throw Error('Restored library and current open tabs would exceed 50000 items.');
  return {
    version: 1,
    session: current.session,
    revision: current.revision,
    nodes,
    bindings,
    mappings: current.mappings.filter(
      (m) => byId.get(m.folderId)?.type === 'folder' && byId.get(m.folderId)?.nativeEnabled,
    ),
    statuses: structuredClone(library.statuses ?? []),
    rules: structuredClone(library.rules ?? []),
    snapshots: structuredClone(library.snapshots),
    history: structuredClone(library.history),
    redo: structuredClone(library.redo),
    trash: structuredClone(library.trash),
    backupOpenTabs: structuredClone(library.openTabs),
    // Preferences belong to this device; a restore keeps every one of them.
    ...(Object.fromEntries(PREFERENCE_KEYS.map((k) => [k, current[k]])) as Pick<
      State,
      (typeof PREFERENCE_KEYS)[number]
    >),
  };
}
export class FullBackupService {
  private queue: Promise<unknown> = Promise.resolve();
  /**
   * Work already done for a transfer in this worker: the UTF-8 size accumulated chunk by
   * chunk and the validated preview. Lost on worker restart, in which case the chunks are
   * measured and parsed again.
   */
  private memo = new Map<string, { bytes?: number; data?: FullBackup }>();
  constructor(
    private engine: Engine,
    private activity: ActivityService,
    private repository: Repository,
    readonly db = new TransferDatabase(),
  ) {}
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const task = this.queue.then(fn);
    this.queue = task.catch(() => undefined);
    return task;
  }
  /** Everything in local storage a restore replaces: AI settings, tasks and task pictures. */
  private async owned(): Promise<Record<string, unknown>> {
    const all = await chrome.storage.local.get(null);
    return Object.fromEntries(
      Object.entries(all).filter(
        ([key]) =>
          OWNED_SETTINGS.includes(key) ||
          TASK_SETTINGS.includes(key) ||
          WORKDAY_SETTINGS.includes(key) ||
          key.startsWith(ICON_KEY),
      ),
    );
  }
  private async settingsReplace(next: Record<string, unknown>) {
    const old = Object.keys(await this.owned());
    if (old.length) await chrome.storage.local.remove(old);
    if (Object.keys(next).length) await chrome.storage.local.set(next);
  }
  async recover() {
    const journal = await this.db.journal.get('restore');
    if (journal) {
      const current = await this.repository.load();
      journal.tree.revision = Math.max(current.revision ?? 0, journal.tree.revision ?? 0) + 1;
      await this.activity.replaceBackup(journal.activity);
      await this.settingsReplace({
        ...journal.settings,
        nestedPendingPreferences: { id: uid(), preferences: journal.preferences },
      });
      await this.repository.save(journal.tree);
      await this.db.journal.delete('restore');
    }
    await this.prune();
  }
  private async prune() {
    const stale = await this.db.jobs
      .where('at')
      .below(Date.now() - 60 * 60000)
      .toArray();
    for (const job of stale) await this.remove(job.id);
  }
  private async remove(id: string) {
    this.memo.delete(id);
    await this.db.transaction('rw', this.db.jobs, this.db.chunks, async () => {
      await this.db.chunks.where('job').equals(id).delete();
      await this.db.jobs.delete(id);
    });
  }
  private async job(id: string, kind?: 'export' | 'import') {
    const job = await this.db.jobs.get(id);
    if (!job || (kind && job.kind !== kind) || Date.now() - job.at > 60 * 60000)
      throw Error('Backup transfer expired. Select the file again.');
    return job;
  }
  private async text(job: Awaited<ReturnType<FullBackupService['job']>>) {
    const chunks = await this.db.chunks.where('job').equals(job.id).sortBy('index');
    if (chunks.length !== job.parts || chunks.some((c, i) => c.index !== i))
      throw Error('Backup transfer is incomplete.');
    return chunks.map((c) => c.text).join('');
  }
  async command(raw: Record<string, unknown>): Promise<unknown> {
    return this.serial(async () => {
      await this.prune();
      if (await this.db.journal.get('restore'))
        throw Error('Reopen the extension to recover the previous data.');
      if (raw.type === 'fullBackupDiagnostics')
        return this.activity.withBackup((activity) =>
          this.engine.withBackup(async (tree) => diagnostics(tree, activity, BUILD_VERSION)),
        );
      if (raw.type === 'fullBackupExport') {
        if ((await this.db.jobs.count()) >= 8)
          throw Error('Too many backup transfers. Finish or cancel the previous transfer.');
        const c = z
          .object({ preferences: preferencesSchema, includeApiKey: z.boolean() })
          .parse(raw);
        const { text, bytes } = await this.activity.withBackup((activity) =>
          this.engine.withBackup(async (tree) => {
            const stored = await this.owned();
            const store = parseTaskStore(stored[TASKS_KEY]);
            const used = new Set(store.tasks.map((task) => task.icon));
            const place = places.find((p) => p === stored[TASKS_PLACE]) ?? 'off';
            const ai = stored.nestedAI
              ? { ...(stored.nestedAI as { apiKey?: string; model: string }) }
              : null;
            if (ai && !c.includeApiKey) delete ai.apiKey;
            const data = {
              kind: 'nested-tabs-full-backup',
              formatVersion: FULL_BACKUP_VERSION,
              appVersion: BUILD_VERSION,
              createdAt: Date.now(),
              includesApiKey: c.includeApiKey,
              preferences: c.preferences,
              settings: { ai, models: stored.nestedAIModels ?? null },
              access: {
                bookmarks: await chrome.permissions.contains({ permissions: ['bookmarks'] }),
                gemini: await chrome.permissions.contains({ origins: [AI_ORIGIN + '/*'] }),
              },
              library: portableLibrary(tree),
              activity,
              tasks: {
                enabled: stored[TASKS_ENABLED] === true,
                place,
                rows: readTaskRows(stored[TASKS_ROWS]),
                snooze: readSnooze(stored[TASKS_SNOOZE]),
                voiceLanguage: voices.find((v) => v === stored[VOICE_LANGUAGE]) ?? 'auto',
                store,
                ...(stored[HABIT_VIEW_KEY] !== undefined
                  ? { habitView: parseHabitView(stored[HABIT_VIEW_KEY]) }
                  : {}),
                // Only pictures a task still uses travel with the file.
                icons: Object.fromEntries(
                  Object.entries(stored).flatMap(([key, value]) =>
                    key.startsWith(ICON_KEY) && used.has(ICON_REF + key.slice(ICON_KEY.length))
                      ? [[key.slice(ICON_KEY.length), value]]
                      : [],
                  ),
                ),
              },
              workday: {
                settings: readWorkdaySettings(stored[WORKDAY_SETTINGS_KEY]),
                // Which reminders were shown today is this device's business.
                store: { ...parseWorkdayStore(stored[WORKDAY_KEY]), shown: undefined },
              },
            };
            const result = JSON.stringify(data),
              size = new TextEncoder().encode(result).byteLength;
            parseFullBackup(result, size); // The download must pass the same parser as restoration.
            return { text: result, bytes: size };
          }),
        );
        const id = uid(),
          parts = Math.ceil(text.length / TRANSFER_CHARS);
        await this.db.transaction('rw', this.db.jobs, this.db.chunks, async () => {
          for (let index = 0; index < parts; index++)
            await this.db.chunks.put({
              job: id,
              index,
              text: text.slice(index * TRANSFER_CHARS, (index + 1) * TRANSFER_CHARS),
            });
          await this.db.jobs.put({
            id,
            kind: 'export',
            at: Date.now(),
            parts,
            received: parts,
            chars: text.length,
          });
        });
        return { id, parts, bytes };
      }
      if (raw.type === 'fullBackupChunk') {
        const c = z.object({ id: jobId, index: z.number().int().nonnegative() }).parse(raw);
        const job = await this.job(c.id, 'export');
        if (c.index >= job.parts) throw Error('Invalid backup part.');
        return (await this.db.chunks.get([c.id, c.index]))!.text;
      }
      if (raw.type === 'fullBackupUpload') {
        const c = z
          .object({
            parts: z.number().int().min(1).max(1024),
            chars: z.number().int().min(1).max(MAX_FULL_BACKUP_BYTES),
          })
          .parse(raw);
        if (c.parts !== Math.ceil(c.chars / TRANSFER_CHARS))
          throw Error('Invalid backup transfer size.');
        if ((await this.db.jobs.count()) >= 8)
          throw Error('Too many backup transfers. Finish or cancel the previous transfer.');
        const id = uid();
        await this.db.jobs.put({
          id,
          kind: 'import',
          at: Date.now(),
          parts: c.parts,
          received: 0,
          chars: c.chars,
        });
        this.memo.set(id, { bytes: 0 });
        return { id };
      }
      if (raw.type === 'fullBackupUploadChunk') {
        const c = z
          .object({
            id: jobId,
            index: z.number().int().nonnegative(),
            text: z.string().max(TRANSFER_CHARS),
          })
          .parse(raw);
        const job = await this.job(c.id, 'import');
        if (
          job.confirmed ||
          c.index !== job.received ||
          c.index >= job.parts ||
          c.text.length !== Math.min(TRANSFER_CHARS, job.chars - c.index * TRANSFER_CHARS)
        )
          throw Error('Invalid backup part order.');
        await this.db.transaction('rw', this.db.jobs, this.db.chunks, async () => {
          await this.db.chunks.put({ job: c.id, index: c.index, text: c.text });
          await this.db.jobs.update(c.id, { received: job.received + 1 });
        });
        const memo = this.memo.get(c.id);
        if (memo?.bytes !== undefined) memo.bytes += new TextEncoder().encode(c.text).byteLength;
        return true;
      }
      if (raw.type === 'fullBackupPreview') {
        const { id } = z.object({ id: jobId }).parse(raw),
          job = await this.job(id, 'import');
        const memo = this.memo.get(id) ?? {};
        const data = parseFullBackup(await this.text(job), memo.bytes);
        this.memo.set(id, { ...memo, data });
        await this.db.jobs.update(id, { confirmed: true });
        return {
          ...fullBackupCounts(data),
          createdAt: data.createdAt,
          appVersion: data.appVersion,
          access: data.access,
        };
      }
      if (raw.type === 'fullBackupRestore') {
        const c = z
          .object({ id: jobId, confirmed: z.literal(true), currentPreferences: preferencesSchema })
          .parse(raw);
        const job = await this.job(c.id, 'import');
        if (!job.confirmed) throw Error('Review this full backup before restoring it.');
        // Reuse the validated preview; a retry after a failed restore parses the chunks again.
        const memo = this.memo.get(c.id) ?? {};
        const data = memo.data ?? parseFullBackup(await this.text(job), memo.bytes);
        delete memo.data;
        await this.activity.withBackup((oldActivity, replaceActivity) =>
          this.engine.withBackup(async (oldTree, replaceTree) => {
            const oldSettings = await this.owned();
            const nextTree = restoredTree(data, oldTree),
              nextSettings: Record<string, unknown> = {};
            if (data.settings.ai)
              nextSettings.nestedAI = {
                ...data.settings.ai,
                ...(!data.includesApiKey
                  ? {
                      apiKey:
                        (oldSettings.nestedAI as { apiKey?: string } | undefined)?.apiKey ?? '',
                    }
                  : {}),
              };
            if (data.settings.models) nextSettings.nestedAIModels = data.settings.models;
            if (data.tasks) {
              nextSettings[TASKS_KEY] = data.tasks.store;
              nextSettings[TASKS_ENABLED] = data.tasks.enabled;
              nextSettings[TASKS_PLACE] = data.tasks.place;
              if (data.tasks.rows) nextSettings[TASKS_ROWS] = data.tasks.rows;
              else if (oldSettings[TASKS_ROWS] !== undefined)
                nextSettings[TASKS_ROWS] = oldSettings[TASKS_ROWS];
              if (data.tasks.snooze) nextSettings[TASKS_SNOOZE] = readSnooze(data.tasks.snooze);
              else if (oldSettings[TASKS_SNOOZE] !== undefined)
                nextSettings[TASKS_SNOOZE] = oldSettings[TASKS_SNOOZE];
              if (data.tasks.voiceLanguage)
                nextSettings[VOICE_LANGUAGE] = data.tasks.voiceLanguage;
              if (data.tasks.habitView) nextSettings[HABIT_VIEW_KEY] = data.tasks.habitView;
              else if (oldSettings[HABIT_VIEW_KEY] !== undefined)
                nextSettings[HABIT_VIEW_KEY] = oldSettings[HABIT_VIEW_KEY];
              for (const [id, icon] of Object.entries(data.tasks.icons))
                nextSettings[ICON_KEY + id] = icon;
            } else {
              // A file from before tasks existed leaves this device's tasks alone.
              for (const [key, value] of Object.entries(oldSettings))
                if (TASK_SETTINGS.includes(key) || key.startsWith(ICON_KEY))
                  nextSettings[key] = value;
            }
            if (data.workday) {
              nextSettings[WORKDAY_KEY] = data.workday.store;
              nextSettings[WORKDAY_SETTINGS_KEY] = data.workday.settings;
            } else {
              // A file from before the work day existed leaves this device's days alone.
              for (const key of WORKDAY_SETTINGS)
                if (oldSettings[key] !== undefined) nextSettings[key] = oldSettings[key];
            }
            nextSettings.nestedPendingPreferences = { id: c.id, preferences: data.preferences };
            await this.db.journal.put({
              id: 'restore',
              tree: oldTree,
              activity: oldActivity,
              settings: oldSettings,
              preferences: c.currentPreferences,
            });
            try {
              await replaceActivity(data.activity);
              await this.settingsReplace(nextSettings);
              await replaceTree(nextTree);
              await this.db.journal.delete('restore');
            } catch (error) {
              try {
                await replaceActivity(oldActivity);
                await this.settingsReplace(oldSettings);
                await replaceTree(oldTree);
                await this.db.journal.delete('restore');
              } catch {
                this.engine.blockForRecovery();
                this.activity.blockForRecovery();
                throw Error(
                  'Restore was interrupted. Reopen the extension to recover the previous data.',
                );
              }
              throw error;
            }
          }),
        );
        await this.remove(c.id).catch(() => undefined);
        return { ...fullBackupCounts(data), preferences: data.preferences, id: c.id };
      }
      if (raw.type === 'fullBackupRelease') {
        const { id } = z.object({ id: jobId }).parse(raw);
        await this.remove(id);
        return true;
      }
      if (raw.type === 'fullBackupPreferencesApplied') {
        const { id } = z.object({ id: jobId }).parse(raw);
        const data = await chrome.storage.local.get('nestedPendingPreferences');
        if ((data.nestedPendingPreferences as { id?: string } | undefined)?.id === id)
          await chrome.storage.local.remove('nestedPendingPreferences');
        return true;
      }
      throw Error('Unknown full backup command.');
    });
  }
}
