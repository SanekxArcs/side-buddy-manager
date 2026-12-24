import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Change = Record<string, { oldValue?: unknown; newValue?: unknown }>;

/** chrome.storage.local, contextMenus and notifications fakes shared by the worker and panel tests. */
function fakeChrome(initial: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = { ...initial };
  const listeners: ((changes: Change, area: string) => void)[] = [];
  const menus = new Map<string, { title?: string; parentId?: string | number }>();
  const notifications: { id: string; options: chrome.notifications.NotificationCreateOptions }[] =
    [];
  const chrome = {
    storage: {
      local: {
        get: vi.fn(async (key: string) => (key in data ? { [key]: data[key] } : {})),
        set: vi.fn(async (items: Record<string, unknown>) => {
          const changes: Change = {};
          for (const [k, v] of Object.entries(items)) {
            changes[k] = { oldValue: data[k], newValue: v };
            data[k] = v;
          }
          for (const listener of listeners) listener(changes, 'local');
        }),
      },
      onChanged: {
        addListener: (listener: (changes: Change, area: string) => void) =>
          listeners.push(listener),
      },
    },
    runtime: { lastError: undefined as { message: string } | undefined },
    contextMenus: {
      // Asynchronous like Chrome's: the browser clears at once and replies a few ticks later,
      // so unserialized rebuilds interleave as removeAll A, removeAll B, create A, create B.
      removeAll: vi.fn(async () => {
        menus.clear();
        await new Promise((r) => setTimeout(r, 5));
      }),
      // Chrome reports a duplicate id through lastError in the callback.
      create: vi.fn(
        (item: { id: string; title?: string; parentId?: string | number }, done?: () => void) => {
          const duplicate = menus.has(item.id);
          if (!duplicate) menus.set(item.id, item);
          queueMicrotask(() => {
            chrome.runtime.lastError = duplicate
              ? { message: `Cannot create item with duplicate id ${item.id}` }
              : undefined;
            done?.();
            chrome.runtime.lastError = undefined;
          });
        },
      ),
    },
    permissions: { contains: vi.fn(async () => true) },
    notifications: {
      create: vi.fn(async (id: string, options: chrome.notifications.NotificationCreateOptions) => {
        notifications.push({ id, options });
        return id;
      }),
    },
  };
  vi.stubGlobal('chrome', chrome);
  return { chrome, data, menus, notifications };
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

describe('service worker language', () => {
  it('translates with the language loaded from chrome.storage.local and follows changes', async () => {
    const fake = fakeChrome({ 'nested-language': 'uk' });
    const { startWorkerLanguage } = await import('../lib/worker-language');
    const { t, currentLanguage } = await import('../lib/i18n-core');
    expect(t('Undo')).toBe('Undo');
    await startWorkerLanguage();
    expect(currentLanguage()).toBe('uk');
    expect(t('Undo')).toBe('Скасувати');
    await fake.chrome.storage.local.set({ 'nested-language': 'pl' });
    expect(t('Undo')).toBe('Cofnij');
    await fake.chrome.storage.local.set({ 'nested-language': 'bogus' });
    expect(t('Undo')).toBe('Undo');
  });
  it('retitles the context menus when the language changes, without duplicate ids', async () => {
    const fake = fakeChrome({ 'nested-language': 'uk' });
    const { startWorkerLanguage } = await import('../lib/worker-language');
    const { buildContextMenus, MENU_ROOT } = await import('../lib/context-menus');
    const targets = [
      { id: 'inbox', title: 'Inbox' },
      { id: 'f1', title: 'Work / Docs' },
    ];
    let rebuilt: Promise<void> | undefined;
    await startWorkerLanguage(() => {
      rebuilt = buildContextMenus(targets);
    });
    await buildContextMenus(targets);
    expect(fake.menus.get('bookmark-save-page')?.title).toBe(
      'Додати сторінку в закладки у запропоновану теку',
    );
    expect(fake.menus.get(`${MENU_ROOT}:link`)?.title).toBe(
      'Зберегти посилання в Side Buddy Manager',
    );
    await fake.chrome.storage.local.set({ 'nested-language': 'pl' });
    await rebuilt;
    expect(fake.menus.get('bookmark-save-link')?.title).toBe(
      'Dodaj link do zakładek w sugerowanym folderze',
    );
    expect(fake.menus.get(`${MENU_ROOT}:page`)?.title).toBe('Zapisz stronę w Side Buddy Manager');
    // Folder names are data and stay as they are.
    expect(fake.menus.get(`${MENU_ROOT}:page:f1`)?.title).toBe('Work / Docs');
    expect(fake.menus.size).toBe(8);
    await fake.chrome.storage.local.set({ 'nested-language': 'en' });
    await rebuilt;
    expect(fake.menus.get(`${MENU_ROOT}:page`)?.title).toBe('Save page to Side Buddy Manager');
  });
  it('serializes overlapping rebuilds into one correct menu set', async () => {
    const fake = fakeChrome({ 'nested-language': 'uk' });
    const { startWorkerLanguage } = await import('../lib/worker-language');
    const { buildContextMenus, createMenuScheduler, MENU_ROOT } = await import(
      '../lib/context-menus'
    );
    const { currentLanguage } = await import('../lib/i18n-core');
    await startWorkerLanguage();
    // Unserialized, two overlapping builds hit duplicate ids: removeAll A, removeAll B, create A, create B.
    const raw = await Promise.allSettled([buildContextMenus([]), buildContextMenus([])]);
    expect(raw.some((r) => r.status === 'rejected')).toBe(true);

    const targets = [
      { id: 'inbox', title: 'Inbox' },
      { id: 'f1', title: 'Work / Docs' },
    ];
    const errors: unknown[] = [];
    let reads = 0;
    let computed!: () => void;
    const firstComputed = new Promise<void>((r) => (computed = r));
    const menus = createMenuScheduler({
      delay: 10,
      onError: (e) => errors.push(e),
      compute: async () => {
        reads++;
        computed();
        return { signature: JSON.stringify([currentLanguage(), targets]), targets };
      },
    });
    const first = menus.flush();
    await firstComputed;
    // The language changes while the first (Ukrainian) build is still in flight.
    await fake.chrome.storage.local.set({ 'nested-language': 'pl' });
    await Promise.all([first, menus.flush()]);
    expect(errors).toEqual([]);
    expect(reads).toBe(2);
    expect(fake.menus.size).toBe(8);
    expect(fake.menus.get(`${MENU_ROOT}:page`)?.title).toBe('Zapisz stronę w Side Buddy Manager');
    expect(fake.menus.get('bookmark-save-page')?.title).toBe(
      'Dodaj stronę do zakładek w sugerowanym folderze',
    );
    // Same signature: no rebuild.
    await menus.flush();
    expect(fake.chrome.contextMenus.removeAll).toHaveBeenCalledTimes(4);
  });
  it('debounces scheduled rebuilds and retries after a failed build', async () => {
    const fake = fakeChrome();
    const { createMenuScheduler } = await import('../lib/context-menus');
    const errors: unknown[] = [];
    const menus = createMenuScheduler({
      delay: 10,
      onError: (e) => errors.push(e),
      compute: async () => ({ signature: 'same', targets: [{ id: 'inbox', title: 'Inbox' }] }),
    });
    // A leftover item makes the first build fail with a duplicate id.
    fake.chrome.contextMenus.removeAll.mockImplementationOnce(async () => {});
    fake.menus.set('bookmark-save-page', { title: 'stale' });
    menus.schedule();
    menus.schedule();
    await vi.waitFor(() => expect(errors).toHaveLength(1));
    expect(fake.chrome.contextMenus.removeAll).toHaveBeenCalledTimes(1);
    // The signature was not recorded, so the same targets build again.
    await menus.flush();
    expect(errors).toHaveLength(1);
    expect(fake.menus.get('bookmark-save-page')?.title).toBe('Bookmark page in suggested folder');
    expect(fake.menus.size).toBe(6);
  });
  it('shows filing notifications and the Undo button in the stored language', async () => {
    const fake = fakeChrome({ 'nested-language': 'pl' });
    vi.stubGlobal('crypto', { randomUUID: () => 'id-1' });
    const { startWorkerLanguage } = await import('../lib/worker-language');
    const { recordFiling, BOOKMARK_ACTIVITY } = await import('../lib/bookmarks/automation');
    void startWorkerLanguage();
    await recordFiling({
      title: 'Bookmark sorted',
      message: 'Docs → Bar / Dev',
      undo: { bookmarkId: 'b1' },
    });
    expect(fake.notifications[0]!.options).toMatchObject({
      title: 'Zakładka uporządkowana',
      message: 'Docs → Bar / Dev',
      buttons: [{ title: 'Cofnij' }],
    });
    await recordFiling({
      title: 'Could not undo',
      message: 'Error: This bookmark was moved manually. Its current location has been kept.',
    });
    expect(fake.notifications[1]!.options.title).toBe('Nie udało się cofnąć');
    expect(fake.notifications[1]!.options.message).not.toMatch(/^Error|moved manually/);
    // History keeps the English keys; the panel translates them when it renders.
    expect((fake.data[BOOKMARK_ACTIVITY] as { title: string }[]).map((e) => e.title)).toEqual([
      'Could not undo',
      'Bookmark sorted',
    ]);
  });
});

describe('panel language persistence', () => {
  function fakeLocalStorage(initial: Record<string, string> = {}) {
    const values = new Map(Object.entries(initial));
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => values.get(k) ?? null,
      setItem: (k: string, v: string) => void values.set(k, v),
    });
  }
  it('writes the chosen language to chrome.storage.local as well as localStorage', async () => {
    fakeLocalStorage();
    const fake = fakeChrome();
    const { setLanguage, readLanguage, t } = await import('../lib/i18n');
    setLanguage('pl');
    expect(readLanguage()).toBe('pl');
    expect(t('Undo')).toBe('Cofnij');
    await vi.waitFor(() => expect(fake.data['nested-language']).toBe('pl'));
  });
  it('copies an existing localStorage choice to storage.local once, without overwriting', async () => {
    fakeLocalStorage({ 'nested-language': 'uk' });
    const fake = fakeChrome();
    const { migrateLanguage } = await import('../lib/i18n');
    await migrateLanguage();
    expect(fake.data['nested-language']).toBe('uk');
    fake.data['nested-language'] = 'pl';
    await migrateLanguage();
    expect(fake.data['nested-language']).toBe('pl');
  });
});
