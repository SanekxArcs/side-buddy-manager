import type { ActivityService } from './activity-service';
import {
  activityAddress,
  localDay,
  shiftDay,
  type ActivityInterval,
  type TrackerSettings,
} from './activity';

export interface WorkBuddyConnection {
  enabled: boolean;
  siteUrl: string;
  deviceId: string;
  writeKey?: string;
  /** Cloud backup cadence in minutes; the live path is local delivery. */
  cloudIntervalMinutes?: number;
}
/** Work Buddy's loopback bridge on this PC; the same one its companion extension uses. */
export const WORK_BUDDY_LOCAL_URL = 'http://127.0.0.1:49837';
export const CLOUD_INTERVALS = [15, 60, 180, 1440] as const;
export const DEFAULT_CLOUD_INTERVAL = 60;
export interface LocalDelivery {
  enabled: boolean;
  accessKey: string;
  /** Day content hashes Work Buddy on this PC already holds. */
  digests: Record<string, string>;
  lastDeliveredAt: number | null;
  error: string | null;
}
const emptyLocal = (): LocalDelivery => ({
  enabled: false,
  accessKey: '',
  digests: {},
  lastDeliveredAt: null,
  error: null,
});
/** Work Buddy is closed or unreachable; nothing else can be delivered this round. */
class LocalUnavailable extends Error {}
interface PreparedDay {
  hash: string;
  body: string;
  bytes: number;
}
export interface WorkBuddyProject {
  id: string;
  name: string;
  archived: boolean;
  color?: string;
}
export interface WorkBuddyRegistry {
  deviceId: string;
  workProjects: WorkBuddyProject[];
  browserProjects: Array<WorkBuddyProject & { sourceId: string }>;
  links: Array<{
    browserSourceId: string;
    browserProjectId: string;
    projectId: string | null;
    revision: number;
  }>;
  updatedAt: number | null;
  error?: string;
}
interface StoredConnection extends WorkBuddyConnection {
  sourceId: string;
  writeKey: string;
  digests: Record<string, string>;
  /** Day content hashes the server permanently refused; retried only once the day changes. */
  rejected?: Record<string, string>;
  /** Hash of the last folder catalog accepted by the server. */
  projectsDigest?: string;
  lastSyncedAt: number | null;
  error: string | null;
  /** Direct delivery to Work Buddy on this PC. */
  local?: LocalDelivery;
  cloudIntervalMinutes?: number;
  /** Earliest time for the next cloud backup upload. */
  nextCloudAt?: number;
}
type SyncProgress = Partial<
  Pick<
    StoredConnection,
    'digests' | 'rejected' | 'projectsDigest' | 'lastSyncedAt' | 'error' | 'nextCloudAt'
  >
> & { local?: Pick<LocalDelivery, 'digests' | 'lastDeliveredAt' | 'error'> };
/** Stops the whole run instead of continuing with the next day. */
class SyncAbort extends Error {}
const KEY = 'workBuddyActivityConnection';
async function sha256(text: string) {
  const bytes = new TextEncoder().encode(text);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('');
}
export function parseWorkBuddyConnection(text: string): WorkBuddyConnection {
  const values: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m) values[m[1]!] = m[2]!.replace(/^(['"])(.*)\1$/, '$2');
  }
  return {
    enabled: true,
    siteUrl: values.WORK_BUDDY_SITE_URL ?? '',
    deviceId: values.WORK_BUDDY_SOURCE_ID ?? '',
    writeKey: values.WORK_BUDDY_WRITE_KEY ?? '',
  };
}
export function cleanCloudRows(
  rows: ActivityInterval[],
  settings: TrackerSettings,
  sourceId: string,
  deviceId: string,
) {
  return rows.flatMap((row) => {
    const allowed = activityAddress(row.url, settings);
    if (!allowed) return [];
    const url = new URL(allowed);
    url.username = '';
    url.password = '';
    url.search = '';
    url.hash = '';
    return [
      {
        id: row.id,
        sourceId,
        deviceId,
        kind: 'browser' as const,
        state: 'active' as const,
        start: row.start,
        end: row.end,
        app: 'chrome.exe',
        title: settings.urlMode === 'domain' ? row.domain : row.title.slice(0, 500),
        url: url.href.slice(0, 2048),
        domain: row.domain,
        projectName: (row.project ?? [row.workspace, row.folder].filter(Boolean).join(' / ')).slice(
          0,
          500,
        ),
        ...((row.projectId ?? row.folderId)
          ? { browserProjectId: row.projectId ?? row.folderId }
          : {}),
      },
    ];
  });
}
/** Local-day boundaries travel with the envelope so consumers can reconstruct them. */
function timezoneFields(): { tzOffsetMinutes: number; timezone?: string } {
  const offset = new Date().getTimezoneOffset();
  let timezone: string | undefined;
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    /* Older runtimes report no zone name. */
  }
  return {
    tzOffsetMinutes: Number.isFinite(offset) ? offset : 0,
    ...(timezone && timezone.length <= 64 ? { timezone } : {}),
  };
}
export class WorkBuddySync {
  private pending?: Promise<unknown>;
  private stopped = false;
  constructor(
    private activity: ActivityService,
    private request: typeof fetch = (...args) => fetch(...args),
    private projectProvider?: () => Promise<WorkBuddyProject[]>,
  ) {}
  private async projectRequest(path: string, method: 'GET' | 'PUT', body?: unknown) {
    const connection = await this.stored();
    if (!connection.enabled) throw Error('Enable the Work Buddy connection first');
    const result = await this.request(connection.siteUrl + path, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${connection.writeKey}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!result.ok)
      throw Error(
        result.status === 409
          ? 'Project link changed in another app. Refresh projects and try again.'
          : `Project sync returned HTTP ${result.status}`,
      );
    return result.json();
  }
  async projects(refresh = true): Promise<WorkBuddyRegistry> {
    const connection = await this.stored(),
      cacheKey = 'workBuddyProjects:' + connection.siteUrl + ':' + connection.deviceId;
    if (!refresh)
      return (
        ((await chrome.storage.local.get(cacheKey))[cacheKey] as WorkBuddyRegistry | undefined) ?? {
          deviceId: connection.deviceId,
          workProjects: [],
          browserProjects: [],
          links: [],
          updatedAt: null,
        }
      );
    if (this.projectProvider) {
      // The folder catalog is re-sent only when its labels or paths changed.
      const projects = await this.projectProvider(),
        digest = await sha256(JSON.stringify(projects));
      if (connection.projectsDigest !== digest) {
        const receipt = (await this.projectRequest('/work-buddy/projects', 'PUT', {
          deviceId: connection.deviceId,
          sourceId: connection.sourceId,
          kind: 'browser',
          capturedAt: Date.now(),
          projects,
        })) as { accepted?: boolean } | null;
        // A stale catalog (server holds a newer capturedAt) is retried on the next sync.
        if (receipt?.accepted !== false) await this.save(connection, { projectsDigest: digest });
      }
    }
    const result = (await this.projectRequest(
      '/work-buddy/projects?deviceId=' + encodeURIComponent(connection.deviceId),
      'GET',
    )) as WorkBuddyRegistry;
    if (
      result.deviceId !== connection.deviceId ||
      !Array.isArray(result.links) ||
      !Array.isArray(result.workProjects) ||
      !Array.isArray(result.browserProjects)
    )
      throw Error('Invalid project catalog');
    await chrome.storage.local.set({ [cacheKey]: result });
    return result;
  }
  async linkProject(input: {
    browserProjectId: string;
    projectId: string | null;
    expectedRevision: number;
  }) {
    const connection = await this.stored();
    await this.projectRequest('/work-buddy/project-link', 'PUT', {
      deviceId: connection.deviceId,
      browserSourceId: connection.sourceId,
      browserProjectId: input.browserProjectId,
      projectId: input.projectId,
      expectedRevision: input.expectedRevision,
    });
    return this.projects();
  }
  private async stored(): Promise<StoredConnection> {
    return (
      ((await chrome.storage.local.get(KEY))[KEY] as StoredConnection | undefined) ?? {
        enabled: false,
        siteUrl: '',
        deviceId: '',
        sourceId: crypto.randomUUID(),
        writeKey: '',
        digests: {},
        lastSyncedAt: null,
        error: null,
      }
    );
  }
  /**
   * Merge sync progress into the connection currently in storage so a `configure()` that
   * landed during a long upload is not reverted. Per-deployment state is dropped when the
   * stored deployment or PC no longer matches the one this run uploaded to.
   */
  private async save(seen: StoredConnection, progress: SyncProgress) {
    const current = await this.stored();
    const same = current.siteUrl === seen.siteUrl && current.deviceId === seen.deviceId;
    const { digests, rejected, projectsDigest, local, ...rest } = progress;
    const sameLocal = current.local?.accessKey === seen.local?.accessKey;
    await chrome.storage.local.set({
      [KEY]: {
        ...current,
        ...rest,
        ...(same && digests ? { digests } : {}),
        ...(same && rejected ? { rejected } : {}),
        ...(same && projectsDigest !== undefined ? { projectsDigest } : {}),
        ...(local && sameLocal
          ? { local: { ...(current.local ?? emptyLocal()), ...local } }
          : {}),
      },
    });
  }
  async status() {
    const { writeKey, digests, rejected, projectsDigest, local, ...value } = await this.stored();
    return {
      ...value,
      cloudIntervalMinutes: value.cloudIntervalMinutes ?? DEFAULT_CLOUD_INTERVAL,
      hasKey: !!writeKey,
      syncing: !!this.pending,
      syncedDays: Object.keys(digests).length,
      rejectedDays: Object.keys(rejected ?? {}).length,
      local: {
        enabled: !!local?.enabled,
        hasKey: !!local?.accessKey,
        deliveredDays: Object.keys(local?.digests ?? {}).length,
        lastDeliveredAt: local?.lastDeliveredAt ?? null,
        error: local?.error ?? null,
      },
    };
  }
  async configure(input: WorkBuddyConnection) {
    if (this.pending) throw Error('Wait for Work Buddy sync to finish');
    if (
      !input ||
      typeof input.enabled !== 'boolean' ||
      typeof input.siteUrl !== 'string' ||
      typeof input.deviceId !== 'string' ||
      (input.cloudIntervalMinutes !== undefined &&
        !CLOUD_INTERVALS.includes(input.cloudIntervalMinutes as (typeof CLOUD_INTERVALS)[number]))
    )
      throw Error('Invalid Work Buddy connection');
    const value = await this.stored(),
      siteUrl = input.siteUrl.trim().replace(/\/+$/, '');
    const url = new URL(siteUrl);
    if (
      url.protocol !== 'https:' ||
      !/^[a-z0-9-]+(?:\.[a-z0-9-]+)?\.convex\.site$/.test(url.hostname) ||
      url.port ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    )
      throw Error('Use your https://deployment.convex.site URL');
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(input.deviceId))
      throw Error('Import the Work Buddy connection file to pair this PC');
    if (value.siteUrl && value.siteUrl !== siteUrl && !input.writeKey?.trim())
      throw Error('Enter the write key for the new deployment');
    const key = input.writeKey?.trim() || value.writeKey;
    if (input.enabled && key.length < 32) throw Error('A Work Buddy write key is required');
    const granted = await chrome.permissions.contains({ origins: [siteUrl + '/*'] });
    if (input.enabled && !granted) throw Error('Allow access to the Work Buddy server first');
    await chrome.storage.local.set({
      [KEY]: {
        ...value,
        enabled: input.enabled,
        siteUrl,
        deviceId: input.deviceId,
        writeKey: key,
        error: null,
        ...(input.cloudIntervalMinutes !== undefined
          ? { cloudIntervalMinutes: input.cloudIntervalMinutes, nextCloudAt: 0 }
          : {}),
        ...(value.siteUrl !== siteUrl || value.deviceId !== input.deviceId
          ? {
              digests: {},
              rejected: {},
              projectsDigest: undefined,
              lastSyncedAt: null,
              nextCloudAt: 0,
            }
          : {}),
      },
    });
    return this.status();
  }
  /**
   * Pairs direct delivery to Work Buddy on this PC. The access key is the one shown in
   * Work Buddy → Settings → Browser extension; the paired PC ID is read from Work Buddy itself.
   */
  async configureLocal(input: { enabled: boolean; accessKey?: string }) {
    if (this.pending) throw Error('Wait for Work Buddy sync to finish');
    if (
      !input ||
      typeof input.enabled !== 'boolean' ||
      (input.accessKey !== undefined && typeof input.accessKey !== 'string')
    )
      throw Error('Invalid local Work Buddy connection');
    const value = await this.stored(),
      current = value.local ?? emptyLocal();
    const accessKey = input.accessKey?.trim() || current.accessKey;
    if (input.enabled && accessKey.length < 16)
      throw Error('Paste the extension access key from Work Buddy settings');
    if (
      input.enabled &&
      !(await chrome.permissions.contains({ origins: [WORK_BUDDY_LOCAL_URL + '/*'] }))
    )
      throw Error('Allow access to Work Buddy on this PC first');
    let deviceId = value.deviceId;
    if (input.enabled) {
      const pair = (await this.localRequest('/activity/pair', 'GET', accessKey)) as {
        deviceId?: unknown;
      };
      if (typeof pair.deviceId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(pair.deviceId))
        throw Error('Work Buddy returned an invalid paired PC ID');
      if (value.deviceId && value.deviceId !== pair.deviceId)
        throw Error(
          `Work Buddy on this PC is paired as ${pair.deviceId}. Import the same connection file in both apps.`,
        );
      deviceId = pair.deviceId;
    }
    await chrome.storage.local.set({
      [KEY]: {
        ...value,
        deviceId,
        local: {
          ...current,
          enabled: input.enabled,
          accessKey,
          error: null,
          ...(accessKey !== current.accessKey ? { digests: {}, lastDeliveredAt: null } : {}),
        },
      },
    });
    return this.status();
  }
  private async localRequest(
    path: string,
    method: 'GET' | 'POST',
    accessKey: string,
    body?: string,
  ): Promise<unknown> {
    let response: Response;
    try {
      response = await this.request(WORK_BUDDY_LOCAL_URL + path, {
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
        headers: {
          'Content-Type': 'application/json',
          'X-Work-Buddy-Key': accessKey,
          'X-Work-Buddy-Client': 'nested-tab-manager',
        },
        ...(body ? { body } : {}),
      });
    } catch {
      throw new LocalUnavailable('Work Buddy is not running on this PC');
    }
    if (response.status === 401)
      throw Error('Work Buddy rejected the access key. Copy it again from Work Buddy settings.');
    if (!response.ok) {
      const refused = (await response.json().catch(() => null)) as { error?: string } | null;
      throw Error(
        refused?.error
          ? `Work Buddy refused: ${refused.error}`
          : `Work Buddy returned HTTP ${response.status}`,
      );
    }
    return response.json();
  }
  /** `force` uploads the cloud backup now; otherwise the backup waits for its cadence. */
  sync(force = false) {
    if (this.pending) return this.pending;
    this.pending = this.upload(force).finally(() => {
      this.pending = undefined;
    });
    return this.pending;
  }
  /**
   * Wait for any in-flight upload, then run exactly one upload that sees the current data.
   * Used after deletions, so the cloud backup is forced rather than waiting for its cadence.
   */
  async resync() {
    await this.pending?.catch(() => undefined);
    return this.sync(true);
  }
  private async upload(force: boolean) {
    const connection = await this.stored();
    const local = connection.local,
      localOn = !!local?.enabled,
      cloudOn = connection.enabled;
    if ((!localOn && !cloudOn) || this.stopped) return;
    const snapshot = await this.activity.withBackup(async (data) => ({
      settings: { ...data.settings },
      intervals: data.intervals.map((row) => ({ ...row })),
      capturedAt: Date.now(),
    }));
    const retentionDays = snapshot.settings.retentionDays || 90;
    const cutoffDay = shiftDay(localDay(), -(retentionDays - 1));
    const byDay = new Map<string, ActivityInterval[]>();
    for (const row of snapshot.intervals)
      if (row.day >= cutoffDay) {
        const list = byDay.get(row.day) ?? [];
        list.push(row);
        byDay.set(row.day, list);
      }
    // The same cleaned envelope goes to the local bridge and, later, to the cloud backup.
    const prepared = new Map<string, PreparedDay>();
    const prepare = async (day: string): Promise<PreparedDay> => {
      const cached = prepared.get(day);
      if (cached) return cached;
      const records = cleanCloudRows(
        byDay.get(day) ?? [],
        snapshot.settings,
        connection.sourceId,
        connection.deviceId,
      ).sort((a, b) => a.id.localeCompare(b.id));
      const hash = await sha256(JSON.stringify({ retentionDays, records }));
      const body = JSON.stringify({
        schemaVersion: 1,
        sourceId: connection.sourceId,
        deviceId: connection.deviceId,
        kind: 'browser',
        day,
        capturedAt: snapshot.capturedAt,
        retentionDays,
        records,
        ...timezoneFields(),
      });
      const value = { hash, body, bytes: new TextEncoder().encode(body).length };
      prepared.set(day, value);
      return value;
    };
    if (localOn && local) await this.deliverLocal(connection, local, byDay, cutoffDay, prepare);
    if (cloudOn && (force || Date.now() >= (connection.nextCloudAt ?? 0)))
      await this.uploadCloud(connection, byDay, cutoffDay, prepare);
  }
  private async deliverLocal(
    connection: StoredConnection,
    local: LocalDelivery,
    byDay: Map<string, ActivityInterval[]>,
    cutoffDay: string,
    prepare: (day: string) => Promise<PreparedDay>,
  ) {
    const digests = { ...local.digests };
    let error: string | null = null,
      deliveredAt: number | null = null;
    // Empty replacements propagate local deletions and privacy exclusions, as with the cloud.
    const days = [...new Set([localDay(), ...byDay.keys(), ...Object.keys(digests)])]
      .filter((day) => day >= cutoffDay)
      .sort();
    for (const day of days) {
      if (this.stopped) return;
      const { hash, body, bytes } = await prepare(day);
      if (digests[day] === hash) continue;
      if (bytes > 5 * 1024 * 1024) {
        error ??= `Browser activity for ${day} exceeds the 5 MB limit`;
        continue;
      }
      try {
        const receipt = (await this.localRequest('/activity', 'POST', local.accessKey, body)) as {
          day?: unknown;
        };
        if (receipt.day !== day) throw Error('Invalid Work Buddy delivery confirmation');
        digests[day] = hash;
        deliveredAt = Date.now();
      } catch (dayError) {
        error ??= dayError instanceof Error ? dayError.message : String(dayError);
        // Work Buddy is closed: later days cannot be delivered either; retry on the next alarm.
        if (dayError instanceof LocalUnavailable) break;
      }
    }
    for (const day of Object.keys(digests)) if (day < cutoffDay) delete digests[day];
    await this.save(connection, {
      local: { digests, lastDeliveredAt: deliveredAt ?? local.lastDeliveredAt, error },
    });
  }
  private async uploadCloud(
    connection: StoredConnection,
    byDay: Map<string, ActivityInterval[]>,
    cutoffDay: string,
    prepare: (day: string) => Promise<PreparedDay>,
  ) {
    const digests = { ...connection.digests },
      rejected = { ...(connection.rejected ?? {}) };
    let error: string | null = null,
      syncedAt: number | null = null;
    try {
      // Empty replacements propagate local deletions and privacy exclusions on the next sync.
      const days = [...new Set([localDay(), ...byDay.keys(), ...Object.keys(digests)])]
        .filter((day) => day >= cutoffDay)
        .sort();
      for (const day of Object.keys(rejected)) if (!days.includes(day)) delete rejected[day];
      for (const day of days) {
        if (this.stopped) return;
        // One refused day must not block the remaining days; the first failure is reported.
        try {
          const { hash, body, bytes } = await prepare(day);
          if (digests[day] === hash || rejected[day] === hash) continue;
          if (bytes > 5 * 1024 * 1024) {
            rejected[day] = hash;
            throw Error('Browser activity day exceeds the 5 MB sync limit');
          }
          let response: Response;
          try {
            response = await this.request(connection.siteUrl + '/work-buddy/activity', {
              method: 'PUT',
              redirect: 'error',
              signal: AbortSignal.timeout(20000),
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${connection.writeKey}`,
              },
              body,
            });
          } catch (cause) {
            // No response at all (offline, timeout): later days cannot succeed either.
            throw new SyncAbort(cause instanceof Error ? cause.message : String(cause));
          }
          if (!response.ok) {
            const refused = (await response.json().catch(() => null)) as {
              error?: string;
              detail?: string;
            } | null;
            const known = [
              'Invalid activity day',
              'Activity is outside retention',
              'Activity day exceeds 5 MB',
            ];
            const details = [
              'Invalid activity envelope',
              'Invalid activity record',
              'Activity outside labelled day',
              'Invalid activity context',
              'Invalid URL',
              'Activity day is in the future',
            ];
            const detail =
              refused && known.includes(refused.error ?? '')
                ? `: ${refused.error}${details.includes(refused.detail ?? '') ? ` (${refused.detail})` : ''}`
                : '';
            if (response.status === 401) throw new SyncAbort('Work Buddy write key was rejected');
            // Other client errors are permanent for this content; retry only when the day changes.
            if (response.status >= 400 && response.status < 500) rejected[day] = hash;
            throw Error(`Work Buddy sync returned HTTP ${response.status} for ${day}${detail}`);
          }
          const receipt = await response.json();
          if (
            receipt.sourceId !== connection.sourceId ||
            receipt.day !== day ||
            !Number.isFinite(receipt.syncedAt)
          )
            throw Error('Invalid Work Buddy sync confirmation');
          // The server kept a newer upload (clock step); the day stays pending for the next sync.
          if (receipt.accepted === false)
            throw Error(`Work Buddy holds a newer upload for ${day}; retrying on the next sync`);
          digests[day] = hash;
          delete rejected[day];
          await this.save(connection, { digests, rejected });
        } catch (dayError) {
          if (dayError instanceof SyncAbort) throw dayError;
          error ??= dayError instanceof Error ? dayError.message : String(dayError);
        }
      }
      for (const day of Object.keys(digests)) if (day < cutoffDay) delete digests[day];
      for (const day of Object.keys(rejected)) if (day < cutoffDay) delete rejected[day];
      if (error === null) syncedAt = Date.now();
      if (this.projectProvider)
        try {
          await this.projects();
        } catch (projectError) {
          error ??= projectError instanceof Error ? projectError.message : String(projectError);
        }
    } catch (runError) {
      error ??= runError instanceof Error ? runError.message : 'Work Buddy sync failed';
    }
    // A failed backup retries in five minutes; a successful one waits for the configured cadence.
    const interval = connection.cloudIntervalMinutes ?? DEFAULT_CLOUD_INTERVAL;
    await this.save(connection, {
      digests,
      rejected,
      error,
      nextCloudAt: Date.now() + (error === null ? interval : 5) * 60000,
      ...(syncedAt !== null ? { lastSyncedAt: syncedAt } : {}),
    });
  }
}
