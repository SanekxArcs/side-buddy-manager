import { vi } from 'vitest';
import { initialState, type State } from '../core/model';
import type { BrowserApi, Repository } from '../core/engine';

export function harness(seed: State = initialState()) {
  let persisted = structuredClone(seed);
  const tabs: chrome.tabs.Tab[] = [];
  const groups: chrome.tabGroups.TabGroup[] = [];
  const session: Record<string, unknown> = {};
  let nextTab = 100;
  let nextGroup = 500;
  let nextWindow = 3;
  const addTab = (id: number, url: string, windowId = 1, groupId = -1, pinned = false) => {
    const t = {
      id,
      url,
      title: url,
      windowId,
      groupId,
      pinned,
      index: tabs.filter((t) => t.windowId === windowId).length,
      active: false,
      highlighted: false,
      incognito: false,
      selected: false,
      discarded: false,
      autoDiscardable: true,
    } as chrome.tabs.Tab;
    tabs.push(t);
    return t;
  };
  const cleanup = () => {
    for (let i = groups.length - 1; i >= 0; i--)
      if (!tabs.some((t) => t.groupId === groups[i]!.id)) groups.splice(i, 1);
  };
  const api = {
    storage: {
      session: {
        get: vi.fn(async () => structuredClone(session)),
        set: vi.fn(async (value: object) => {
          Object.assign(session, value);
        }),
      },
    },
    windows: {
      getAll: vi.fn(async () =>
        [...new Set([1, 2, ...tabs.map((t) => t.windowId)])].map((id) => ({
          id,
          type: 'normal',
          incognito: false,
        })),
      ),
      get: vi.fn(async (id: number) => ({ id, type: 'normal', incognito: false })),
      create: vi.fn(async (p: { tabId?: number; url?: string }) => {
        if (p.tabId === undefined) {
          const windowId = nextWindow++;
          const tab = addTab(nextTab++, p.url ?? 'chrome://newtab/', windowId);
          tab.active = true;
          return { id: windowId, type: 'normal', incognito: false, tabs: [structuredClone(tab)] };
        }
        const tab = tabs.find((t) => t.id === p.tabId);
        if (!tab) throw Error('Tab gone');
        tab.windowId = nextWindow++;
        tab.groupId = -1;
        tab.index = 0;
        cleanup();
        return { id: tab.windowId, type: 'normal', incognito: false };
      }),
      getLastFocused: vi.fn(async () => ({ id: 1 })),
      update: vi.fn(async () => ({})),
    },
    tabs: {
      move: vi.fn(async (id: number, p: { windowId: number; index: number }) => {
        const tab = tabs.find((t) => t.id === id);
        if (!tab) throw Error('Tab gone');
        tab.windowId = p.windowId;
        tab.groupId = -1;
        tab.index = tabs.filter((t) => t.windowId === p.windowId).length - 1;
        cleanup();
        return structuredClone(tab);
      }),
      get: vi.fn(async (id: number) => {
        const t = tabs.find((t) => t.id === id);
        if (!t) throw new Error('Tab gone');
        return structuredClone(t);
      }),
      query: vi.fn(async () => structuredClone(tabs)),
      duplicate: vi.fn(async (id: number) => {
        const t = tabs.find((t) => t.id === id)!;
        return structuredClone(addTab(nextTab++, t.url!, t.windowId, t.groupId, t.pinned));
      }),
      create: vi.fn(
        async (p: { url?: string; windowId: number; active?: boolean; pinned?: boolean }) => {
          const tab = addTab(
            nextTab++,
            p.url ?? 'chrome://newtab/',
            p.windowId,
            -1,
            p.pinned ?? false,
          );
          tab.active = p.active ?? false;
          return structuredClone(tab);
        },
      ),
      update: vi.fn(async (id: number, p: object) => {
        const t = tabs.find((t) => t.id === id);
        if (!t) throw new Error('Tab gone');
        Object.assign(t, p);
        if ('pinned' in p && p.pinned === true) {
          t.groupId = -1;
          cleanup();
        }
        return t;
      }),
      discard: vi.fn(async (id: number) => {
        const t = tabs.find((t) => t.id === id);
        if (!t) throw new Error('Tab gone');
        if (t.active) throw new Error('Cannot discard the active tab');
        t.discarded = true;
        return structuredClone(t);
      }),
      remove: vi.fn(async (id: number) => {
        const index = tabs.findIndex((t) => t.id === id);
        if (index < 0) throw new Error('Tab gone');
        tabs.splice(index, 1);
        cleanup();
      }),
      ungroup: vi.fn(async (ids: number | number[]) => {
        for (const t of tabs)
          if ((Array.isArray(ids) ? ids : [ids]).includes(t.id!)) t.groupId = -1;
        cleanup();
      }),
      group: vi.fn(
        async (p: {
          tabIds: number[];
          groupId?: number;
          createProperties?: { windowId: number };
        }) => {
          const id = p.groupId ?? nextGroup++;
          if (!groups.some((g) => g.id === id))
            groups.push({
              id,
              windowId: p.createProperties!.windowId,
              title: '',
              color: 'grey',
              collapsed: false,
              shared: false,
            });
          for (const tabId of p.tabIds) {
            const t = tabs.find((t) => t.id === tabId)!;
            if (t.pinned) throw new Error('Pinned tab cannot be grouped');
            if (t.windowId !== groups.find((g) => g.id === id)!.windowId)
              throw new Error('Wrong window');
            t.groupId = id;
          }
          cleanup();
          return id;
        },
      ),
    },
    tabGroups: {
      query: vi.fn(async () => structuredClone(groups)),
      update: vi.fn(async (id: number, p: object) => {
        const g = groups.find((g) => g.id === id);
        if (!g) throw new Error('Group gone');
        Object.assign(g, p);
        return g;
      }),
    },
  };
  const repo: Repository = {
    load: async () => structuredClone(persisted),
    save: async (s) => {
      persisted = structuredClone(s);
    },
  };
  return {
    api: api as unknown as BrowserApi,
    mocks: api,
    repo,
    tabs,
    groups,
    session,
    addTab,
    persisted: () => structuredClone(persisted),
  };
}
