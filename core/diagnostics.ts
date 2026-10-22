import type { State } from './model';
import type { ActivityBackup } from './full-backup-format';
/** Allowlisted counts only: never copy user records, identifiers or settings objects. */
export function diagnostics(tree: State, activity: ActivityBackup, version: string) {
  return {
    kind: 'nested-tabs-diagnostics',
    formatVersion: 1,
    appVersion: version,
    library: {
      workspaces: tree.nodes.filter((n) => n.type === 'workspace').length,
      folders: tree.nodes.filter((n) => n.type === 'folder').length,
      tabs: tree.nodes.filter((n) => n.type === 'tab').length,
      openTabs: tree.bindings.length,
      rules: tree.rules?.length ?? 0,
      history: tree.history?.length ?? 0,
      redo: tree.redo?.length ?? 0,
      trash: tree.trash?.length ?? 0,
      snapshots: tree.snapshots?.length ?? 0,
    },
    activity: {
      intervals: activity.intervals.length,
      recaps: activity.summaries.length,
      days: new Set(activity.intervals.map((r) => r.day)).size,
      totalMs: activity.intervals.reduce((sum, row) => sum + Math.max(0, row.end - row.start), 0),
      enabled: activity.settings.enabled,
      addressDetail: activity.settings.urlMode,
      retentionDays: activity.settings.retentionDays,
      excludedDomainCount: activity.settings.excludedDomains.length,
    },
  };
}
