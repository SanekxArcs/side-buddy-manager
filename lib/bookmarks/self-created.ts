import { z } from 'zod';
import type { Command } from '../../core/engine';
import { request } from '../panel-request';

// ── Auto-sort bypass ─────────────────────────────────────────────────────────
// Bookmarks the extension itself creates (saving from the popup, undoing a
// delete) are already where the user wants them, so the background auto-sort
// must leave them alone. The service worker is the only reader and writer of
// the session store: panels ask it to mark URLs, and every mark and consume
// runs through one queue, so a read-modify-write never overlaps another.

const SELF_CREATED_KEY = 'nestedBookmarkSelfCreated';
const SELF_CREATED_TTL = 30_000;
export const MARK_SELF_CREATED = 'bookmarksMarkSelfCreated';
/** Most URLs one mark message may carry; larger lists are sent in several messages. */
export const MARK_SELF_CREATED_CHUNK = 10_000;
export const markSelfCreatedCommand = z.object({
  type: z.literal(MARK_SELF_CREATED),
  urls: z.array(z.string().min(1)).max(MARK_SELF_CREATED_CHUNK),
});

let owner = false;
let queue: Promise<unknown> = Promise.resolve();
const serialize = <T>(task: () => Promise<T>): Promise<T> => {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
};

/** Called once by the service worker: from then on marks are written here, not sent. */
export function ownSelfCreatedStore() {
  owner = true;
}

/** One timestamp per expected create, so repeated URLs are each bypassed once. */
async function readSelfCreated(now: number) {
  const store = await browser.storage.session.get(SELF_CREATED_KEY);
  const raw = (store[SELF_CREATED_KEY] ?? {}) as Record<string, number | number[]>;
  const entries: Record<string, number[]> = {};
  for (const [url, value] of Object.entries(raw)) {
    // Older builds stored a single timestamp per URL.
    const live = (Array.isArray(value) ? value : [value]).filter(
      (at) => typeof at === 'number' && now - at < SELF_CREATED_TTL,
    );
    if (live.length) entries[url] = live;
  }
  return entries;
}

/** Worker side: records the marks and resolves once they are persisted. */
export function storeSelfCreated(urls: string[]): Promise<void> {
  return serialize(async () => {
    if (!urls.length) return;
    const now = Date.now();
    const entries = await readSelfCreated(now);
    for (const url of urls) (entries[url] ??= []).push(now);
    await browser.storage.session.set({ [SELF_CREATED_KEY]: entries });
  });
}

/** Worker side: uses up one mark for this URL, if a live one exists. */
export function consumeSelfCreated(url: string): Promise<boolean> {
  return serialize(async () => {
    const entries = await readSelfCreated(Date.now());
    const list = entries[url];
    if (!list?.length) return false;
    list.shift();
    if (!list.length) delete entries[url];
    await browser.storage.session.set({ [SELF_CREATED_KEY]: entries });
    return true;
  });
}

/**
 * Panel side: asks the worker to mark the URLs and waits until they are stored.
 * Large lists go in chunks the worker accepts, one after another, and this
 * resolves only once every chunk is acknowledged.
 */
export async function requestSelfCreated(urls: string[]): Promise<void> {
  for (let start = 0; start < urls.length; start += MARK_SELF_CREATED_CHUNK) {
    const chunk = urls.slice(start, start + MARK_SELF_CREATED_CHUNK);
    await request({ type: MARK_SELF_CREATED, urls: chunk } as unknown as Command);
  }
}

/** Marks URLs about to be created by the extension, from either context. */
export function markSelfCreated(urls: string[]): Promise<void> {
  return owner ? storeSelfCreated(urls) : requestSelfCreated(urls);
}

/**
 * Best-effort mark for restoring user data (undo, rollback). A mark only keeps
 * auto-sort away from the copies, so a failure is logged and the restore goes
 * on: the bypass must never stand between the user and their bookmarks.
 */
export async function tryMarkSelfCreated(urls: string[]): Promise<void> {
  try {
    await markSelfCreated(urls);
  } catch (err) {
    console.warn('Could not mark restored bookmarks; auto-sort may move them', err);
  }
}

/** For tests: forget ownership and any pending queue. */
export function resetSelfCreatedForTests() {
  owner = false;
  queue = Promise.resolve();
}
