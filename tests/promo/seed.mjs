// Demo data for the promo video. Mirrors tests/store-assets.mjs: demonstration content only,
// never a personal backup. Titles come from tests/store-i18n.mjs so every language matches.
import { demo } from '../store-i18n.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const pinnedUrls = [
  'https://github.com/',
  'https://www.figma.com/',
  'https://www.notion.so/',
  'https://www.youtube.com/',
  'https://open.spotify.com/',
  'https://www.wikipedia.org/',
];

export async function seedDemo({ context, worker, page, cmd, lang = 'en' }) {
  const D = demo(lang);
  const liveUrls = [
    ['https://developer.chrome.com/docs/extensions', 'design'],
    ['https://github.com/wxt-dev/wxt', 'build'],
    ['https://react.dev/learn', 'build'],
    ['https://www.figma.com/community', 'design'],
    ['https://web.dev/articles/vitals', 'loose'],
    ['https://developer.mozilla.org/en-US/docs/Web/CSS', 'loose'],
  ];
  const tabIds = await worker.evaluate(
    async ({ pinnedUrls, liveUrls }) => {
      const pinned = [];
      for (const url of pinnedUrls)
        pinned.push((await chrome.tabs.create({ url, active: false, pinned: true })).id);
      const live = [];
      for (const [url] of liveUrls) live.push((await chrome.tabs.create({ url, active: false })).id);
      return { pinned, live };
    },
    { pinnedUrls, liveUrls },
  );
  await sleep(7000); // titles and favicons
  let s = await cmd({ type: 'reconcile' });
  const nodeOf = (tabId) => s.bindings.find((b) => b.tabId === tabId)?.nodeId;
  const ws = s.nodes.find((n) => n.type === 'workspace');
  await cmd({ type: 'edit', id: ws.id, title: D.workspace });
  const folder = async (title, parentId, color, expanded = true) => {
    s = await cmd({ type: 'create', kind: 'folder', title, parentId });
    const f = s.nodes.filter((n) => n.title === title && n.type === 'folder').at(-1);
    await cmd({ type: 'edit', id: f.id, color, expanded });
    return f.id;
  };
  const saved = async (parentId, title, url) => {
    s = await cmd({ type: 'create', kind: 'tab', parentId, title, url });
  };
  const research = await folder(D.research, ws.id, 'blue');
  const design = await folder(D.design, ws.id, 'purple');
  const build = await folder(D.build, ws.id, 'green');
  const launch = await folder(D.launch, ws.id, 'orange');
  const competitors = await folder(D.competitors, research, 'cyan');
  for (let i = 0; i < liveUrls.length; i++) {
    const kind = liveUrls[i][1];
    if (kind === 'loose') continue;
    const node = nodeOf(tabIds.live[i]);
    if (node) await cmd({ type: 'move', id: node, parentId: kind === 'design' ? design : build });
  }
  await saved(research, D.interviews, 'https://www.notion.so/');
  await saved(research, D.survey, 'https://docs.google.com/spreadsheets/');
  await saved(competitors, D.comparison, 'https://www.notion.so/');
  await saved(competitors, D.pricing, 'https://www.producthunt.com/');
  await saved(design, D.tokens, 'https://www.figma.com/');
  await saved(build, D.pipeline, 'https://github.com/features/actions');
  await saved(launch, D.listing, 'https://developer.chrome.com/docs/webstore');
  await saved(launch, D.press, 'https://drive.google.com/');
  await saved(launch, D.announcement, 'https://medium.com/');
  // Status names are user data: rename the defaults for this language first.
  s = await cmd({ type: 'read' });
  for (const [from, to] of [
    ['In progress', D.inProgress],
    ['Waiting', D.waiting],
    ['Done', D.done],
  ]) {
    const def = s.statuses?.find((v) => v.name === from);
    if (def && from !== to) await cmd({ type: 'statusUpsert', id: def.id, name: to, color: def.color });
  }
  s = await cmd({ type: 'read' });
  const byTitle = (t) => s.nodes.find((n) => n.title === t);
  for (const [title, status] of [
    [D.listing, D.inProgress],
    [D.press, D.waiting],
    [D.interviews, D.done],
  ])
    await cmd({ type: 'edit', id: byTitle(title).id, status });
  await cmd({ type: 'edit', id: byTitle(D.pipeline).id, favorite: true });
  await cmd({ type: 'create', kind: 'workspace', title: D.personal });
  await cmd({ type: 'create', kind: 'workspace', title: D.study });

  await worker.evaluate(async (D) => {
    const [rootNode] = await chrome.bookmarks.getTree();
    const bar = rootNode.children.find((n) => n.folderType === 'bookmarks-bar' || n.id === '1');
    const mk = (parentId, title, url) => chrome.bookmarks.create({ parentId, title, url });
    const dev = await mk(bar.id, D.bmDev);
    await mk(dev.id, 'MDN Web Docs', 'https://developer.mozilla.org/');
    await mk(dev.id, 'TypeScript Handbook', 'https://www.typescriptlang.org/docs/');
    await mk(dev.id, 'Can I use', 'https://caniuse.com/');
    const tools = await mk(dev.id, D.bmTools);
    await mk(tools.id, 'Regex101', 'https://regex101.com/');
    await mk(tools.id, 'Squoosh', 'https://squoosh.app/');
    const design = await mk(bar.id, D.bmDesign);
    await mk(design.id, 'Dribbble', 'https://dribbble.com/');
    await mk(design.id, 'Mobbin', 'https://mobbin.com/');
    const read = await mk(bar.id, D.bmRead);
    await mk(read.id, 'Web.dev — Core Web Vitals', 'https://web.dev/articles/vitals');
    await mk(read.id, D.bmOld, 'https://this-domain-does-not-exist.example/post');
    await mk(bar.id, 'Hacker News', 'https://news.ycombinator.com/');
    await mk(bar.id, 'Wikipedia', 'https://www.wikipedia.org/');
  }, D);
  const bookmarkUrls = await worker.evaluate(async () =>
    (await chrome.bookmarks.search({})).filter((b) => b.url).map((b) => b.url),
  );
  const savedUrls = s.nodes.filter((n) => n.type === 'tab' && n.url && !s.bindings.some((x) => x.nodeId === n.id)).map((n) => n.url);
  await Promise.all(
    [...new Set([...bookmarkUrls, ...savedUrls])].map(async (url) => {
      const p = await context.newPage();
      await p.goto(url, { timeout: 15000 }).catch(() => {});
      await sleep(2500);
      await p.close();
    }),
  );
  await page.bringToFront();

  await cmd({
    type: 'trackerSettings',
    settings: { enabled: true, idleSeconds: 60, urlMode: 'clean', retentionDays: 30, privacyReviewed: true },
  });
  s = await cmd({ type: 'read' });
  const folderTitle = (id) => s.nodes.find((n) => n.id === id)?.title ?? '';
  const plan = [
    ['github.com', 'https://github.com/wxt-dev/wxt', 'wxt-dev/wxt', build, 95],
    ['www.figma.com', 'https://www.figma.com/file/launch', 'Launch visuals', design, 70],
    ['developer.chrome.com', 'https://developer.chrome.com/docs/extensions', 'Extensions docs', design, 40],
    ['react.dev', 'https://react.dev/learn', 'Quick Start – React', build, 35],
    ['www.notion.so', 'https://www.notion.so/interviews', D.interviews, research, 55],
    ['mail.google.com', 'https://mail.google.com/', D.inbox, ws.id, 30],
    ['calendar.google.com', 'https://calendar.google.com/', D.calendar, ws.id, 12],
    ['docs.google.com', 'https://docs.google.com/spreadsheets/', D.survey, research, 25],
    ['www.producthunt.com', 'https://www.producthunt.com/', 'Product Hunt', competitors, 18],
  ];
  await page.evaluate(
    async ({ plan, titles, workspace }) => {
      const d = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const start = new Date(d);
      start.setHours(9, 5, 0, 0);
      let t = Math.min(start.getTime(), Date.now() - 7 * 3600e3);
      const rows = [];
      let n = 0;
      for (let round = 0; round < 3; round++)
        for (const [domain, url, title, folderId, minutes] of plan) {
          const len = Math.round((minutes / 3) * 60e3 * (0.7 + ((n * 37) % 60) / 100));
          rows.push({
            id: `seed-${n}`,
            visitId: `visit-${n}`,
            day,
            start: t,
            end: t + len,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            tabId: 1000 + (n % 9),
            url,
            title,
            domain,
            workspace,
            folder: titles[folderId] ?? '',
            folderId: titles[folderId] ? folderId : undefined,
          });
          t += len + 20e3;
          n++;
        }
      const db = await new Promise((resolve, reject) => {
        const r = indexedDB.open('nested-tabs-activity-v1');
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      await new Promise((resolve, reject) => {
        const tx = db.transaction('intervals', 'readwrite');
        for (const row of rows) tx.objectStore('intervals').put(row);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    {
      plan,
      titles: Object.fromEntries(
        [research, design, build, launch, competitors].map((id) => [id, folderTitle(id)]),
      ),
      workspace: D.workspace,
    },
  );

  s = await cmd({ type: 'read' });
  for (const n of s.nodes)
    if (n.type === 'tab' && /ERROR|figma\.com\/community/i.test(`${n.title} ${n.url}`))
      await cmd({ type: 'edit', id: n.id, title: D.visuals });
  const personal = s.nodes.find((n) => n.type === 'workspace' && n.title === D.personal);
  const self = s.nodes.find(
    (n) => n.type === 'tab' && n.parentId === ws.id && /sidepanel\.html|Side Buddy/.test(`${n.url} ${n.title}`),
  );
  if (self && personal) await cmd({ type: 'move', id: self.id, parentId: personal.id }).catch(() => {});
  // Bookmark favicon visits leave stray loose rows; drop them so only the intended tabs remain.
  s = await cmd({ type: 'read' });
  const keepHosts = ['web.dev', 'developer.mozilla.org'];
  for (const n of s.nodes.filter(
    (n) =>
      n.type === 'tab' &&
      n.parentId === ws.id &&
      !n.pinned &&
      !pinnedUrls.some((u) => new URL(u).host === new URL(n.url ?? 'about:blank').host) &&
      !keepHosts.includes(new URL(n.url ?? 'about:blank').host) &&
      bookmarkUrls.some((u) => {
        try {
          return new URL(u).host === new URL(n.url).host;
        } catch {
          return false;
        }
      }),
  ))
    await cmd({ type: 'closeRemove', id: n.id }).catch(() => {});
  // Saved leftovers of the favicon warm-up pages (not bound to a live tab).
  s = await cmd({ type: 'read' });
  const bound = new Set(s.bindings.map((b) => b.nodeId));
  for (const n of s.nodes.filter(
    (n) => n.type === 'tab' && n.parentId === ws.id && !n.pinned && !bound.has(n.id),
  ))
    await cmd({ type: 'closeRemove', id: n.id }).catch(() => {});
  await page.evaluate(() => {
    localStorage.setItem('nested-hint-menu', '1');
    localStorage.setItem('nested-guide-welcome', '1');
  });
  return { ws: ws.id, research, design, build, launch, competitors };
}
