// Records real Side Buddy Manager footage for the promo video. Run after npm run build:
//   node tests/promo/capture.mjs [--lang en|uk|pl] [clipName ...]
// Seeds demo data in a fresh profile, keeps a CDP screencast running on the panel page and
// drives it with real mouse and keyboard input. Writes frames plus a clip manifest with
// cursor/click/key events to .artifacts/promo/<lang>/raw/.
import { chromium } from 'playwright';
import { mkdtemp, cp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { seedDemo } from './seed.mjs';
import { parseLang, translator, templateRegex, demo, BROWSER_LOCALE } from '../store-i18n.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const argv = process.argv.slice(2);
const lang = parseLang(argv);
const T = translator(lang);
const D = demo(lang);
const saveClose = templateRegex(T('Save and close'));
const out = path.join(root, '.artifacts/promo', lang, 'raw');
const only = argv.filter((a, i) => a !== '--lang' && argv[i - 1] !== '--lang');
await rm(path.join(out, 'frames'), { recursive: true, force: true });
await mkdir(path.join(out, 'frames'), { recursive: true });

const extension = await mkdtemp(path.join(tmpdir(), 'promo-ext-'));
await cp(path.join(root, '.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
manifest.permissions.push(...(manifest.optional_permissions ?? []));
delete manifest.optional_permissions;
await writeFile(path.join(extension, 'manifest.json'), JSON.stringify(manifest));

const PANEL = { width: 380, height: 720 };
const context = await chromium.launchPersistentContext(await mkdtemp(path.join(tmpdir(), 'promo-')), {
  channel: 'chromium',
  headless: true,
  deviceScaleFactor: 2,
  locale: BROWSER_LOCALE[lang],
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, `--lang=${BROWSER_LOCALE[lang]}`],
  viewport: PANEL,
});
context.setDefaultTimeout(12000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => Date.now() / 1000;

const clips = [];
const events = [];
const frames = [];
let current = null;
let pos = { x: 330, y: 760 };

try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = await context.newPage();
  for (const p of context.pages()) if (p !== page) await p.close();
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
  console.log('seeding demo data…');
  const ids = await seedDemo({ context, worker, page, cmd, lang });
  await page.bringToFront();
  await page.evaluate(() => {
    localStorage.setItem('nested-theme', 'dark');
    localStorage.removeItem('nested-accent');
  });
  // Rows rendered before their pages loaded; drop cached default /_favicon/ answers.
  const warm = await context.newCDPSession(page);
  await warm.send('Network.clearBrowserCache');
  await warm.detach();
  await page.reload();
  await tree().waitFor();
  await sleep(1500);

  // --- Screencast ----------------------------------------------------------------------
  const cdp = await context.newCDPSession(page);
  let n = 0;
  const writes = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const file = `f${String(n++).padStart(6, '0')}.jpg`;
    frames.push({ file, t: metadata.timestamp });
    writes.push(writeFile(path.join(out, 'frames', file), Buffer.from(data, 'base64')));
  });
  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 94,
    maxWidth: PANEL.width * 2,
    maxHeight: PANEL.height * 2,
    everyNthFrame: 1,
  });
  await sleep(500);

  // --- Input helpers (logged) ----------------------------------------------------------
  const log = (type, extra = {}) => events.push({ t: now(), type, x: pos.x, y: pos.y, ...extra });
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
  const move = async (x, y, ms = 650) => {
    const from = { ...pos };
    const steps = Math.max(2, Math.round(ms / 16));
    const t0 = Date.now();
    for (let i = 1; i <= steps; i++) {
      const p = ease(i / steps);
      pos = { x: from.x + (x - from.x) * p, y: from.y + (y - from.y) * p };
      await page.mouse.move(pos.x, pos.y);
      log('move');
      const wait = t0 + (ms * i) / steps - Date.now();
      if (wait > 0) await sleep(wait);
    }
  };
  const center = async (locator) => {
    await locator.waitFor();
    const b = await locator.boundingBox();
    if (!b) throw new Error('no box');
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const hover = async (locator, ms) => {
    const c = await center(locator);
    await move(c.x, c.y, ms);
  };
  const click = async (locator, ms) => {
    if (locator) {
      await hover(locator, ms);
      // Menus animate in; follow the target if it moved while the cursor travelled.
      for (let i = 0; i < 4; i++) {
        await sleep(60);
        const c = await center(locator);
        if (Math.hypot(c.x - pos.x, c.y - pos.y) < 1.5) break;
        await move(c.x, c.y, 160);
      }
    }
    log('down');
    await page.mouse.down();
    await sleep(90);
    await page.mouse.up();
    log('click');
  };
  const type = async (text, delay = 115) => {
    for (const ch of text) {
      await page.keyboard.type(ch);
      log('key', { key: ch });
      await sleep(delay + ((ch.charCodeAt(0) * 17) % 40));
    }
  };
  const press = async (key) => {
    await page.keyboard.press(key);
    log('key', { key });
  };
  const clip = async (name, fn) => {
    if (only.length && !only.includes(name)) return;
    console.log(`clip ${name}`);
    current = { name, start: now(), marks: [] };
    try {
      await fn();
    } catch (e) {
      console.log(`  clip ${name} failed:`, e.message.split('\n')[0]);
      current.failed = true;
    }
    current.end = now();
    current.cursorEnd = { ...pos };
    clips.push(current);
    await page.screenshot({ path: path.join(out, `end-${name}.png`) });
    current = null;
  };
  const mark = (label) => current?.marks.push({ t: now(), label });
  const row = (title) => tree().getByRole('treeitem', { name: title, exact: true }).first();
  const rowEl = (title) => page.locator('[role=treeitem]').filter({ has: page.locator('.row-title', { hasText: title }) }).first();
  const views = () => page.getByRole('navigation', { name: T('Panel views') });
  const setTheme = async (theme) => {
    await page.evaluate((theme) => {
      localStorage.setItem('nested-theme', theme);
      window.dispatchEvent(new StorageEvent('storage', { key: 'nested-theme' }));
    }, theme);
    log('theme', { theme });
  };

  // --- Clips ---------------------------------------------------------------------------
  await clip('tree', async () => {
    await sleep(500);
    await move(250, 420, 900);
    await sleep(250);
    const research = rowEl(D.research);
    await hover(research, 600);
    await sleep(300);
    await click(research.getByRole('button', { name: T('Collapse folder') }), 450);
    await sleep(900);
    await click(null);
    await sleep(900);
    await hover(rowEl('Quick Start'), 700);
    await sleep(500);
    await hover(rowEl(D.tokens), 600);
    await sleep(700);
  });

  await clip('saveclose', async () => {
    const target = rowEl('wxt-dev/wxt');
    await hover(target, 700);
    await sleep(400);
    await click(target.getByRole('button', { name: saveClose }), 450);
    mark('saved');
    await sleep(1100);
    const second = rowEl('Quick Start');
    await hover(second, 500);
    await sleep(300);
    await click(second.getByRole('button', { name: saveClose }), 400);
    mark('saved');
    await sleep(1300);
  });

  await clip('drag', async () => {
    const handle = page.locator('.row-title').filter({ hasText: /web\.dev|Web Vitals/i }).first();
    const target = page.locator('.row-title').filter({ hasText: D.research }).first();
    await hover(handle, 800);
    await sleep(300);
    log('down');
    await page.mouse.down();
    const a = await center(handle);
    await move(a.x + 12, a.y, 120);
    const b = await center(target);
    await move(b.x, b.y, 1100);
    await sleep(350);
    await page.mouse.up();
    log('drop');
    await sleep(1300);
  });

  const wheel = async (dy, ms = 700) => {
    const steps = Math.round(ms / 40);
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, dy / steps);
      log('wheel');
      await sleep(40);
    }
  };

  await clip('pinned', async () => {
    await move(200, 470, 700);
    await wheel(420, 800);
    await sleep(400);
    await hover(rowEl(D.launch), 600);
    await sleep(300);
    await click(page.getByRole('button', { name: T('Menu for {0}', [D.launch]), exact: true }), 500);
    await page.getByRole('dialog').waitFor();
    await sleep(700);
    await page.screenshot({ path: path.join(out, 'debug-menu.png') });
    await click(page.getByRole('dialog').getByRole('button', { name: T('Pin folder') }).first(), 600);
    mark('pinned');
    await sleep(500);
    if (await page.getByRole('dialog').count()) {
      await press('Escape');
    }
    await sleep(500);
    await move(200, 420, 500);
    await wheel(-700, 700);
    await sleep(500);
    await click(page.getByRole('button', { name: T('Open pinned folder {0}', [D.launch]) }), 700);
    await sleep(1400);
    await hover(page.getByRole('region', { name: T('Pinned folder {0}', [D.launch]) }), 500);
    await sleep(600);
  });

  await clip('search', async () => {
    const back = page.getByRole('button', { name: T('Back to pinned tabs') });
    if (await back.count()) {
      await back.click();
      await sleep(300);
    }
    await click(page.getByRole('button', { name: T('Search everything · Alt+Shift+K'), exact: true }), 800);
    await page.getByLabel(T('Find a workspace, folder or tab')).waitFor();
    await sleep(500);
    await type(D.search);
    await sleep(700);
    for (let i = 0; i < 3; i++) {
      await press('ArrowDown');
      await sleep(380);
    }
    await sleep(700);
    await press('Escape');
    await sleep(400);
  });

  await clip('bookmarks', async () => {
    await click(views().getByRole('button', { name: T('Bookmarks'), exact: true }), 800);
    const btree = page.getByRole('tree', { name: 'Bookmarks tree' });
    await btree.getByText(D.bmDev, { exact: true }).waitFor();
    await sleep(700);
    for (const name of [D.bmDev, D.bmTools, D.bmDesign]) {
      const item = btree.getByRole('treeitem', { name: new RegExp(`^${name}`) }).first();
      if ((await item.getAttribute('aria-expanded')) === 'false') await click(item.locator('.row-title, span').first(), 550);
      await sleep(650);
    }
    await sleep(600);
  });

  await clip('tracker', async () => {
    await click(views().getByRole('button', { name: T('Tracker'), exact: true }), 800);
    await page.getByRole('region', { name: T('Activity tracker') }).waitFor();
    await sleep(1600);
    for (const tab of ['Map', 'Timeline']) {
      const b = page.getByRole('tab', { name: T(tab), exact: true }).or(page.getByRole('button', { name: T(tab), exact: true }));
      if (!(await b.count())) continue;
      await click(b.first(), 650);
      await sleep(1700);
    }
  });

  await clip('themes', async () => {
    await click(views().getByRole('button', { name: T('Tabs'), exact: true }), 700);
    await tree().waitFor();
    await sleep(700);
    await click(page.getByRole('button', { name: T('Switch to light theme') }), 700);
    await sleep(900);
    for (const theme of ['sky', 'lavender', 'blue', 'purple', 'forest', 'petrol', 'coffee', 'amoled', 'dark']) {
      await setTheme(theme);
      await sleep(theme === 'dark' ? 900 : 520);
    }
  });

  await sleep(400);
  await cdp.send('Page.stopScreencast');
  await Promise.all(writes);
} catch (error) {
  console.error('Fatal:', error);
  process.exitCode = 1;
} finally {
  await writeFile(
    path.join(out, 'manifest.json'),
    JSON.stringify({ panel: PANEL, scale: 2, frames, clips, events }, null, 1),
  );
  await context.close();
}
console.log(`frames: ${frames.length}, clips: ${clips.map((c) => `${c.name}${c.failed ? '(failed)' : ''}`).join(', ')}`);
