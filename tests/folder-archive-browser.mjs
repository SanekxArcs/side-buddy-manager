import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3');
const profile = await makeTempDir('nested-folder-archive-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 300, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Pinned project</title>' }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host,
    page = await context.newPage(),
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
  let s = await cmd({ type: 'create', kind: 'folder', title: 'Client Leads' });
  const parent = s.nodes.find((n) => n.title === 'Client Leads');
  s = await cmd({ type: 'create', kind: 'folder', title: 'Active project', parentId: parent.id });
  const active = s.nodes.find((n) => n.title === 'Active project');
  s = await cmd({ type: 'create', kind: 'folder', title: 'Completed client', parentId: parent.id });
  const folder = s.nodes.find((n) => n.title === 'Completed client');
  s = await cmd({ type: 'create', kind: 'folder', title: 'Deliverables', parentId: folder.id });
  const nested = s.nodes.find((n) => n.title === 'Deliverables');
  s = await cmd({
    type: 'create',
    kind: 'tab',
    title: 'Archived project brief',
    url: 'https://archive.test/brief',
    parentId: nested.id,
  });
  const link = s.nodes.find((n) => n.title === 'Archived project brief');
  const native = await worker.evaluate(() =>
    chrome.tabs.create({ url: 'https://archive.test/live', active: false, pinned: true }),
  );
  s = await cmd({ type: 'reconcile' });
  const pin = s.bindings.find((b) => b.tabId === native.id).nodeId;
  await cmd({ type: 'move', id: pin, parentId: nested.id });
  await cmd({ type: 'edit', id: pin, title: 'Pinned archive reference' });
  const main = page.getByRole('tree', { name: 'Workspace folders and tabs', exact: true });
  const row = (id, scope = main) => scope.locator(`[data-node-id="${id}"]`);
  await row(folder.id)
    .getByRole('button', { name: 'Completed client', exact: true })
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Archive folder', exact: true }).click();
  const global = page.getByRole('region', { name: 'Folder archive', exact: true }),
    toggle = page.getByRole('button', { name: 'Toggle folder archive', exact: true }),
    localToggle = page.getByRole('button', { name: 'Toggle archive in Client Leads', exact: true });
  await global.waitFor();
  await localToggle.waitFor();
  // Archived rows and tiles animate out before they leave the DOM.
  await row(folder.id).waitFor({ state: 'detached' });
  await page.locator(`[data-pinned-node-id="${pin}"]`).waitFor({ state: 'detached' });
  assert.equal((await worker.evaluate((id) => chrome.tabs.get(id), native.id)).pinned, true);
  await localToggle.click();
  await row(link.id).waitFor();
  await row(pin).waitFor();
  assert.equal(await global.locator(`[data-node-id="${folder.id}"]`).count(), 0);
  await toggle.click();
  await global.locator(`[data-archive-context-id="${parent.id}"]`).waitFor();
  await row(link.id, global).waitFor();
  assert.equal(await row(active.id, global).count(), 0, 'Global archive must omit active siblings');
  assert.equal(await row(folder.id, global).getAttribute('aria-level'), '2');
  assert.equal(await row(nested.id, global).getAttribute('aria-level'), '3');
  const breadcrumb = global.locator(`[data-archive-context-id="${parent.id}"]`).getByRole('button');
  await breadcrumb.click();
  await row(folder.id, global).waitFor({ state: 'detached' });
  assert.equal(
    await row(folder.id).count(),
    1,
    'Global breadcrumb collapse must leave local archive open',
  );
  await breadcrumb.click();
  await row(folder.id, global).waitFor();
  // Two views of the same archived folder must not open duplicate menus.
  await row(folder.id, global)
    .getByRole('button', { name: 'Completed client', exact: true })
    .click({ button: 'right' });
  assert.equal(await page.getByRole('button', { name: 'Restore folder', exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  await row(folder.id)
    .getByRole('button', { name: 'Completed client', exact: true })
    .click({ button: 'right' });
  assert.equal(await page.getByRole('button', { name: 'Restore folder', exact: true }).count(), 1);
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  await localToggle.click();
  await toggle.click();
  await page.reload();
  await localToggle.waitFor();
  assert.equal(await localToggle.getAttribute('aria-expanded'), 'false');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  // Search opens the correct local archive as well as the global archive, preserving archive state.
  await page.getByRole('button', { name: 'Search everything · Alt+Shift+K', exact: true }).click();
  const search = page.getByRole('dialog');
  await search.getByLabel('Find a workspace, folder or tab').fill('Completed client');
  const hit = search.getByRole('option').filter({ hasText: 'Completed client' }).first();
  assert.match(await hit.innerText(), /Archived/);
  await hit.click();
  await row(folder.id).waitFor();
  await row(folder.id, global).waitFor();
  assert.equal(await localToggle.getAttribute('aria-expanded'), 'true');
  assert.equal((await cmd({ type: 'read' })).nodes.find((n) => n.id === folder.id).archived, true);
  await page.getByRole('button', { name: 'Search everything · Alt+Shift+K', exact: true }).click();
  await search.getByLabel('Find a workspace, folder or tab').fill('Archived project brief');
  await search.getByRole('option').filter({ hasText: 'Archived project brief' }).click();
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.bindings.some((b) => b.nodeId === id);
  }, link.id);
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.setViewportSize({ width: 320, height: 950 });
  await page.mouse.move(310, 900);
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, 'screenshots/folder-tree-lines.png'),
    animations: 'disabled',
  });
  const savedRow = row(link.id);
  // On its saved address the row has no house button; opening it takes a click on the title.
  assert.equal(await savedRow.getByRole('button', { name: /^Return to saved address/ }).count(), 0);
  const menu = savedRow.getByRole('button', {
    name: 'Menu for Archived project brief',
    exact: true,
  });
  // Row actions are always visible and brighten on hover.
  await savedRow.hover();
  await page.waitForFunction(
    (id) =>
      getComputedStyle(document.querySelector(`[data-node-id="${id}"] [data-row-actions]`))
        .opacity === '1',
    link.id,
  );
  const mb = await menu.boundingBox(),
    title = await savedRow.locator('.row-title').boundingBox();
  assert.ok(mb.x > title.x, 'The menu button is the last control on the right');
  await menu.click();
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  assert.equal(await row(folder.id).locator('[data-guide-elbow]').count(), 1);
  assert.equal(await row(nested.id, global).locator('[data-guide-elbow]').count(), 1);
  assert.ok((await page.locator('[data-local-archive] [data-tree-guides]').count()) > 0);
  await savedRow.getByRole('button', { name: 'Archived project brief', exact: true }).click();
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.nodes.find((n) => n.id === id)?.url === 'https://archive.test/brief';
  }, link.id);
  await row(folder.id).locator('.row-title').focus();
  await page.keyboard.press('Shift+F10');
  await page.getByRole('button', { name: 'Restore folder', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  const backup = JSON.parse(await cmd({ type: 'export' }));
  assert.equal(backup.nodes.find((n) => n.id === folder.id).parentId, parent.id);
  await row(folder.id, global)
    .getByRole('button', { name: 'Completed client', exact: true })
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Restore folder', exact: true }).click();
  await global.waitFor({ state: 'hidden' });
  await localToggle.waitFor({ state: 'hidden' });
  await row(folder.id).waitFor();
  await page.locator(`[data-pinned-node-id="${pin}"]`).waitFor();
  s = await cmd({ type: 'read' });
  assert.equal(s.nodes.find((n) => n.id === folder.id).parentId, parent.id);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: per-folder local archive, matching hierarchy in global archive, active siblings excluded, duplicate-view menus isolated, search reveals both views, collapse persistence, restore to original parent, pinned/live tabs and narrow layouts.',
  );
} finally {
  await context.close();
}
