import type { ActivityInterval, activitySummaryPayload } from './activity';
import { ancestors, subtree, type State } from './model';

export function projectDuration(state: State, rows: ActivityInterval[], folderId: string) {
  const ids = new Set(
    subtree(state, folderId)
      .filter((n) => n.type === 'folder')
      .map((n) => n.id),
  );
  const path = ancestors(state, folderId)
    .reverse()
    .map((n) => n.title)
    .join(' / ');
  return rows.reduce((sum, row) => {
    const id = row.projectId ?? row.folderId;
    const label = row.project ?? (row.folder ? `${row.workspace} / ${row.folder}` : '');
    const matches = id ? ids.has(id) : label === path || label.startsWith(path + ' / ');
    return sum + (matches ? Math.max(0, row.end - row.start) : 0);
  }, 0);
}

export async function activityDigest(
  payload: ReturnType<typeof activitySummaryPayload>,
  language: string,
) {
  const bytes = new TextEncoder().encode(JSON.stringify({ payload, language }));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('');
}

/** Only collapse adjacent brief visits in the same context; keep every raw row. */
export function compactActivity(rows: ActivityInterval[]) {
  const groups: ActivityInterval[][] = [];
  for (const row of [...rows].sort((a, b) => a.start - b.start)) {
    const group = groups.at(-1),
      prior = group?.at(-1);
    if (
      prior &&
      prior.end === row.start &&
      prior.domain === row.domain &&
      prior.folder === row.folder &&
      prior.folderId === row.folderId &&
      prior.workspace === row.workspace &&
      prior.projectId === row.projectId &&
      prior.end - prior.start < 10000 &&
      row.end - row.start < 10000
    )
      group!.push(row);
    else groups.push([row]);
  }
  return groups;
}
