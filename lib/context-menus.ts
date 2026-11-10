import { t } from './i18n-core';

/** Root id of the "Save … to Side Buddy Manager" context menus. */
export const MENU_ROOT = 'nested-save';
export type MenuTarget = { id: string; title: string };

/** contextMenus.create as a promise that rejects on lastError (for example a duplicate id). */
function createMenu(item: chrome.contextMenus.CreateProperties) {
  return new Promise<void>((resolve, reject) => {
    chrome.contextMenus.create(item, () => {
      const error = chrome.runtime?.lastError;
      if (error) reject(Error(error.message));
      else resolve();
    });
  });
}

/**
 * Recreates every context menu in the active language. removeAll() first, so a rebuild after a
 * language or folder change never hits a duplicate-id error. Folder titles are data, not keys.
 * Callers that can rebuild concurrently go through createMenuScheduler, which serializes builds.
 */
export async function buildContextMenus(targets: MenuTarget[]) {
  await chrome.contextMenus.removeAll();
  const created: Promise<void>[] = [];
  for (const kind of ['page', 'link'] as const)
    created.push(
      createMenu({
        id: `bookmark-save-${kind}`,
        title: t(kind === 'page' ? 'Bookmark page in suggested folder' : 'Bookmark link in suggested folder'),
        contexts: [kind],
      }),
    );
  for (const kind of ['page', 'link'] as const)
    created.push(
      createMenu({
        id: `${MENU_ROOT}:${kind}`,
        title: t(kind === 'page' ? 'Save page to Side Buddy Manager' : 'Save link to Side Buddy Manager'),
        contexts: [kind],
      }),
    );
  for (const kind of ['page', 'link'] as const)
    for (const target of targets)
      created.push(
        createMenu({
          id: `${MENU_ROOT}:${kind}:${target.id}`,
          parentId: `${MENU_ROOT}:${kind}`,
          title: target.title,
          contexts: [kind],
        }),
      );
  await Promise.all(created);
}

/**
 * Debounced, serialized menu rebuilds. Each build runs after the previous one has finished, so
 * two rebuilds never interleave their removeAll and create calls. `compute` runs inside the
 * queue and reads the latest state; the signature is recorded only after a successful build,
 * and cleared on failure so the next trigger retries.
 */
export function createMenuScheduler(options: {
  compute: () => Promise<{ signature: string; targets: MenuTarget[] }>;
  delay?: number;
  onError?: (error: unknown) => void;
}) {
  let signature = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue: Promise<void> = Promise.resolve();
  const buildOnce = async () => {
    const next = await options.compute();
    if (next.signature === signature) return;
    try {
      await buildContextMenus(next.targets);
      signature = next.signature;
    } catch (e) {
      signature = '';
      throw e;
    }
  };
  /** Queues a build now; resolves when it has finished (errors go to onError). */
  const flush = () =>
    (queue = queue
      .then(buildOnce)
      .catch((e) => (options.onError ?? ((err) => console.error('Context menu:', err)))(e)));
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), options.delay ?? 1500);
  };
  return { schedule, flush };
}
