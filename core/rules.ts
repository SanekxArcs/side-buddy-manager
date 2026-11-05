import { type FolderRule, type State, type TreeNode } from './model';

export function normalizePattern(kind: FolderRule['kind'], pattern: string): string {
  const value = pattern.trim();
  if (!value || value.length > 2048)
    throw new Error('Enter a domain or part of a URL (up to 2048 characters).');
  if (kind === 'url') return value;
  let host: string;
  try {
    host = new URL(value.includes('://') ? value : `https://${value}`).hostname.toLowerCase();
  } catch {
    throw new Error('Enter a valid domain, such as youtube.com.');
  }
  if (!host || /[\s/*]/.test(host)) throw new Error('Enter a valid domain.');
  return host;
}
export function matchesRule(rule: FolderRule, url: string): boolean {
  if (!rule.enabled) return false;
  if (rule.kind === 'url') return url.includes(rule.pattern);
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === rule.pattern || host.endsWith(`.${rule.pattern}`);
  } catch {
    return false;
  }
}
export const compareRules = (a: FolderRule, b: FolderRule) =>
  a.priority - b.priority || b.pattern.length - a.pattern.length || a.id.localeCompare(b.id);

/** A stale-review guard, not a security boundary. Includes protected tabs and destinations. */
export function routingFingerprint(s: State): string {
  const value = JSON.stringify([
    s.nodes.map((n) => [
      n.id,
      n.type,
      n.parentId,
      n.type === 'tab' ? n.customTitle : n.title,
      n.url,
      n.home ? [n.home.url, n.home.title, n.home.pinned, n.home.at, n.home.allowTemporary] : null,
      n.autoRouteDisabled,
    ]),
    (s.rules ?? []).map((r) => [r.id, r.folderId, r.kind, r.pattern, r.enabled, r.priority]),
  ]);
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < value.length; i++) {
    a = Math.imul(a ^ value.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ value.charCodeAt(i);
  }
  return `${value.length}:${a >>> 0}:${b >>> 0}`;
}

export function previewRules(s: State, draft?: FolderRule) {
  const folders = new Set(s.nodes.filter((n) => n.type === 'folder').map((n) => n.id));
  const rules = (
    draft ? [...(s.rules ?? []).filter((r) => r.id !== draft.id), draft] : (s.rules ?? [])
  )
    .filter((r) => r.enabled && folders.has(r.folderId))
    .sort(compareRules);
  return s.nodes
    .filter((n) => n.type === 'tab' && n.url)
    .flatMap((n) => {
      const matches = rules.filter((r) => matchesRule(r, n.url!));
      if (!matches.length) return [];
      const protectedTab = !!n.home || !!n.autoRouteDisabled;
      return [
        {
          node: n,
          matches,
          winner: matches[0]!,
          protected: protectedTab,
          moves: !protectedTab && n.parentId !== matches[0]!.folderId,
        },
      ];
    });
}
export function ruleDestination(s: State, n: TreeNode): string | undefined {
  if (n.type !== 'tab' || n.home || n.autoRouteDisabled || !n.url || !s.rules?.length) return;
  const folders = new Set(s.nodes.filter((f) => f.type === 'folder').map((f) => f.id));
  return [...s.rules]
    .filter((r) => folders.has(r.folderId) && matchesRule(r, n.url!))
    .sort(compareRules)[0]?.folderId;
}
