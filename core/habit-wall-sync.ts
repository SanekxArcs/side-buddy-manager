/**
 * Sync with Habit Wall, the Windows desktop app for the same tasks and habits. Habit Wall
 * listens on this computer only; Side Buddy sends its whole task list with the pairing code
 * shown in Habit Wall's settings and stores the merged list it gets back. Habit Wall does the
 * merging, so both sides end up with the same list.
 */
export const HABIT_WALL_SYNC = 'habitWallSync';
/** The last result, kept apart so writing it doesn't look like a settings change. */
export const HABIT_WALL_STATUS = 'habitWallSyncStatus';
/** The id of the last list stored from Habit Wall; it tells Habit Wall what both sides had. */
export const HABIT_WALL_LAST = 'habitWallSyncLast';
export const HABIT_WALL_URL = 'http://127.0.0.1:47613';
/** Written by the settings page to ask the worker for a sync right away. */
export const HABIT_WALL_NOW = 'habitWallSyncNow';
/** How long to wait for Habit Wall before giving up. */
export const HABIT_WALL_TIMEOUT = 12000;
export const HABIT_WALL_ORIGINS = { origins: ['http://127.0.0.1/*'] };
export const HABIT_WALL_ALARM = 'habit-wall-sync';
/** Waits this long after a change before syncing, so a burst of ticks goes in one request. */
export const HABIT_WALL_DELAY = 1500;

export interface HabitWallSync {
  enabled: boolean;
  /** The pairing code from Habit Wall, e.g. ABCDE-23456. */
  code: string;
  /** Leaves task and habit reminders to Habit Wall, so the same one does not ring twice. */
  muteReminders: boolean;
}
export interface HabitWallStatus {
  /** When the last sync went through. */
  at?: number;
  /** Why the last attempt failed, in English; pass it through `t`. */
  error?: string;
}

export const readHabitWallSync = (raw: unknown): HabitWallSync => {
  const value = (raw ?? {}) as Partial<HabitWallSync>;
  return {
    enabled: value.enabled === true,
    code: typeof value.code === 'string' ? value.code.trim().toUpperCase().slice(0, 32) : '',
    muteReminders: value.muteReminders === true,
  };
};
/** Whether Chrome reminders stay quiet: sync is set up and Habit Wall shows them instead. */
export const remindersMuted = (sync: HabitWallSync) =>
  sync.enabled && !!sync.code && sync.muteReminders;
/**
 * Asks Habit Wall, with a timer that always ends: a request Chrome holds back (for example
 * while it would ask about the local network) must not wait forever.
 */
export async function callHabitWall(
  fetcher: typeof fetch,
  path: string,
  code: string,
  body?: unknown,
): Promise<Response> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject({ timeout: true });
    }, HABIT_WALL_TIMEOUT);
  });
  try {
    return await Promise.race([
      fetcher(HABIT_WALL_URL + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Habit-Wall-Code': code },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      }),
      late,
    ]);
  } finally {
    clearTimeout(timer);
  }
}
/** The error status for a failed call: -1 when it timed out, 0 when nothing answered. */
export const failure = (e: unknown) => ((e as { timeout?: boolean })?.timeout ? -1 : 0);

export const readHabitWallStatus = (raw: unknown): HabitWallStatus => {
  const value = (raw ?? {}) as Partial<HabitWallStatus>;
  return {
    at: typeof value.at === 'number' ? value.at : undefined,
    error: typeof value.error === 'string' ? value.error : undefined,
  };
};

/** The English message for a failed sync, by HTTP status (0: no answer at all). */
export function syncError(status: number): string {
  if (status === 0) return 'Habit Wall is not running, or sync is off in its settings.';
  if (status === -1)
    return 'Habit Wall did not answer. Click Sync now, and if Chrome asks to allow access to your local network, allow it.';
  if (status === 401) return 'The pairing code doesn’t match. Copy it again from Habit Wall.';
  if (status === 403) return 'Habit Wall refused the connection.';
  return 'Habit Wall could not sync. Try again later.';
}
