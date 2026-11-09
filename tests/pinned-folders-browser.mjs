import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
// A pinned folder sits in the pinned grid, opens into its tabs in place of the grid,
// keeps open while its tabs are used, nests into subfolders and steps back with Back/Esc.
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3'),
  profile = await mkdtemp(path.join(tmpdir(), 'nested-pinned-folders-')),
  shots = process.env.PINNED_FOLDER_SHOTS;
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 340, height: 760 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Folder fixture</title>' }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')),
    id = new URL(worker.url()).host;
  const page = await context.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const cmd = async (command) => {
    const r = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(r.ok, true, r.error);
    return r.value;
  };
  const tabIds = await worker.evaluate(async () => {
    const ids = [];
    for (const [url, pinned] of [
      ['https://pinned.test/one', true],
      ['https://pinned.test/two', true],
      ['https://docs.test/a', false],
      ['https://docs.test/b', false],
      ['https://docs.test/c', false],
      ['https://deep.test/inner', false],
    ])
      ids.push((await chrome.tabs.create({ url, active: false, pinned })).id);
    return ids;
  });
  let s = await cmd({ type: 'reconcile' });
  const node = (tabId) => s.bindings.find((b) => b.tabId === tabId).nodeId;
  const ws = s.nodes.find((n) => n.type === 'workspace');
  s = await cmd({ type: 'create', kind: 'folder', title: 'Docs', parentId: ws.id });
  const docs = s.nodes.find((n) => n.title === 'Docs');
  s = await cmd({ type: 'create', kind: 'folder', title: 'Deep', parentId: docs.id });
  const deep = s.nodes.find((n) => n.title === 'Deep');
  for (const tab of tabIds.slice(2, 5))
    await cmd({ type: 'move', id: node(tab), parentId: docs.id });
  await cmd({ type: 'move', id: node(tabIds[5]), parentId: deep.id });
  await cmd({ type: 'edit', id: node(tabIds[2]), title: 'Doc A' });
  s = await cmd({ type: 'pin', id: docs.id, pinned: true });
  assert.equal(s.nodes.find((n) => n.id === docs.id).pinnedFolder, true);

  const pinned = page.getByRole('region', { name: 'Pinned tabs', exact: true });
  const folderTile = pinned.getByRole('button', { name: 'Open pinned folder Docs' });
  await folderTile.waitFor();
  assert.equal(await pinned.locator('[data-pinned-node-id]').count(), 3);
  // Like a pinned tab, a pinned folder and everything in it leave the list.
  const tree = page.getByLabel('Workspace folders and tabs');
  const docsRow = tree.locator(`[data-node-id="${docs.id}"]`);
  await docsRow.waitFor({ state: 'detached' });
  assert.equal(await tree.locator(`[data-node-id="${node(tabIds[2])}"]`).count(), 0);
  if (shots) await pinned.screenshot({ path: path.join(shots, '1-grid.png') });

  // Opening: the grid gives way to the folder's own tiles, with a way back.
  await folderTile.click();
  const view = page.getByRole('region', { name: 'Pinned folder Docs' });
  await view.waitFor();
  if (shots) {
    await page.waitForTimeout(90);
    await page.screenshot({
      path: path.join(shots, '2-opening.png'),
      clip: { x: 0, y: 0, width: 340, height: 300 },
    });
  }
  await page.waitForTimeout(500);
  if (shots) await pinned.screenshot({ path: path.join(shots, '3-open.png') });
  const back = view.getByRole('button', { name: 'Back to pinned tabs' });
  assert.equal(await back.evaluate((b) => b === document.activeElement), true);
  assert.equal(
    await view.getByRole('button', { name: /^Switch to tab|^Open saved tab/ }).count(),
    3,
  );
  assert.equal(await view.getByRole('button', { name: 'Open pinned folder Deep' }).count(), 1);

  // A tab inside opens while the folder stays open.
  await view.getByRole('button', { name: /Doc A$/ }).click();
  await page.waitForFunction(async (tabId) => (await chrome.tabs.get(tabId)).active, tabIds[2]);
  // Opening a tab hides this test page (a normal tab, unlike the side panel); bring it back
  // so Chrome keeps running its animation frames.
  await page.bringToFront();
  await page.waitForTimeout(200);
  assert.equal(await view.isVisible(), true);

  // Nesting: a subfolder opens inside, the breadcrumb leads back.
  await view.getByRole('button', { name: 'Open pinned folder Deep' }).click();
  const inner = page.getByRole('region', { name: 'Pinned folder Deep' });
  await inner.waitFor();
  await page.waitForTimeout(450);
  if (shots) await pinned.screenshot({ path: path.join(shots, '4-nested.png') });
  assert.equal(
    await inner.getByRole('button', { name: /^Switch to tab|^Open saved tab/ }).count(),
    1,
  );
  await inner.getByRole('button', { name: 'Back to Docs' }).click();
  await view.waitFor();
  await page.waitForTimeout(450);
  // Escape returns to the main pins and focus lands on the folder tile.
  await page.keyboard.press('Escape');
  await folderTile.waitFor();
  await view.waitFor({ state: 'detached' });
  assert.equal(await folderTile.evaluate((b) => b === document.activeElement), true);
  if (shots) await pinned.screenshot({ path: path.join(shots, '5-back.png') });

  // Revealing something inside (search, "show in list") opens the folder in the grid.
  await cmd({ type: 'reveal', id: node(tabIds[5]) });
  await page.getByRole('region', { name: 'Pinned folder Deep' }).waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await folderTile.waitFor();

  // Unpinning from the folder menu removes the tile and brings the folder back to the list.
  await folderTile.click({ button: 'right' });
  await page.waitForTimeout(400);
  if (shots) await page.screenshot({ path: path.join(shots, '6-menu.png') });
  await page.getByRole('button', { name: 'Unpin folder' }).click();
  await page.waitForFunction(() => !document.querySelector('[data-pinned-folder]'));
  await docsRow.waitFor();
  await tree
    .locator(`[data-node-id="${node(tabIds[2])}"]`)
    .first()
    .waitFor();
  s = await cmd({ type: 'read' });
  assert.equal(s.nodes.find((n) => n.id === docs.id).pinnedFolder, undefined);
  assert.deepEqual(errors, []);
  console.log('pinned folders browser test passed');
} finally {
  await context.close();
}
