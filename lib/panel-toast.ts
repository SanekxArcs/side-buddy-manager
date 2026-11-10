import type { Command } from '../core/engine';
import { leavesHistoryUntouched } from '../core/history-policy';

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
