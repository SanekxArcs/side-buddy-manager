import { MAX_URL_CHARS, statusColor } from './model';
import { z } from 'zod';
import {
  ensureStatuses,
  INBOX,
  initialState,
  uid,
  reopenable,
  subtree,
  type State,
  type TreeNode,
} from './model';

export const nodeSchema = z
  .object({
    id: z.string().min(1).max(128),
    parentId: z.string().max(128).nullable(),
    type: z.enum(['workspace', 'folder', 'tab']),
    title: z.string().min(1).max(500),
    position: z.number().finite().nonnegative(),
    pinTile: z
      .object({
        x: z.number().int().min(0).max(11),
        y: z.number().int().min(0).max(50000),
        w: z.number().int().min(1).max(12),
        h: z.number().int().min(1).max(8),
      })
      .strict()
      .optional(),
    pinGrid: z
      .object({
        columns: z.number().int().min(2).max(12),
        rows: z.number().int().min(1).max(24),
        keepAspect: z.boolean().optional(),
      })
      .strict()
      .optional(),
    pinOrder: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    expanded: z.boolean(),
    color: z.enum(['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange']),
    nativeEnabled: z.boolean(),
    importedGroup: z.boolean().optional(),
    closePolicy: z.enum(['ask', 'save', 'remove']),
    url: z.string().max(MAX_URL_CHARS).optional(),
    pageTitle: z.string().max(500).optional(),
    customTitle: z.string().max(500).optional(),
    home: z
      .object({
        url: z.string().min(1).max(MAX_URL_CHARS),
        title: z.string().max(500),
        pinned: z.boolean(),
        at: z.number().finite(),
        allowTemporary: z.boolean().optional(),
        auto: z.boolean().optional(),
      })
      .strict()
      .optional(),
    icon: z
      .string()
      .max(65536)
      .refine(
        (v) => v.length <= 16 || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
        'Use an emoji or a PNG/JPEG/WebP icon.',
      )
      .optional(),
    status: z.string().max(40).optional(),
    colorByStatus: z.boolean().optional(),
    notes: z.string().max(10000).optional(),
    favorite: z.boolean().optional(),
    essential: z.boolean().optional(),
    keepOpen: z.boolean().optional(),
    keepAwake: z.boolean().optional(),
    archived: z.boolean().optional(),
    agentGroup: z.boolean().optional(),
    borrowedFrom: z
      .object({ parentId: z.string().max(128), beforeId: z.string().max(128).optional() })
      .strict()
      .optional(),
    autoRouteDisabled: z.boolean().optional(),
    placedIn: z.string().max(128).optional(),
    lastAccessed: z.number().finite().optional(),
    openedFrom: z.string().max(128).optional(),
    pinSource: z.string().max(128).optional(),
    pinnedFolder: z.boolean().optional(),
    reviewedAt: z.number().finite().optional(),
    pending: z.boolean().optional(),
    updatedAt: z.number().finite(),
  })
  .strict();
export const ruleSchema = z
  .object({
    id: z.string().min(1).max(128),
    folderId: z.string().min(1).max(128),
    kind: z.enum(['domain', 'url']),
    pattern: z.string().min(1).max(2048),
    enabled: z.boolean(),
    priority: z.number().finite(),
  })
  .strict();
export const librarySchema = z
  .object({
    version: z.literal(1),
    statuses: z
      .array(
        z
          .object({
            id: z.string().min(1).max(128),
            name: z.string().trim().min(1).max(40),
            color: z.enum([
              'grey',
              'blue',
              'red',
              'yellow',
              'green',
              'pink',
              'purple',
              'cyan',
              'orange',
            ]),
          })
          .strict(),
      )
      .max(200)
      .optional(),
    nodes: z.array(nodeSchema).max(50000),
    rules: z.array(ruleSchema).max(5000).optional(),
  })
  .strict();
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
export function exportBackup(s: State, workspaceId?: string): string {
  const nodes = workspaceId ? subtree(s, workspaceId) : s.nodes;
  if (workspaceId && nodes[0]?.type !== 'workspace') throw Error('Choose a workspace to export.');
  const ids = new Set(nodes.map((n) => n.id));
  const text = JSON.stringify(
    {
      version: 1,
      nodes: nodes.map((n) => ({ ...n, pending: false })),
      rules: (s.rules ?? []).filter((r) => ids.has(r.folderId)),
      statuses: s.statuses ?? [],
    },
    null,
    2,
  );
  // Never offer a download that this version cannot restore.
  try {
    parseBackup(text);
  } catch (error) {
    throw Error(
      'Cannot create a restorable backup. Try exporting one workspace. ' +
        (error instanceof Error ? error.message : String(error)),
    );
  }
  return text;
}
export function parseBackup(text: string): TreeNode[] {
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES)
    throw new Error('Backup exceeds 20 MB.');
  const { nodes, rules, statuses } = librarySchema.parse(JSON.parse(text));
  validateTree(nodes, rules, statuses);
  return nodes;
}
export function validateTree(
  nodes: TreeNode[],
  rules?: State['rules'],
  statuses?: State['statuses'],
  subtreeRoot?: string,
): void {
  if (
    statuses &&
    (new Set(statuses.map((v) => v.id)).size !== statuses.length ||
      new Set(statuses.map((v) => v.name.toLocaleLowerCase())).size !== statuses.length)
  )
    throw Error('Duplicate status IDs or names.');
  const byId = new Map(nodes.map((n) => [n.id, n]));
  if (byId.size !== nodes.length) throw new Error('Duplicate item IDs.');
  if (new Set((rules ?? []).map((r) => r.id)).size !== (rules ?? []).length)
    throw new Error('Duplicate rule IDs.');
  for (const r of rules ?? [])
    if (byId.get(r.folderId)?.type !== 'folder')
      throw new Error('A routing rule must target a folder.');
  for (const n of nodes) {
    if (
      n.type === 'workspace'
        ? n.parentId !== null
        : (!n.parentId || !byId.has(n.parentId)) && !(n.id === subtreeRoot && n.type === 'folder')
    )
      throw new Error('Invalid parent.');
    if (n.parentId && byId.get(n.parentId)?.type === 'tab')
      throw new Error('A tab cannot be a parent.');
    if (n.type === 'tab' && !n.url) throw new Error('A saved tab needs a URL.');
    if (n.type !== 'folder' && n.nativeEnabled)
      throw new Error('Only folders can map native groups.');
  }
  // Linear validation, including very deep trees without recursive calls.
  const done = new Set<string>();
  for (const node of nodes) {
    const chain = new Set<string>();
    let n: TreeNode | undefined = node;
    while (n && !done.has(n.id)) {
      if (chain.has(n.id)) throw new Error('Backup contains a cycle.');
      chain.add(n.id);
      n = n.parentId ? byId.get(n.parentId) : undefined;
    }
    chain.forEach((id) => done.add(id));
  }
}
export function importBackup(s: State, text: string): void {
  const trial = structuredClone(s);
  mergeBackup(trial, text);
  // Check combined capacity as well as the incoming file, before committing.
  exportBackup(trial);
  Object.assign(s, trial);
}
/** Points openedFrom, pinSource and placedIn at the imported ids; drops links outside the file. */
function remapLinks(n: TreeNode, ids: Map<string, string>): void {
  // Imported entries are not open tabs, so there is no agent group to return them from.
  delete n.borrowedFrom;
  for (const key of ['openedFrom', 'pinSource', 'placedIn'] as const) {
    const id = n[key];
    if (!id) continue;
    const next = ids.get(id);
    if (next) n[key] = next;
    else delete n[key];
  }
}
function mergeBackup(s: State, text: string): void {
  const nodes = parseBackup(text); // Validate everything before changing state.
  const incoming = librarySchema.parse(JSON.parse(text));
  ensureStatuses(s);
  const names = new Set(s.statuses!.map((v) => v.name.toLocaleLowerCase()));
  for (const definition of incoming.statuses ?? []) names.add(definition.name.toLocaleLowerCase());
  for (const node of nodes) if (node.status) names.add(node.status.toLocaleLowerCase());
  if (names.size > 200) throw Error('Import would exceed 200 statuses.');
  for (const definition of incoming.statuses ?? []) {
    const existing = s.statuses!.find(
      (v) => v.name.toLocaleLowerCase() === definition.name.toLocaleLowerCase(),
    );
    if (existing) {
      for (const n of nodes) if (n.status === definition.name) n.status = existing.name;
    } else s.statuses!.push({ ...definition, id: uid() });
  }
  const ids = new Map(nodes.map((n) => [n.id, uid()]));
  // Merge only: imported items are always saved and never operate on current tabs.
  for (const n of nodes) {
    const copy: TreeNode = {
      ...n,
      id: ids.get(n.id)!,
      parentId: n.parentId ? ids.get(n.parentId)! : null,
      pending: false,
      ...(n.type === 'tab' && n.url && reopenable(n.url)
        ? {
            home: n.home ?? { url: n.url, title: n.title, pinned: false, at: Date.now() },
            customTitle: n.customTitle ?? n.title,
          }
        : {}),
    };
    remapLinks(copy, ids);
    s.nodes.push(copy);
  }
  if (!s.nodes.some((n) => n.id === INBOX)) s.nodes.push(initialState().nodes[0]!);
  ensureStatuses(s);
  const importedIds = new Set<string>(ids.values());
  for (const n of s.nodes)
    if (importedIds.has(n.id) && n.status && n.colorByStatus)
      n.color = statusColor(s, n.status) ?? n.color;
  s.rules ??= [];
  s.rules.push(
    ...(incoming.rules ?? []).map((r) => ({
      ...r,
      id: uid(),
      folderId: ids.get(r.folderId)!,
      enabled: false,
    })),
  );
}
