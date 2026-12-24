// Bookmarks view in the side panel: tree, editing, drag and drop, automatic filing.
// Optional permissions are pregranted in a copied manifest so no native prompt appears.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { cp, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';

const extension = await makeTempDir('nested-bookmarks-ext-');
await cp(path.resolve('.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
manifest.permissions.push(...manifest.optional_permissions);
delete manifest.optional_permissions;
await writeFile(path.join(extension, 'manifest.json'), JSON.stringify(manifest));
const out = path.resolve('.artifacts/ui/bookmarks');
await mkdir(out, { recursive: true });

const context = await chromium.launchPersistentContext(await makeTempDir('nested-bookmarks-'), {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 340, height: 760 },
});
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const fixture = await worker.evaluate(async () => {
    const [root] = await chrome.bookmarks.getTree();
    const bar = root.children.find((n) => n.folderType === 'bookmarks-bar' || n.id === '1');
    const other = root.children.find((n) => n.folderType === 'other' || n.id === '2');
    const dev = await chrome.bookmarks.create({ parentId: bar.id, title: 'Dev' });
    const news = await chrome.bookmarks.create({ parentId: bar.id, title: 'News' });
    await chrome.bookmarks.create({
      parentId: dev.id,
      title: 'Repo A',
      url: 'https://github.com/a',
    });
    const story = await chrome.bookmarks.create({
      parentId: other.id,
      title: 'Morning story',
      url: 'https://news.example/story',
    });
    return { bar: bar.id, other: other.id, dev: dev.id, news: news.id, story: story.id };
  });

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const views = page.getByRole('navigation', { name: 'Panel views' });
  await views.getByRole('button', { name: 'Bookmarks', exact: true }).click();
  const tree = page.getByRole('tree', { name: 'Bookmarks tree' });
  await tree.getByText('Dev', { exact: true }).waitFor();
  await tree.getByText('Morning story', { exact: true }).waitFor();
  console.log('PASS bookmarks view opens from the bottom switcher');

  // Explicit opt-in: fresh profiles do not automatically move bookmarks or send them to AI.
  await worker.evaluate(() =>
    chrome.storage.local.set({ nestedBookmarkSettings: { autoSort: true } }),
  );
  // Automatic filing: a new GitHub bookmark saved via the browser star goes into Dev.
  const starred = await worker.evaluate(
    (parentId) =>
      chrome.bookmarks.create({ parentId, title: 'Repo B', url: 'https://github.com/b' }),
    fixture.other,
  );
  await worker.evaluate(
    (args) =>
      new Promise((resolve, reject) => {
        const until = Date.now() + 8000;
        const poll = async () => {
          const [node] = await chrome.bookmarks.get(args.id);
          if (node.parentId === args.dev) return resolve(true);
          if (Date.now() > until) {
            const log = await chrome.storage.local.get([
              'nestedBookmarkActivity',
              'nestedBookmarkSettings',
            ]);
            return reject(Error(`Still in ${node.parentId}: ${JSON.stringify(log)}`));
          }
          setTimeout(poll, 200);
        };
        void poll();
      }),
    { id: starred.id, dev: fixture.dev },
  );
  console.log('PASS new bookmark is filed into the folder that already holds that site');

  // Folders open in place; an empty one says so and offers to save the current page there.
  await tree.getByText('News', { exact: true }).click();
  await tree.getByText('Empty folder', { exact: true }).waitFor();
  console.log('PASS an empty folder shows a placeholder row');

  // Right-click opens the same kind of menu as a tab row.
  await tree.getByText('News', { exact: true }).click({ button: 'right' });
  await page.getByRole('button', { name: 'New folder here', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Sort A–Z (folders first)', exact: true }).waitFor();
  await page.keyboard.press('Escape');
  // The folder list hangs on its button: without its ref it opened above the window.
  await tree.getByText('News', { exact: true }).click({ button: 'right' });
  await page.getByRole('button', { name: 'Move to…', exact: true }).click();
  const find = page.getByLabel('Find bookmark folder', { exact: true });
  await find.waitFor();
  await page.waitForTimeout(250);
  const at = await find.boundingBox();
  assert.ok(
    at && at.y >= 0 && at.y + at.height <= page.viewportSize().height,
    `Folder list is in view: ${JSON.stringify(at)}`,
  );
  await page.keyboard.press('Escape');
  await find.waitFor({ state: 'detached' });
  await page.waitForTimeout(150);
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: 'New folder here', exact: true })
    .waitFor({ state: 'detached' });
  console.log('PASS right-click opens the folder menu and its folder list');

  // Drag a bookmark into a folder.
  await tree
    .getByText('Morning story', { exact: true })
    .dragTo(tree.getByText('News', { exact: true }));
  await page.waitForFunction(
    async ({ id, parent }) => (await chrome.bookmarks.get(id))[0].parentId === parent,
    { id: fixture.story, parent: fixture.news },
  );
  console.log('PASS drag and drop moves a bookmark into a folder');

  // One bookmark is deleted at once and comes back with Undo.
  const extra = await page.evaluate(
    (parentId) =>
      chrome.bookmarks.create({ parentId, title: 'Goes away', url: 'https://gone.test/' }),
    fixture.other,
  );
  const goes = tree.getByText('Goes away', { exact: true });
  await page.waitForTimeout(500);
  if (!(await goes.count())) await tree.getByText('Other bookmarks', { exact: true }).click();
  await goes.click({ button: 'right' });
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await goes.waitFor({ state: 'detached' });
  assert.equal(await page.getByRole('dialog').count(), 0, 'One bookmark needs no confirmation');
  await page.getByRole('button', { name: 'Undo', exact: true }).last().click();
  await goes.waitFor();
  assert.ok(extra.id);
  console.log('PASS one bookmark is deleted at once and Undo brings it back');

  // Rename through the editor sheet.
  const story = tree.getByText('Morning story', { exact: true });
  if (!(await story.isVisible())) await tree.getByText('News', { exact: true }).click();
  await story.click({ button: 'right' });
  await page.getByRole('button', { name: 'Copy link', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Evening story');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.waitForFunction(
    async (id) => (await chrome.bookmarks.get(id))[0].title === 'Evening story',
    fixture.story,
  );
  console.log('PASS editing renames the Chrome bookmark');

  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'tree-340.png') });
  await views.screenshot({ path: path.join(out, 'switcher-340.png') });
  await page.setViewportSize({ width: 260, height: 700 });
  await page.waitForTimeout(200);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  assert.ok(overflow <= 1, `No horizontal overflow at 260px: ${overflow}`);
  await page.screenshot({ path: path.join(out, 'tree-260.png') });
  console.log('PASS bookmarks view fits a 260px panel without page errors');

  // Site check and duplicates were built for a full page; they must read well in the panel.
  await page.setViewportSize({ width: 340, height: 760 });
  await worker.evaluate(async (dev) => {
    const urls = [];
    for (let i = 0; i < 3; i++) {
      const url = `https://broken${i}.example/some/long/path/that/no/longer/exists`;
      await chrome.bookmarks.create({ parentId: dev, title: `Old documentation page ${i}`, url });
      await chrome.bookmarks.create({ parentId: dev, title: `Copy of documentation ${i}`, url });
      urls.push(url);
    }
    const now = Date.now();
    await chrome.storage.local.set({
      nestedBookmarkSiteCheck: {
        results: Object.fromEntries(
          urls.map((u) => [
            u,
            {
              page: { status: 'http-error', code: 404 },
              domain: { status: 'alive' },
              checkedAt: now,
            },
          ]),
        ),
        kept: [],
        basic: false,
        finishedAt: now,
      },
    });
  }, fixture.dev);
  await page.reload();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  await views.getByRole('button', { name: 'Bookmarks', exact: true }).click();
  await tree.waitFor();
  const narrow = async (name) => {
    const width = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const titles = [...document.querySelectorAll('li .truncate.text-sm')].map(
        (el) => el.parentElement.parentElement.getBoundingClientRect().width,
      );
      return { overflow, narrowest: Math.min(...titles) };
    });
    assert.ok(width.overflow <= 1, `${name}: no horizontal overflow (${width.overflow})`);
    assert.ok(width.narrowest > 150, `${name}: titles get real width (${width.narrowest}px)`);
  };
  const tools = page.getByRole('navigation', { name: 'Bookmark tools' });
  await tools.screenshot({ path: path.join(out, 'tools-340.png') });
  await tools.getByRole('button', { name: 'Site check' }).click();
  await page.getByText('Old documentation page 0', { exact: true }).waitFor();
  await narrow('Site check');
  await page.screenshot({ path: path.join(out, 'site-check-340.png') });
  // Opening a result marks it as under review; marking it fine closes that tab again.
  const row = page.locator('li').filter({ hasText: 'Old documentation page 0' });
  assert.match(
    await row.getByRole('button', { name: /Open home page .*Alive/ }).getAttribute('title'),
    /broken0\.example/,
  );
  const opened = context.waitForEvent('page');
  await row.getByRole('button', { name: 'Open page', exact: true }).click();
  const review = await opened;
  await row.getByText(/Open in a tab for review/).waitFor();
  await page.bringToFront();
  await page.screenshot({ path: path.join(out, 'site-check-review-340.png') });
  const closed = review.waitForEvent('close', { timeout: 10000 });
  await row.getByRole('button', { name: 'Mark as fine' }).click();
  await closed;
  await tools.getByRole('button', { name: 'Duplicates' }).click();
  await page.getByText('Copy of documentation 0').first().waitFor();
  await narrow('Duplicates');
  await page.screenshot({ path: path.join(out, 'duplicates-340.png') });
  console.log('PASS site check and duplicates fit a 340px panel');

  await tools.getByRole('button', { name: 'Filing history' }).click();
  await page.getByText('Repo B', { exact: false }).first().waitFor();
  await narrow('Filing history');
  await page.screenshot({ path: path.join(out, 'history-340.png') });
  await tools.getByRole('button', { name: 'Save page' }).click();
  await page.getByText('Switch to a web page first').waitFor();
  await page.screenshot({ path: path.join(out, 'save-340.png') });
  console.log('PASS filing history and save page explain themselves');

  // Bookmark settings live in General settings, not inside the view.
  await page.getByRole('button', { name: 'General settings' }).click();
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('button', { name: 'Bookmarks' })
    .click();
  await page.getByLabel('Automatically file new bookmarks').waitFor();
  await page.getByLabel('Order').waitFor();
  await page.screenshot({ path: path.join(out, 'settings-340.png') });
  assert.deepEqual(errors, []);
  console.log('PASS bookmark settings are a General settings section');
} finally {
  await context.close();
}
