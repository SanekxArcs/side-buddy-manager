import type { Command } from './engine';

/** Command types that never add, remove or replace undo/redo history entries. */
const NO_HISTORY: readonly string[] = [
  'open',
  'returnHome',
  'read',
  'reconcile',
  'export',
  'replace',
  'reveal',
  'setActiveWorkspace',
  'statusUpsert',
  'statusDelete',
  'statusMove',
  'transferTab',
  'preferences',
  'sleep',
  'openWindow',
  'returnSeparated',
  'dismissArchiveHint',
  'autoSleep',
  'snapshot',
  'autoSnapshot',
  'autoCloseAgents',
  'sleepWindow',
];

/**
 * Commands that leave undo/redo history exactly as it was. Undo and redo are not here:
 * they skip recording a new entry but still move entries between the two stacks.
 * Kept free of runtime imports so the panel can use it without loading the engine.
 */
export function leavesHistoryUntouched(c: Command): boolean {
  return (
    NO_HISTORY.includes(c.type) ||
    (c.type === 'edit' &&
      Object.keys(c).every((key) => ['type', 'id', 'expanded'].includes(key))) ||
    (c.type === 'bulk' && c.action === 'sleep')
  );
}
