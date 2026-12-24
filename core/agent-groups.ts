import type { State, TreeNode } from './model';

/** Agents (Claude in Chrome and the like) name their tab groups "✅ Task" or "⌛ Task". */
const EMOJI_START = /^\s*\p{Extended_Pictographic}/u;
/** Or plainly "Claude" or "Claude (MCP)". */
const CLAUDE = /^\s*claude(\s*\([^)]*\))?\s*$/i;
type Parents = { get(id: string): TreeNode | undefined };

/**
 * A top-level folder that came from a Chrome tab group an agent opened: imported from
 * Chrome and titled with a leading emoji. `agentGroup` on the folder overrides the guess
 * either way. Archived and pinned folders, and folders moved into another folder, are the
 * user's own and stay where they are.
 */
export function isAgentGroup(s: Pick<State, 'agentGroups'>, n: TreeNode, byId: Parents): boolean {
  if (n.type !== 'folder' || n.archived || n.pinnedFolder || !n.parentId) return false;
  if (byId.get(n.parentId)?.type !== 'workspace') return false;
  if (n.agentGroup !== undefined) return n.agentGroup;
  return s.agentGroups !== false && !!n.importedGroup && EMOJI_START.test(n.title);
}
export function agentGroups(s: State, workspaceId?: string): TreeNode[] {
  const byId = new Map(s.nodes.map((n) => [n.id, n]));
  return s.nodes.filter(
    (n) => (!workspaceId || n.parentId === workspaceId) && isAgentGroup(s, n, byId),
  );
}
/**
 * Chrome groups agents work in, by group id. The tabs there are the agent's business: no
 * duplicate check, blank tab cleanup or routing rule touches them, also with the Agents
 * section off. A group kept in one of the user's own folders is not an agent's. A group
 * named just "Claude" counts here, but stays among the folders: nothing in it is removed.
 */
export function agentChromeGroups(
  s: Pick<State, 'nodes' | 'mappings'>,
  groups: { id: number; title?: string }[],
): Set<number> {
  const byId = new Map(s.nodes.map((n) => [n.id, n]));
  const named = (title: string) => EMOJI_START.test(title) || CLAUDE.test(title);
  const folders = new Map(s.mappings.map((m) => [m.groupId, byId.get(m.folderId)]));
  return new Set(
    groups
      .filter((g) => {
        const folder = folders.get(g.id);
        // Chrome may know a new title before the folder does.
        const title = g.title || folder?.title || '';
        if (!folder) return named(title);
        if (folder.agentGroup !== undefined) return folder.agentGroup;
        return (
          !!folder.importedGroup &&
          byId.get(folder.parentId ?? '')?.type === 'workspace' &&
          named(title)
        );
      })
      .map((g) => g.id),
  );
}
/** Changes whenever the agent renames its group or opens, closes or navigates a tab in it. */
export function agentActivityKey(title: string, urls: string[]): string {
  let hash = 5381;
  const text = [title, ...urls].join('\n');
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  return `${urls.length}:${hash}`;
}
