import { z } from 'zod';
import {
  AI_ORIGIN,
  DEFAULT_AI,
  listModels,
  proposeGroups,
  proposeRules,
  semanticSearch,
  type AIPlan,
  type AISettings,
} from './ai';
import { bookmarkItems, rankSearch, searchItems, type SearchFilter } from './search';
import { reopenable, type State } from './model';
import { Engine } from './engine';
const FEATURE_TYPES = new Set([
  'aiModels',
  'aiPropose',
  'aiProposeRules',
  'aiSearch',
  'aiApplyProposal',
  'openBookmark',
  'openUrl',
]);
const locks = new Set<string>();
const planKey = (id: string) => `nestedAIPlan:${id}`;
export function isFeature(type: string) {
  return FEATURE_TYPES.has(type);
}
async function settings(): Promise<AISettings> {
  const data = await chrome.storage.local.get('nestedAI');
  return z
    .object({ apiKey: z.string().default(''), model: z.string().default(DEFAULT_AI.model) })
    .parse(data.nestedAI ?? {});
}
/** Shows the tab that already has this address, or opens it in the last used window. */
async function showPage(url: string) {
  const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
  const allowed = new Set(windows.filter((w) => !w.incognito).map((w) => w.id));
  const live = (await chrome.tabs.query({})).find(
    (t) => t.url === url && !t.incognito && allowed.has(t.windowId),
  );
  if (live?.id != null) {
    await chrome.tabs.update(live.id, { active: true });
    await chrome.windows.update(live.windowId, { focused: true });
  } else {
    const w = await chrome.windows.getLastFocused({ windowTypes: ['normal'] });
    await chrome.tabs.create({ url, active: true, windowId: w.id });
  }
}
export async function featureCommand(raw: unknown, engine: Engine): Promise<unknown> {
  const base = z.object({ type: z.string() }).parse(raw);
  if (
    base.type.startsWith('ai') &&
    base.type !== 'aiApplyProposal' &&
    !(await chrome.permissions.contains({ origins: [AI_ORIGIN + '/*'] }))
  )
    throw Error('Enable Gemini access in AI settings first.');
  if (base.type === 'aiModels') return listModels(await settings());
  if (base.type === 'aiProposeRules')
    return proposeRules((await engine.execute({ type: 'read' })) as State, await settings());
  if (base.type === 'aiPropose') {
    const c = z
      .object({
        createRules: z.boolean(),
        tabIds: z.array(z.string().min(1)).min(1).max(5000).optional(),
        workspaceIds: z.array(z.string().min(1)).min(1).max(5000).optional(),
      })
      .parse(raw);
    const s = (await engine.execute({ type: 'read' })) as State;
    const plan = await proposeGroups(s, await settings(), c.createRules, c.tabIds, c.workspaceIds);
    const stored = await chrome.storage.session.get(null);
    const savedPlans = Object.entries(stored)
      .filter(([key]) => key.startsWith('nestedAIPlan:'))
      .sort((a, b) => (b[1] as AIPlan).at - (a[1] as AIPlan).at);
    const stale = savedPlans
      .filter(([, value], index) => index >= 4 || Date.now() - (value as AIPlan).at > 20 * 60000)
      .map(([key]) => key);
    if (stale.length) await chrome.storage.session.remove(stale);
    await chrome.storage.session.set({ [planKey(plan.id)]: plan });
    return plan;
  }
  if (base.type === 'aiApplyProposal') {
    const c = z
      .object({
        planId: z.string().uuid(),
        groupIds: z.array(z.string().uuid()).max(200),
        createRules: z.boolean(),
        nativeGroups: z.boolean(),
        excludedTabIds: z.array(z.string()).max(5000).default([]),
        closeDuplicateIds: z.array(z.string().min(1).max(128)).max(5000).default([]),
      })
      .parse(raw);
    if (locks.has(c.planId)) throw Error('This proposal is already being applied.');
    locks.add(c.planId);
    try {
      const stored = await chrome.storage.session.get(planKey(c.planId));
      const plan = stored[planKey(c.planId)] as AIPlan | undefined;
      if (!plan) throw Error('Proposal not found. Generate it again.');
      const filtered = {
        ...plan,
        groups: plan.groups.map((g) => ({
          ...g,
          tabIds: g.tabIds.filter((id) => !c.excludedTabIds.includes(id)),
        })),
      };
      const result = await engine.executeForPanel({
        type: 'aiApply',
        plan: filtered,
        groupIds: c.groupIds,
        createRules: c.createRules,
        nativeGroups: c.nativeGroups,
        duplicateIds: c.closeDuplicateIds,
      });
      await chrome.storage.session.remove(planKey(c.planId));
      return result;
    } finally {
      locks.delete(c.planId);
    }
  }
  if (base.type === 'aiSearch') {
    const c = z
      .object({
        query: z.string().min(2).max(1000),
        filter: z.enum(['all', 'tabs', 'saved', 'bookmarks', 'projects']),
      })
      .parse(raw);
    const s = (await engine.execute({ type: 'read' })) as State;
    const items = searchItems(s).filter((n) => !n.url.startsWith(chrome.runtime.getURL('/')));
    if (await chrome.permissions.contains({ permissions: ['bookmarks'] }))
      items.push(...bookmarkItems(await chrome.bookmarks.getTree()));
    const pool = rankSearch('', items, c.filter as SearchFilter, 2000);
    const ids = await semanticSearch(pool, c.query, await settings());
    return {
      items: ids.map((id) => pool.find((n) => `${n.kind}:${n.id}` === id)!).filter(Boolean),
      considered: pool.length,
      total: rankSearch('', items, c.filter, Number.MAX_SAFE_INTEGER).length,
    };
  }
  if (base.type === 'openBookmark') {
    const c = z.object({ id: z.string().min(1).max(128) }).parse(raw);
    if (!(await chrome.permissions.contains({ permissions: ['bookmarks'] })))
      throw Error('Enable bookmark search first.');
    const [bookmark] = await chrome.bookmarks.get(c.id);
    if (!bookmark?.url || !reopenable(bookmark.url))
      throw Error('This bookmark address cannot be opened by the extension.');
    await showPage(bookmark.url);
    return true;
  }
  if (base.type === 'openUrl') {
    // An address typed or pasted into search.
    const c = z.object({ url: z.string().min(1).max(4000) }).parse(raw);
    if (!reopenable(c.url)) throw Error('This address cannot be opened by the extension.');
    await showPage(c.url);
    return true;
  }
  throw Error('Unsupported feature command.');
}
