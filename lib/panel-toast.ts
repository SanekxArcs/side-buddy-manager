import type { Command } from '../core/engine';
import { leavesHistoryUntouched } from '../core/history-policy';
import type { PanelState } from '../core/model';
import { t } from './i18n-core';

/**
 * Whether a command without its own toast leaves the visible toast's Undo button valid:
 * only commands that leave history exactly as it was (never undo or redo) keep it.
 */
export function keepsUndoToast(command: Command): boolean {
  return leavesHistoryUntouched(command);
}

/** The toast with its Undo button hidden, for when history moved past it. */
export function withoutUndo<T extends { undo?: boolean } | null | undefined>(old: T): T {
  return (old?.undo ? { ...old, undo: false } : old) as T;
}

/** The confirmation shown after a change the tree can undo. */
function toastFor(command: Command): string | undefined {
  switch (command.type) {
    case 'move':
      return t('Moved.');
    case 'bulk':
      return command.action === 'move'
        ? t('Moved.')
        : command.action === 'deleteFolders'
          ? command.withContents
            ? t('Deleted with contents.')
            : t('Deleted.')
          : command.action === 'removeTabs'
            ? t('Removed.')
            : undefined;
    case 'deleteContainer':
      return command.withContents ? t('Deleted with contents.') : t('Deleted.');
    case 'removeWorkspaces':
      return command.moveTo ? t('Merged.') : t('Deleted with contents.');
    case 'mergeCopies':
    case 'mergeFolders':
      return t('Merged.');
    case 'closeAgentGroups':
      return t('Agent tabs closed.');
    case 'edit':
      return command.archived === undefined
        ? undefined
        : command.archived
          ? t('Archived.')
          : t('Restored from archive.');
    case 'closeRemove':
    case 'remove':
    case 'forgetPlace':
      return t('Removed.');
    case 'ruleUpsert':
      return command.rule.enabled ? t('Rule turned on.') : t('Rule turned off.');
    case 'rulesAdd':
      return t('Rules added: {0}', [command.rules.length]);
    case 'ruleDelete':
      return t('Removed.');
    case 'sort':
      return t('Sorted.');
    case 'snapshot':
      return t('Snapshot saved.');
    case 'import':
      return t('Workspaces imported.');
    case 'undo':
      return t('Undone.');
    case 'redo':
      return t('Redone.');
    default:
      return undefined;
  }
}

/** How many entries present both before and after now sit under another parent. */
function movedCount(before: PanelState, after: PanelState): number {
  const parents = new Map(before.nodes.map((n) => [n.id, n.parentId]));
  return after.nodes.filter((n) => parents.has(n.id) && parents.get(n.id) !== n.parentId).length;
}

/** Where things ended up, for commands whose result cannot be seen from the button. */
function whereTo(command: Command, before: PanelState, after: PanelState): string | undefined {
  if (command.type === 'restoreTrash') {
    const id = before.trash?.find((x) => x.id === command.id)?.node.id;
    const parent = after.nodes.find((n) => n.id === id)?.parentId;
    const place = after.nodes.find((n) => n.id === parent);
    return place && t('Restored in “{0}”.', [place.title]);
  }
  if (
    command.type === 'applyRules' ||
    command.type === 'rulesAdd' ||
    (command.type === 'ruleUpsert' && command.rule.enabled)
  ) {
    const moved = movedCount(before, after);
    if (command.type !== 'applyRules')
      return moved
        ? `${toastFor(command)!.replace(/\.$/, '')} · ${t('Tabs moved: {0}', [moved])}`
        : undefined;
    return moved
      ? t('Tabs moved: {0}', [moved])
      : t('Every tab is already where the rules put it.');
  }
  if (command.type !== 'restoreSnapshot') return undefined;
  const had = new Set(before.nodes.map((n) => n.id));
  const added = after.nodes.filter(
    (n) => !had.has(n.id) && (!n.parentId || had.has(n.parentId)) && n.type !== 'tab',
  );
  return added.length === 1
    ? t('Copy restored as “{0}”.', [added[0]!.title])
    : t('Copies restored: {0}', [added.length]);
}

/** What a batch did, with its count. */
function batchDone(command: Command, before: PanelState, after: PanelState): string | undefined {
  const action =
    command.type === 'openTree'
      ? 'open'
      : command.type === 'saveCloseTree'
        ? 'close'
        : command.type === 'bulk'
          ? command.action
          : undefined;
  const live = (s: PanelState) => new Set(s.bindings.map((b) => b.nodeId));
  const homes = (s: PanelState) => new Set(s.nodes.filter((n) => n.home).map((n) => n.id));
  const added = (from: Set<string>, to: Set<string>) =>
    [...to].filter((id) => !from.has(id)).length;
  const count =
    action === 'open'
      ? added(live(before), live(after))
      : action === 'close'
        ? added(live(after), live(before))
        : action === 'save'
          ? added(homes(before), homes(after))
          : 0;
  if (!count) return undefined;
  return action === 'open'
    ? t('Tabs opened: {0}', [count])
    : action === 'close'
      ? t('Tabs saved and closed: {0}', [count])
      : t('Addresses saved: {0}', [count]);
}

export interface CommandToast {
  message: string;
  undo: boolean;
  historyCount?: number;
}

/** The confirmation for a finished command, or undefined when it needs none. */
export function commandToast(
  command: Command,
  before: PanelState | undefined,
  after: PanelState | string,
): CommandToast | undefined {
  const panel = typeof after === 'string' ? undefined : after;
  const batch = before && panel ? batchDone(command, before, panel) : undefined;
  const restored = before && panel ? whereTo(command, before, panel) : undefined;
  const message = batch ?? restored ?? toastFor(command);
  if (!message) return undefined;
  const rulesMovedNothing =
    before && panel && command.type === 'applyRules' && movedCount(before, panel) === 0;
  return {
    message,
    undo:
      // Undo cannot reopen or close Chrome tabs, and a snapshot changes nothing.
      (!batch || (command.type === 'bulk' && command.action === 'save')) &&
      command.type !== 'snapshot' &&
      !rulesMovedNothing &&
      command.type !== 'undo' &&
      command.type !== 'redo' &&
      (panel?.historyCount ?? 0) > 0,
    historyCount: panel?.historyCount,
  };
}
