// Chrome Web Store screenshot source captures. Run after npm run build:
//   node tests/store-assets.mjs [--lang en|uk|pl]
// Seeds a fresh profile with demo data only (no personal backup) in the chosen interface
// language and captures panel states to .artifacts/store-raw/<lang>/.
// tests/store-compose.mjs turns them into store images.
import { chromium } from 'playwright';
import { mkdtemp, cp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseLang, translator, templateRegex, demo, BROWSER_LOCALE } from './store-i18n.mjs';

const root = path.resolve(import.meta.dirname, '..');
const lang = parseLang();
const T = translator(lang);
const D = demo(lang);
const out = path.join(root, '.artifacts/store-raw', lang);
await mkdir(out, { recursive: true });
const extension = await mkdtemp(path.join(tmpdir(), 'store-assets-ext-'));
await cp(path.join(root, '.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
manifest.permissions.push(...(manifest.optional_permissions ?? []));
delete manifest.optional_permissions;
await writeFile(path.join(extension, 'manifest.json'), JSON.stringify(manifest));

const PANEL = { width: 380, height: 720 };
const context = await chromium.launchPersistentContext(
  await mkdtemp(path.join(tmpdir(), 'store-assets-')),
  {
    channel: 'chromium',
    headless: true,
    deviceScaleFactor: 2,
    locale: BROWSER_LOCALE[lang],
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
      `--lang=${BROWSER_LOCALE[lang]}`,
    ],
    viewport: PANEL,
  },
);
context.setDefaultTimeout(10000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];

try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = await context.newPage();
  for (const p of context.pages()) if (p !== page) await p.close();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.evaluate((lang) => localStorage.setItem('nested-language', lang), lang);
  await page.reload();
  const tree = () => page.getByLabel(T('Workspace folders and tabs'));
  await tree().waitFor();
  const cmd = async (command) => {
    const r = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    if (!r?.ok) throw new Error(`${command.type}: ${r?.error}`);
    return r.value;
  };
  const shot = async (name) => {
    await sleep(500);
    await page.screenshot({ path: path.join(out, name), animations: 'disabled' });
    console.log(`captured ${name}`);
  };
  const views = () => page.getByRole('navigation', { name: T('Panel views') });
  const setTheme = async (theme, accent) => {
    await page.evaluate(
      ([theme, accent]) => {
        localStorage.setItem('nested-theme', theme);
        if (accent) localStorage.setItem('nested-accent', accent);
        else localStorage.removeItem('nested-accent');
      },
      [theme, accent],
    );
    await page.reload();
    await tree().waitFor();
    await sleep(800);
  };

  // --- Demo data -------------------------------------------------------------------------
  const pinnedUrls = [
    'https://github.com/',
    'https://www.figma.com/',
    'https://www.notion.so/',
    'https://www.youtube.com/',
    'https://open.spotify.com/',
    'https://www.wikipedia.org/',
  ];
  const liveUrls = [
    ['https://developer.chrome.com/docs/extensions', 'design'],
    ['https://github.com/wxt-dev/wxt', 'build'],
    ['https://react.dev/learn', 'build'],
    ['https://www.figma.com/community', 'design'],
  ];
  const tabIds = await worker.evaluate(
    async ({ pinnedUrls, liveUrls }) => {
      const pinned = [];
      for (const url of pinnedUrls)
        pinned.push((await chrome.tabs.create({ url, active: false, pinned: true })).id);
      const live = [];
      for (const [url] of liveUrls)
        live.push((await chrome.tabs.create({ url, active: false })).id);
      return { pinned, live };
    },
    { pinnedUrls, liveUrls },
  );
  await sleep(6000); // let titles and favicons load
  let s = await cmd({ type: 'reconcile' });
  const nodeOf = (tabId) => s.bindings.find((b) => b.tabId === tabId)?.nodeId;
  const ws = s.nodes.find((n) => n.type === 'workspace');
  await cmd({ type: 'edit', id: ws.id, title: D.workspace });
  const folder = async (title, parentId, color, icon) => {
    s = await cmd({ type: 'create', kind: 'folder', title, parentId });
    const f = s.nodes.filter((n) => n.title === title && n.type === 'folder').at(-1);
    await cmd({ type: 'edit', id: f.id, color, expanded: true, ...(icon ? { icon } : {}) });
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
    const target = liveUrls[i][1] === 'design' ? design : build;
    const node = nodeOf(tabIds.live[i]);
    if (node) await cmd({ type: 'move', id: node, parentId: target });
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
  // Statuses on a few rows. Status names are user data, so rename the defaults per language.
  s = await cmd({ type: 'read' });
  for (const [from, to] of [
    ['In progress', D.inProgress],
    ['Waiting', D.waiting],
    ['Done', D.done],
  ]) {
    const def = s.statuses?.find((v) => v.name === from);
    if (def && from !== to)
      s = await cmd({ type: 'statusUpsert', id: def.id, name: to, color: def.color });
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
  // Second workspace so the switcher is not empty.
  await cmd({ type: 'create', kind: 'workspace', title: D.personal });
  await cmd({ type: 'create', kind: 'workspace', title: D.study });

  // Bookmarks.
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

  // Visit bookmarked sites once so Chrome has their favicons.
  const bookmarkUrls = await worker.evaluate(async () =>
    (await chrome.bookmarks.search({})).filter((b) => b.url).map((b) => b.url),
  );
  await Promise.all(
    bookmarkUrls.map(async (url) => {
      const p = await context.newPage();
      await p.goto(url, { timeout: 15000 }).catch(() => {});
      await sleep(2500);
      await p.close();
    }),
  );
  // Headless background tabs often never store a favicon; show each seeded tab once.
  await worker.evaluate(
    async (ids) => {
      for (const id of ids) {
        await chrome.tabs.update(id, { active: true });
        await chrome.tabs.reload(id);
        await new Promise((r) => setTimeout(r, 3000));
      }
    },
    [...tabIds.pinned, ...tabIds.live],
  );
  await page.bringToFront();

  // Activity: enable tracker, then seed today's intervals.
  await cmd({
    type: 'trackerSettings',
    settings: {
      enabled: true,
      idleSeconds: 60,
      urlMode: 'clean',
      retentionDays: 30,
      privacyReviewed: true,
    },
  });
  s = await cmd({ type: 'read' });
  const folderTitle = (id) => s.nodes.find((n) => n.id === id)?.title ?? '';
  const plan = [
    ['github.com', 'https://github.com/wxt-dev/wxt', 'wxt-dev/wxt', build, 95],
    ['www.figma.com', 'https://www.figma.com/file/launch', 'Launch visuals', design, 70],
    [
      'developer.chrome.com',
      'https://developer.chrome.com/docs/extensions',
      'Extensions docs',
      design,
      40,
    ],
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
      // Interleave visits across the morning in 3 rounds.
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
    (n) =>
      n.type === 'tab' &&
      n.parentId === ws.id &&
      /sidepanel\.html|Side Buddy/.test(`${n.url} ${n.title}`),
  );
  if (self && personal)
    await cmd({ type: 'move', id: self.id, parentId: personal.id }).catch((e) =>
      console.log('move self:', e.message),
    );
  s = await cmd({ type: 'read' });
  for (const n of s.nodes.filter(
    (n) =>
      n.type === 'tab' &&
      n.parentId === ws.id &&
      !n.pinned &&
      !pinnedUrls.some((u) => new URL(u).host === new URL(n.url ?? 'about:blank').host) &&
      bookmarkUrls.some((u) => {
        try {
          return new URL(u).host === new URL(n.url).host;
        } catch {
          return false;
        }
      }),
  ))
    await cmd({ type: 'closeRemove', id: n.id }).catch(() => {});
  await page.evaluate(() => {
    localStorage.setItem('nested-hint-menu', '1');
    localStorage.setItem('nested-guide-welcome', '1');
  });
  // The AI recap language defaults to Ukrainian; match the screenshot language.
  await page.evaluate(
    (lang) => chrome.storage.local.set({ nestedAI: { recapLanguage: lang } }),
    lang,
  );

  // --- Captures --------------------------------------------------------------------------
  await page.bringToFront();
  // The panel rendered rows before their pages loaded; drop cached default /_favicon/ answers.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.clearBrowserCache');
  await cdp.detach();
  await setTheme('dark');
  await shot('tree-dark.png');
  await setTheme('light');
  await shot('tree-light.png');
  await setTheme('amoled');
  await shot('tree-amoled.png');
  await setTheme('dark');

  // Row menu.
  try {
    await page.getByRole('button', { name: T('Menu for {0}', [D.listing]), exact: true }).click();
    await page.getByRole('dialog').waitFor();
    await shot('row-menu.png');
    await page.keyboard.press('Escape');
    await sleep(300);
  } catch (e) {
    console.log('skip row-menu', e.message.split('\n')[0]);
  }

  // Search.
  try {
    await page
      .getByRole('button', { name: T('Search everything · Alt+Shift+K'), exact: true })
      .click();
    await page.getByLabel(T('Find a workspace, folder or tab')).fill(D.search);
    await page.getByRole('option').first().waitFor();
    await shot('search.png');
    await page.keyboard.press('Escape');
    await sleep(400);
  } catch (e) {
    console.log('skip search', e.message.split('\n')[0]);
  }

  // Pinned folder.
  try {
    await cmd({ type: 'pin', id: launch, pinned: true });
    await sleep(600);
    await shot('tree-pinned-folder.png');
    await page.getByRole('button', { name: T('Open pinned folder {0}', [D.launch]) }).click();
    await page.getByRole('region', { name: T('Pinned folder {0}', [D.launch]) }).waitFor();
    await shot('pinned-folder-open.png');
    await page.getByRole('button', { name: T('Back to pinned tabs') }).click();
    await sleep(300);
    await cmd({ type: 'pin', id: launch, pinned: false });
  } catch (e) {
    console.log('skip pinned folder', e.message.split('\n')[0]);
  }

  // Bookmarks.
  try {
    await views()
      .getByRole('button', { name: T('Bookmarks'), exact: true })
      .click();
    const btree = page.getByRole('tree', { name: 'Bookmarks tree' });
    await btree.getByText(D.bmDev, { exact: true }).waitFor();
    for (const name of [D.bmDev, D.bmRead]) {
      const item = btree.getByRole('treeitem', { name: new RegExp(`^${name}`) }).first();
      if ((await item.getAttribute('aria-expanded')) === 'false') await item.click();
      await sleep(200);
    }
    await shot('bookmarks.png');
    const tools = page.getByRole('navigation', { name: T('Bookmark tools') });
    await tools.getByRole('button', { name: T('Site check') }).click();
    await sleep(800);
    const run = page.getByRole('button', { name: templateRegex(T('Check {0} links')) }).first();
    if (
      await run.waitFor({ timeout: 5000 }).then(
        () => true,
        () => false,
      )
    ) {
      await run.click();
      await page
        .getByText(templateRegex(T('Checking {0} of {1} links…')))
        .waitFor({ state: 'detached', timeout: 60000 })
        .catch(() => {});
      await sleep(1500);
    } else console.log('site check button not found');
    await shot('bookmarks-site-check.png');
  } catch (e) {
    console.log('skip bookmarks', e.message.split('\n')[0]);
  }

  // Tracker.
  try {
    await views()
      .getByRole('button', { name: T('Tracker'), exact: true })
      .click();
    await page.getByRole('region', { name: T('Activity tracker') }).waitFor();
    await sleep(1200);
    await shot('tracker.png');
    for (const tab of ['Map', 'Timeline']) {
      const b = page
        .getByRole('tab', { name: T(tab), exact: true })
        .or(page.getByRole('button', { name: T(tab), exact: true }));
      if (!(await b.count())) continue;
      await b.first().click();
      await sleep(1200);
      await shot(`tracker-${tab.toLowerCase()}.png`);
    }
    const group = page.getByRole('combobox', { name: T('Group by') });
    if (await group.count()) {
      await group.click();
      const folderOpt = page.getByRole('option', { name: new RegExp(T('Folder')) });
      if (await folderOpt.count()) {
        await folderOpt.first().click();
        await sleep(600);
        await shot('tracker-folders.png');
      } else await page.keyboard.press('Escape');
    }
  } catch (e) {
    console.log('skip tracker', e.message.split('\n')[0]);
  }

  // Settings: appearance + AI.
  try {
    await views()
      .getByRole('button', { name: T('Tabs'), exact: true })
      .click();
    await tree().waitFor();
    await page.getByRole('button', { name: T('General settings'), exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    for (const [file, section] of [
      ['settings-appearance.png', 'Appearance'],
      ['settings-ai.png', 'AI'],
    ]) {
      const btn = dialog
        .getByLabel(T('Settings sections'))
        .getByRole('button', { name: T(section), exact: true });
      if (!(await btn.count())) continue;
      await btn.click();
      await sleep(500);
      await shot(file);
    }
    await page.keyboard.press('Escape');
  } catch (e) {
    console.log('skip settings', e.message.split('\n')[0]);
  }
} catch (error) {
  console.error('Fatal:', error);
  process.exitCode = 1;
} finally {
  await context.close();
}
if (errors.length) console.log('page errors:', errors);
console.log(`Output: ${out}`);
