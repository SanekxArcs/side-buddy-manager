import { matchesRule } from './rules';
import type { FolderRule, State, TreeNode } from './model';

export interface RuleSuggestion {
  folderId: string;
  kind: FolderRule['kind'];
  pattern: string;
  /** Tabs in the folder the rule would cover. */
  covers: number;
}

const MIN_COVERED = 2;
const MAX_PER_FOLDER = 3;

/** Candidate patterns one address can be routed by, from broad to specific. */
export function candidatePatterns(
  url: string,
): Array<{ kind: FolderRule['kind']; pattern: string }> {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return [];
  }
  if (!/^https?:$/.test(u.protocol)) return [];
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const out: Array<{ kind: FolderRule['kind']; pattern: string }> = [
    { kind: 'domain', pattern: host },
  ];
  // A url rule is looked up in the whole address, so it needs the port a domain rule ignores.
  const site = u.port ? `${host}:${u.port}` : host;
  // Path prefixes: host/a, host/a/b, … so ids inside the path (/projects/849226) become patterns.
  const segments = u.pathname.split('/').filter(Boolean);
  for (let i = 1; i <= segments.length; i++) {
    const prefix = `${site}/${segments.slice(0, i).join('/')}`;
    // A trailing file-like segment (edit, index.html) rarely identifies a project on its own.
    if (i === segments.length && /^[a-z_-]+(\.\w+)?$/i.test(segments[i - 1]!) && i > 1) continue;
    out.push({ kind: 'url', pattern: prefix });
  }
  // Query parameters whose value looks like an id (tracker_id=349277-1074555).
  for (const [key, value] of u.searchParams)
    if (value.length >= 3 && value.length <= 64 && /\d/.test(value) && /^[\w.-]+$/.test(value))
      out.push({ kind: 'url', pattern: `${key}=${value}` });
  return out;
}

/** The folder a tab is filed in, or null for tabs at a workspace root. */
function folderOf(byId: Map<string, TreeNode>, n: TreeNode): string | null {
  const parent = n.parentId ? byId.get(n.parentId) : undefined;
  return parent?.type === 'folder' ? parent.id : null;
}

/**
 * Rules the library itself implies: a domain or address part shared by two or more tabs of
 * one folder and used by no tab anywhere else. Broad patterns win over specific ones, and
 * patterns an existing rule already covers are left out. No network, no AI.
 */
export function suggestRules(s: State, onlyFolderId?: string): RuleSuggestion[] {
  const byId = new Map(s.nodes.map((n) => [n.id, n]));
  const archived = new Set<string>();
  for (const n of s.nodes)
    if ((n.type === 'folder' && n.archived) || (n.parentId && archived.has(n.parentId)))
      archived.add(n.id);
  const tabs = s.nodes.filter((n) => n.type === 'tab' && !!(n.home?.url ?? n.url));
  // candidate key -> folder (or '') -> tab ids
  const hits = new Map<string, Map<string, Set<string>>>();
  for (const n of tabs) {
    const folder = folderOf(byId, n) ?? '';
    for (const c of candidatePatterns(n.home?.url ?? n.url!)) {
      const key = `${c.kind}:${c.pattern}`;
      const perFolder = hits.get(key) ?? new Map<string, Set<string>>();
      const ids = perFolder.get(folder) ?? new Set<string>();
      ids.add(n.id);
      perFolder.set(folder, ids);
      hits.set(key, perFolder);
    }
  }
  const existing = (s.rules ?? []).filter((r) => r.enabled);
  const out: RuleSuggestion[] = [];
  const folders = s.nodes.filter(
    (n) => n.type === 'folder' && !archived.has(n.id) && (!onlyFolderId || n.id === onlyFolderId),
  );
  for (const folder of folders) {
    const exclusive: Array<RuleSuggestion & { ids: Set<string> }> = [];
    for (const [key, perFolder] of hits) {
      const ids = perFolder.get(folder.id);
      if (!ids || ids.size < MIN_COVERED) continue;
      if ([...perFolder.keys()].some((f) => f !== folder.id)) continue;
      const at = key.indexOf(':');
      const kind = key.slice(0, at) as FolderRule['kind'];
      const pattern = key.slice(at + 1);
      // Already routed here by a rule that matches every covered tab.
      const covered = existing.some(
        (r) =>
          r.folderId === folder.id &&
          [...ids].every((id) => matchesRule(r, byId.get(id)!.home?.url ?? byId.get(id)!.url!)),
      );
      if (covered) continue;
      exclusive.push({ folderId: folder.id, kind, pattern, covers: ids.size, ids });
    }
    // Most tabs first, then the shortest pattern; later candidates must add new tabs.
    exclusive.sort(
      (a, b) =>
        b.covers - a.covers ||
        Number(a.kind === 'url') - Number(b.kind === 'url') ||
        a.pattern.length - b.pattern.length,
    );
    const taken = new Set<string>();
    for (const c of exclusive) {
      if (out.filter((x) => x.folderId === folder.id).length >= MAX_PER_FOLDER) break;
      if ([...c.ids].every((id) => taken.has(id))) continue;
      for (const id of c.ids) taken.add(id);
      out.push({ folderId: c.folderId, kind: c.kind, pattern: c.pattern, covers: c.covers });
    }
  }
  return out;
}
