import type { ActivityService } from './activity-service';
import { activityAddress, localDay, type ActivityInterval, type TrackerSettings } from './activity';

export interface WorkBuddyConnection {
  enabled: boolean;
  siteUrl: string;
  deviceId: string;
  writeKey?: string;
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
  lastSyncedAt: number | null;
  error: string | null;
}
const KEY = 'workBuddyActivityConnection';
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
    if (this.projectProvider)
      await this.projectRequest('/work-buddy/projects', 'PUT', {
        deviceId: connection.deviceId,
        sourceId: connection.sourceId,
        kind: 'browser',
        capturedAt: Date.now(),
        projects: await this.projectProvider(),
      });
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
  async status() {
    const { writeKey, digests, ...value } = await this.stored();
    return {
      ...value,
      hasKey: !!writeKey,
      syncing: !!this.pending,
      syncedDays: Object.keys(digests).length,
    };
  }
  async configure(input: WorkBuddyConnection) {
    if (this.pending) throw Error('Wait for Work Buddy sync to finish');
    if (
      !input ||
      typeof input.enabled !== 'boolean' ||
      typeof input.siteUrl !== 'string' ||
      typeof input.deviceId !== 'string'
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
        ...(value.siteUrl !== siteUrl || value.deviceId !== input.deviceId
          ? { digests: {}, lastSyncedAt: null }
          : {}),
      },
    });
    return this.status();
  }
  sync() {
    if (this.pending) return this.pending;
    this.pending = this.upload().finally(() => {
      this.pending = undefined;
    });
    return this.pending;
  }
  private async upload() {
    const connection = await this.stored();
    if (!connection.enabled || this.stopped) return;
    try {
      const snapshot = await this.activity.withBackup(async (data) => ({
        settings: { ...data.settings },
        intervals: data.intervals.map((row) => ({ ...row })),
        capturedAt: Date.now(),
      }));
      const retentionDays = snapshot.settings.retentionDays || 90;
      const cutoff = new Date(Date.now() - (retentionDays - 1) * 86400000);
      const cutoffDay = localDay(cutoff.getTime());
      const byDay = new Map<string, ActivityInterval[]>();
      for (const row of snapshot.intervals)
        if (row.day >= cutoffDay) {
          const list = byDay.get(row.day) ?? [];
          list.push(row);
          byDay.set(row.day, list);
        }
      // Empty replacements propagate local deletions and privacy exclusions on the next sync.
      const days = [...new Set([localDay(), ...byDay.keys(), ...Object.keys(connection.digests)])]
        .filter((day) => day >= cutoffDay)
        .sort();
      for (const day of days) {
        if (this.stopped) return;
        const records = cleanCloudRows(
          byDay.get(day) ?? [],
          snapshot.settings,
          connection.sourceId,
          connection.deviceId,
        ).sort((a, b) => a.id.localeCompare(b.id));
        const bytes = new TextEncoder().encode(JSON.stringify({ retentionDays, records }));
        const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
          .map((v) => v.toString(16).padStart(2, '0'))
          .join('');
        if (connection.digests[day] === hash) continue;
        const body = JSON.stringify({
          schemaVersion: 1,
          sourceId: connection.sourceId,
          deviceId: connection.deviceId,
          kind: 'browser',
          day,
          capturedAt: snapshot.capturedAt,
          retentionDays,
          records,
        });
        if (new TextEncoder().encode(body).length > 5 * 1024 * 1024)
          throw Error('Browser activity day exceeds the 5 MB sync limit');
        const response = await this.request(connection.siteUrl + '/work-buddy/activity', {
          method: 'PUT',
          redirect: 'error',
          signal: AbortSignal.timeout(20000),
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${connection.writeKey}`,
          },
          body,
        });
        if (!response.ok) {
          const rejected = (await response.json().catch(() => null)) as {
            error?: string;
            detail?: string;
          } | null;
          const known = [
            'Invalid activity day',
            'Activity is outside retention',
            'Activity day exceeds 5 MB',
          ];
          const detail =
            rejected && known.includes(rejected.error ?? '')
              ? `: ${rejected.error}${['Invalid activity envelope', 'Invalid activity record', 'Activity outside labelled day', 'Invalid activity context', 'Invalid URL'].includes(rejected.detail ?? '') ? ' (' + rejected.detail + ')' : ''}`
              : '';
          throw Error(
            response.status === 401
              ? 'Work Buddy write key was rejected'
              : `Work Buddy sync returned HTTP ${response.status} for ${day}${detail}`,
          );
        }
        const receipt = await response.json();
        if (
          receipt.sourceId !== connection.sourceId ||
          receipt.day !== day ||
          !Number.isFinite(receipt.syncedAt)
        )
          throw Error('Invalid Work Buddy sync confirmation');
        connection.digests[day] = hash;
        await chrome.storage.local.set({ [KEY]: connection });
      }
      connection.digests = Object.fromEntries(
        Object.entries(connection.digests).filter(([day]) => day >= cutoffDay),
      );
      connection.lastSyncedAt = Date.now();
      connection.error = null;
      if (this.projectProvider)
        try {
          await this.projects();
        } catch (error) {
          connection.error = error instanceof Error ? error.message : String(error);
        }
    } catch (error) {
      connection.error = error instanceof Error ? error.message : 'Work Buddy sync failed';
    }
    await chrome.storage.local.set({ [KEY]: connection });
  }
}
