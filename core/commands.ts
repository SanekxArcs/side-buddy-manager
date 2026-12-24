import { z } from 'zod';
import type { Command } from './engine';
import { CLOSED_IN_CHROME } from './model';

const id = z.string().min(1).max(128);
const color = z.enum([
  'grey',
  'blue',
  'red',
  'yellow',
  'green',
  'pink',
  'purple',
  'cyan',
  'orange',
]);
const name = z.string().trim().min(1).max(500);
const tile = z
  .object({
    x: z.number().int().min(0).max(11),
    y: z.number().int().min(0).max(9999),
    w: z.number().int().min(1).max(12),
    h: z.number().int().min(1).max(8),
  })
  .strict();
const rule = z
  .object({
    id,
    folderId: id,
    kind: z.enum(['domain', 'url']),
    pattern: z.string().trim().min(1).max(2048),
    enabled: z.boolean(),
    priority: z.number().finite(),
  })
  .strict();
const icon = z
  .string()
  .max(65536)
  .refine(
    (v) => v.length <= 16 || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
    'Choose an emoji or small PNG/JPEG/WebP image.',
  );
const empty = {};
const item = { id };
const shapes = {
  read: empty,
  reconcile: empty,
  export: { id: id.optional() },
  newTab: { parentId: id },
  transferTab: {
    id,
    expectedWindowId: z.number().int().nonnegative(),
    windowId: z.number().int().nonnegative().optional(),
    left: z.number().int().min(-100000).max(100000).optional(),
    top: z.number().int().min(-100000).max(100000).optional(),
    width: z.number().int().min(100).max(10000).optional(),
    height: z.number().int().min(100).max(10000).optional(),
  },
  create: {
    kind: z.enum(['folder', 'workspace', 'tab']),
    parentId: id.optional(),
    title: name,
    color: color.optional(),
    url: z.string().max(32768).optional(),
  },
  edit: {
    id,
    title: name.optional(),
    color: color.optional(),
    expanded: z.boolean().optional(),
    closePolicy: z.enum(['ask', 'save', 'remove']).optional(),
    icon: icon.optional(),
    status: z.string().trim().max(40).optional(),
    notes: z.string().max(10000).optional(),
    colorByStatus: z.boolean().optional(),
    favorite: z.boolean().optional(),
    archived: z.boolean().optional(),
    agentGroup: z.boolean().optional(),
    autoRouteDisabled: z.boolean().optional(),
    keepOpen: z.boolean().optional(),
    keepAwake: z.boolean().optional(),
  },
  statusUpsert: {
    id: id.optional(),
    name: z
      .string()
      .trim()
      .min(1, 'Use a status name from 1 to 40 characters.')
      .max(40, 'Use a status name from 1 to 40 characters.'),
    color,
  },
  statusDelete: item,
  statusMove: {
    id,
    direction: z.enum(['up', 'down']).optional(),
    to: z.number().int().min(0).optional(),
  },
  move: { id, parentId: id, beforeId: id.optional(), unpin: z.boolean().optional() },
  native: { id, enabled: z.boolean() },
  open: item,
  close: item,
  saveClose: item,
  closeRemove: item,
  remove: item,
  deleteContainer: { id, withContents: z.boolean().optional() },
  resolve: { id, decision: z.enum(['save', 'remove']) },
  replace: { added: z.number().int().nonnegative(), removed: z.number().int().nonnegative() },
  pin: {
    id,
    pinned: z.boolean(),
    cell: z
      .object({ x: z.number().int().min(0).max(11), y: z.number().int().min(0).max(9999) })
      .strict()
      .optional(),
  },
  reorderPin: { id, targetId: id, placement: z.enum(['before', 'after']) },
  pinGrid: {
    id,
    keepAspect: z.boolean().optional(),
    columns: z
      .number()
      .int()
      .min(2, 'Use 2–12 columns and 1–24 rows.')
      .max(12, 'Use 2–12 columns and 1–24 rows.'),
    rows: z
      .number()
      .int()
      .min(1, 'Use 2–12 columns and 1–24 rows.')
      .max(24, 'Use 2–12 columns and 1–24 rows.'),
  },
  pinTile: { id, tile, layout: z.record(id, tile).optional() },
  import: { text: z.string().max(20 * 1024 * 1024) },
  mergeFolders: { id, targetId: id },
  removeWorkspaces: { ids: z.array(id).min(1).max(500), moveTo: id.optional() },
  reorderWorkspace: { id, to: z.number().int().min(0).max(10000) },
  setActiveWorkspace: item,
  savePlace: item,
  setHome: { id, url: z.string().min(1).max(32768), allowTemporary: z.boolean().optional() },
  returnHome: item,
  forgetPlace: item,
  duplicate: item,
  deduplicate: {
    workspaceId: id.optional(),
    ids: z.array(id).min(1).max(100),
    expected: z.string().min(1).max(100),
    requestId: id,
  },
  bulk: {
    ids: z.array(id).min(1).max(50000),
    action: z.enum([
      'move',
      'save',
      'close',
      'open',
      'deleteEmptyFolders',
      'sleep',
      'deleteFolders',
      'removeTabs',
    ]),
    parentId: id.optional(),
    beforeId: id.optional(),
    withContents: z.boolean().optional(),
  },
  saveCloseTree: item,
  openTree: item,
  reveal: { id, follow: z.boolean().optional() },
  sleep: item,
  openWindow: item,
  returnSeparated: { id: id.optional() },
  snapshot: { id, title: name.optional() },
  restoreSnapshot: { id, label: name.optional() },
  deleteSnapshot: item,
  undo: empty,
  redo: empty,
  restoreTrash: item,
  emptyTrash: empty,
  ruleUpsert: { rule, expectedRouting: z.string().max(100).optional() },
  rulesAdd: { rules: z.array(rule).min(1).max(1000) },
  ruleDelete: item,
  mergeCopies: { ids: z.array(id).min(1).max(5000) },
  applyRules: { expectedRouting: z.string().max(100).optional() },
  sort: { id, by: z.enum(['title', 'domain']) },
  preferences: {
    foldersFirst: z.boolean().optional(),
    archiveAfterDays: z.number().int().min(0).max(365).optional(),
    sleepAfterMinutes: z.number().int().min(0).max(1440).optional(),
    staleTabDays: z.number().int().min(0).max(365).optional(),
    agentGroups: z.boolean().optional(),
    agentCloseAfterMinutes: z.number().int().min(0).max(43200).optional(),
    switchToExisting: z.boolean().optional(),
    preventDuplicates: z.boolean().optional(),
    closeBlankTabs: z.boolean().optional(),
    closedInChrome: z.enum(CLOSED_IN_CHROME).optional(),
    nestByOpener: z.boolean().optional(),
    groupFromPins: z.boolean().optional(),
    showWorkspacePicker: z.boolean().optional(),
    startWorkspace: z.string().max(128).optional(),
    followAcrossWorkspaces: z.boolean().optional(),
    newTabsToCurrent: z.boolean().optional(),
    showCloseButton: z.boolean().optional(),
  },
  autoSleep: empty,
  autoSaveClose: empty,
  autoSnapshot: empty,
  autoCloseAgents: empty,
  closeAgentGroups: { id: id.optional() },
  sleepWindow: { windowId: z.number().int().nonnegative() },
  dismissArchiveHint: item,
  // Internal only: the background accepts a stored, previously validated proposal.
  aiApply: {
    plan: z
      .object({
        id,
        at: z.number().finite(),
        tabCount: z.number().int().nonnegative(),
        omitted: z.number().int().nonnegative(),
        groups: z
          .array(
            z
              .object({
                id,
                title: z.string().trim().min(1).max(100),
                folderId: id.nullable(),
                parentId: id,
                tabIds: z.array(id).max(5000),
                reason: z.string().max(1000),
                rules: z.array(rule.pick({ kind: true, pattern: true })).max(20),
              })
              .strict(),
          )
          .max(200),
        fingerprints: z.record(
          z
            .object({
              url: z.string().max(32768),
              parentId: id,
              tabId: z.number().int().nonnegative().optional(),
            })
            .strict(),
        ),
      })
      .strict(),
    groupIds: z.array(id).max(200),
    createRules: z.boolean(),
    nativeGroups: z.boolean(),
    duplicateIds: z.array(id).max(5000).optional(),
  },
} satisfies Record<Command['type'], z.ZodRawShape>;
const schemas = new Map(
  Object.entries(shapes).map(([type, fields]) => [
    type,
    z.object({ type: z.literal(type), ...fields }).strict(),
  ]),
);

/** Validate before initialization, browser reads or any state mutation. */
export function parseCommand(raw: unknown): Command {
  const base = z.object({ type: z.string() }).safeParse(raw);
  const schema = base.success ? schemas.get(base.data.type) : undefined;
  if (!schema)
    throw Error('Unsupported command. Reload the extension to update its background service.');
  const parsed = schema.safeParse(raw);
  if (!parsed.success)
    throw Error(
      'Invalid command: ' +
        parsed.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join('; '),
    );
  const command = parsed.data as Command;
  if (
    command.type === 'transferTab' &&
    command.windowId === undefined &&
    (command.left === undefined) !== (command.top === undefined)
  )
    throw Error('Choose a drop position for the new window.');
  if (command.type === 'bulk' && command.action === 'move' && !command.parentId)
    throw Error('Choose a destination for the bulk move.');
  return command;
}
