// Real Chrome capture + IndexedDB + offline viewers; no live AI requests or real bookmarks.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { cp, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { makeTempDir } from './temp-dir.mjs';

const server = createServer((req, res) => {
  if (req.url === '/style.css') {
    res.setHeader('Content-Type', 'text/css');
    res.end('body{font:20px system-ui;background:#f8f5ed}section{height:2300px}');
    return;
  }
  res.setHeader('Content-Type', 'text/html');
  res.end(
    '<!doctype html><title>Archive fixture</title><link rel="stylesheet" href="/style.css"><h1>Preserve this page</h1><section>Offline text with українська мова.</section><footer>End of archived page</footer>',
  );
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const temp = await makeTempDir('nested-snapshots-');
const out = path.resolve('.artifacts/ui/bookmark-snapshots');
await mkdir(out, { recursive: true });
const extension = path.join(temp, 'extension');
await cp(path.resolve('.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
manifest.permissions.push('bookmarks');
manifest.optional_permissions = manifest.optional_permissions.filter((p) => p !== 'bookmarks');
manifest.host_permissions = ['https://generativelanguage.googleapis.com/*'];
await writeFile(path.join(extension, 'manifest.json'), JSON.stringify(manifest));
const context = await chromium.launchPersistentContext(path.join(temp, 'profile'), {
  channel: 'chromium',
  headless: process.env.SNAPSHOT_HEADED !== '1',
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 340, height: 800 },
});
try {
  context.setDefaultTimeout(20000);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const fixture = await worker.evaluate(async (origin) => {
    await chrome.storage.local.set({
      nestedBookmarkSettings: { autoSort: false },
      nestedAI: { apiKey: 'fixture-only', model: 'fixture' },
    });
    const folder = await chrome.bookmarks.create({ parentId: '1', title: 'Archive research' });
    const child = await chrome.bookmarks.create({ parentId: folder.id, title: 'Deep research' });
    const saved = await chrome.bookmarks.create({
      parentId: child.id,
      title: 'Archive fixture',
      url: origin + '/article',
    });
    const outside = await chrome.bookmarks.create({
      parentId: '2',
      title: 'Outside scope',
      url: origin + '/outside',
    });
    return { folder, child, saved, outside };
  }, origin);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page
    .getByRole('navigation', { name: 'Panel views' })
    .getByRole('button', { name: 'Bookmarks', exact: true })
    .click();
  const tree = page.getByRole('tree', { name: 'Bookmarks tree' });
  await tree.getByText('Archive research', { exact: true }).click();
  await tree.getByText('Deep research', { exact: true }).click();
  let prompts = [];
  await page.route('https://generativelanguage.googleapis.com/**', async (route) => {
    prompts.push(route.request().postDataJSON().contents[0].parts[0].text);
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        candidates: [
          {
            finishReason: 'STOP',
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    moves: [
                      {
                        bookmarkId: fixture.saved.id,
                        folderId: fixture.folder.id,
                        reason: 'Matches your goal.',
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
    });
  });
  await tree.getByText('Archive research', { exact: true }).click({ button: 'right' });
  await page.getByRole('button', { name: 'AI sort this folder', exact: true }).click();
  await page
    .getByLabel('What do you want to achieve? (optional)')
    .fill('Keep research together by subject');
  await page.screenshot({ path: path.join(out, 'ai-sort.png') });
  await page.getByRole('button', { name: 'Suggest organization' }).click();
  await page.getByRole('heading', { name: 'Review AI moves' }).waitFor();
  assert.ok(prompts[0].includes('Keep research together by subject'));
  assert.ok(prompts[0].includes('Archive fixture'));
  assert.ok(!prompts[0].includes('Outside scope'));
  assert.equal(
    (await worker.evaluate((id) => chrome.bookmarks.get(id), fixture.saved.id))[0].parentId,
    fixture.child.id,
    'review does not mutate bookmarks',
  );
  await page.keyboard.press('Escape');
  const row = tree.getByRole('treeitem', { name: 'Archive fixture', exact: true });
  await row.click({ button: 'right' });
  await page.getByRole('button', { name: 'AI sort this bookmark', exact: true }).click();
  await page.getByRole('button', { name: 'Suggest organization' }).click();
  await page.getByRole('heading', { name: 'Review AI moves' }).waitFor();
  assert.ok(prompts[1].includes('Archive fixture') && !prompts[1].includes('Outside scope'));
  await page.keyboard.press('Escape');
  console.log(
    'PASS folder descendants and individual menu action, optional note, review before move',
  );

  await row.click({ button: 'right' });
  await page.getByRole('button', { name: 'Page snapshots', exact: true }).last().click();
  await page.screenshot({ path: path.join(out, 'create-340.png') });
  await page.setViewportSize({ width: 260, height: 800 });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'snapshot sheet fits a narrow panel',
  );
  await page.screenshot({ path: path.join(out, 'create-260.png') });
  await page.setViewportSize({ width: 340, height: 800 });
  const snapshotIds = [];
  const readSnapshots = () =>
    page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const request = indexedDB.open('nested-page-snapshots');
          request.onsuccess = () => {
            const db = request.result;
            const read = db.transaction('snapshots').objectStore('snapshots').getAll();
            read.onsuccess = () => {
              resolve(read.result);
              db.close();
            };
            read.onerror = () => reject(read.error);
          };
          request.onerror = () => reject(request.error);
        }),
    );
  for (const format of ['png', 'pdf', 'mhtml']) {
    await page.locator(`input[name="snapshot-format"][value="${format}"]`).check();
    await page.getByRole('button', { name: 'Create snapshot', exact: true }).click();
    await page
      .getByRole('button', { name: 'Create snapshot', exact: true })
      .waitFor({ timeout: 60000 });
    const alert = page.getByRole('alert');
    if (await alert.count()) assert.fail(await alert.first().textContent());
    const rows = await readSnapshots();
    const meta = rows.find((r) => r.format === format);
    assert.ok(meta && meta.size > 100, `${format} stored`);
    snapshotIds.push(meta.id);
    const signature = await page.evaluate(
      (id) =>
        new Promise((resolve, reject) => {
          const request = indexedDB.open('nested-page-snapshots');
          request.onsuccess = () => {
            const db = request.result;
            const read = db.transaction('files').objectStore('files').get(id);
            read.onsuccess = async () => {
              const file = read.result.content;
              const bytes = new Uint8Array(await file.arrayBuffer());
              resolve({ first: [...bytes.slice(0, 8)], text: await file.text() });
              db.close();
            };
            read.onerror = () => reject(read.error);
          };
        }),
      meta.id,
    );
    if (format === 'png') assert.deepEqual(signature.first, [137, 80, 78, 71, 13, 10, 26, 10]);
    if (format === 'pdf') assert.ok(signature.text.startsWith('%PDF-'));
    if (format === 'mhtml')
      assert.ok(
        signature.text.includes('multipart/related') &&
          signature.text.includes('End of archived page'),
      );
    assert.equal(
      (await worker.evaluate(() => chrome.tabs.query({}))).filter((t) => t.url?.startsWith(origin))
        .length,
      0,
      'temporary capture tab closed',
    );
    console.log(`PASS real ${format} capture, stored file signature and cleanup`);
  }
  await page.keyboard.press('Escape');
  await page.reload();
  await page
    .getByRole('navigation', { name: 'Panel views' })
    .getByRole('button', { name: 'Bookmarks', exact: true })
    .click();
  await page.getByRole('button', { name: 'More tools', exact: true }).click();
  await page.getByRole('button', { name: 'Page snapshots', exact: true }).click();
  await page.getByRole('button', { name: 'View snapshot' }).first().waitFor();
  assert.equal(
    await page.getByRole('button', { name: 'View snapshot' }).count(),
    3,
    'snapshots survive reload',
  );
  await worker.evaluate((id) => chrome.bookmarks.remove(id), fixture.saved.id);
  assert.equal((await readSnapshots()).length, 3, 'deleting bookmark retains archive');
  const library = await page.evaluate(() =>
    chrome.runtime.sendMessage({ channel: 'nested-tabs', command: { type: 'read' } }),
  );
  assert.ok(library.ok);
  assert.ok(
    !library.value.nodes.some((n) => n.url?.startsWith(origin)),
    'capture tabs do not become saved tabs',
  );
  const downloadPromise = page.waitForEvent('download');
  await page
    .locator('article')
    .filter({ hasText: 'MHTML' })
    .getByRole('button', { name: 'Download', exact: true })
    .click();
  const downloaded = await downloadPromise;
  const archivePath = path.join(temp, 'saved-page.mhtml');
  await downloaded.saveAs(archivePath);
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  const offlineArchive = await context.newPage();
  await offlineArchive.goto(pathToFileURL(archivePath).href);
  await offlineArchive.getByText('End of archived page', { exact: true }).waitFor();
  assert.equal(
    await offlineArchive.evaluate(() => getComputedStyle(document.body).backgroundColor),
    'rgb(248, 245, 237)',
    'MHTML keeps external stylesheet after server is gone',
  );
  await offlineArchive.close();
  console.log('PASS downloaded MHTML reopens offline with full text and embedded stylesheet');
  for (const snapshotId of snapshotIds) {
    const viewer = await context.newPage();
    await viewer.goto(`chrome-extension://${id}/snapshot.html?id=${snapshotId}`);
    await viewer.getByRole('heading', { name: 'Archive fixture' }).waitFor();
    assert.equal(await viewer.getByRole('alert').count(), 0);
    if (await viewer.locator('img').count()) {
      await viewer.waitForFunction(() => document.querySelector('img')?.naturalHeight > 0);
      if (snapshotId === snapshotIds[0])
        assert.ok(
          (await viewer.locator('img').evaluate((img) => img.naturalHeight)) > 2300,
          'PNG is full page',
        );
    } else assert.ok((await viewer.locator('iframe').getAttribute('src')).startsWith('blob:'));
    await viewer.close();
  }
  await page.screenshot({ path: path.join(out, 'archive.png') });
  await page.getByRole('button', { name: 'Delete snapshot', exact: true }).first().click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('article').length === 2);
  assert.equal((await readSnapshots()).length, 2);
  assert.deepEqual(errors, []);
  console.log(
    'PASS durable archive, offline viewer, bookmark deletion independence and snapshot deletion',
  );
} finally {
  await context.close();
  server.close();
}
