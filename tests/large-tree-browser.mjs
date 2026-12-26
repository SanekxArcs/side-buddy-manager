import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..');
const profile = await makeTempDir('nested-large-tree-');
const extension = path.join(root, '.output/chrome-mv3');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 850 },
});
const measurements = {};
try {
  context.setDefaultTimeout(30000);
  context.setDefaultNavigationTimeout(15000);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = await context.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const command = async (command) => {
    const response = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(response.ok, true, response.error);
    return response.value;
  };
  const node = (id, type, title, parentId, position = 0) => ({
    id,
    type,
    title,
    parentId,
    position,
    expanded: true,
    color: 'blue',
    nativeEnabled: false,
    closePolicy: 'ask',
    updatedAt: 1,
  });
  const wide = node('wide', 'workspace', 'Large library', null),
    deep = node('deep', 'workspace', 'Deep hierarchy', null);
  const nodes = [wide, deep];
  for (let i = 0; i < 10000; i++)
    nodes.push({
      ...node(`link-${i}`, 'tab', `Entry ${i}`, wide.id, i),
      url: `https://example.test/${i}`,
    });
  let parent = deep.id;
  for (let i = 0; i < 2500; i++) {
    const n = node(`depth-${i}`, 'folder', `Depth ${i}`, parent);
    nodes.push(n);
    parent = n.id;
  }
  let at = performance.now();
  const state = await command({ type: 'import', text: JSON.stringify({ version: 1, nodes }) });
  measurements.importMs = performance.now() - at;
  const last = state.nodes.find((n) => n.url === 'https://example.test/9999');
  at = performance.now();
  await command({ type: 'reveal', id: last.id });
  const list = page.getByTestId('tab-list-scroll');
  await page.locator(`[data-node-id="${last.id}"]`).waitFor();
  measurements.reveal10kMs = performance.now() - at;
  assert.ok((await page.locator('[data-windowed=true]').count()) > 0);
  assert.ok(
    (await list.locator('[data-node-id]').count()) < 150,
    'Large library must not mount 10,000 rows',
  );
  const rect = await page.locator(`[data-node-id="${last.id}"]`).boundingBox(),
    bounds = await list.boundingBox();
  assert.ok(
    rect.y >= bounds.y - 1 && rect.y + rect.height <= bounds.y + bounds.height + 1,
    'Revealed row is visible',
  );
  // Chrome events from the import may still be reconciled; wait until the revision holds still.
  let revision = -1;
  for (let i = 0, same = 0; i < 40 && same < 3; i++) {
    const now = (await command({ type: 'read' })).revision;
    same = now === revision ? same + 1 : 0;
    revision = now;
    await page.waitForTimeout(250);
  }
  const previous = await page.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open('nested-tabs-v1');
      r.onsuccess = () => resolve(r.result);
    });
    const value = await new Promise((resolve) => {
      const r = db.transaction('snapshots').objectStore('snapshots').get('previous');
      r.onsuccess = () => resolve(r.result);
    });
    db.close();
    return value?.value.revision;
  });
  for (let i = 0; i < 5; i++) assert.equal((await command({ type: 'read' })).revision, revision);
  assert.equal(
    await page.evaluate(async () => {
      const db = await new Promise((resolve) => {
        const r = indexedDB.open('nested-tabs-v1');
        r.onsuccess = () => resolve(r.result);
      });
      const value = await new Promise((resolve) => {
        const r = db.transaction('snapshots').objectStore('snapshots').get('previous');
        r.onsuccess = () => resolve(r.result);
      });
      db.close();
      return value?.value.revision;
    }),
    previous,
    'Passive reads must preserve the prior recovery snapshot',
  );
  await page.getByRole('button', { name: 'Search everything · Alt+Shift+K', exact: true }).click();
  const search = page.getByLabel('Find a workspace, folder or tab');
  at = performance.now();
  await search.fill('Entry 9999');
  await page.getByRole('option').filter({ hasText: 'Entry 9999' }).first().waitFor();
  measurements.search10kMs = performance.now() - at;
  await search.press('Escape');
  const lastFolder = state.nodes.find((n) => n.title === 'Depth 2499');
  at = performance.now();
  await command({ type: 'reveal', id: lastFolder.id });
  await page.locator(`[data-node-id="${lastFolder.id}"]`).waitFor();
  measurements.reveal2500DeepMs = performance.now() - at;
  assert.equal(
    await page.locator(`[data-node-id="${lastFolder.id}"]`).getAttribute('aria-level'),
    '2500',
  );
  assert.ok((await list.locator('[data-node-id]').count()) < 150);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, 'screenshots/large-tree.png'),
    animations: 'disabled',
  });
  await writeFile(
    path.join(root, 'screenshots/large-tree-metrics.json'),
    JSON.stringify(measurements, null, 2),
  );
  console.log(
    'PASS: 10k links / 2,500-level hierarchy, bounded DOM, reveal scrolling, local search and read-only recovery snapshot.',
    measurements,
  );
} finally {
  await context.close();
}
