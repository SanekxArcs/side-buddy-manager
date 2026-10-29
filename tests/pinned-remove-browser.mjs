import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-pinned-remove-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://*.test/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Fixture</title>' }),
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
  // Three pinned tiles: two open in Chrome, one saved.
  const tabIds = await worker.evaluate(() =>
    Promise.all(
      ['https://one.test/', 'https://two.test/', 'https://three.test/'].map((url) =>
        chrome.tabs.create({ url, pinned: true, active: false }).then((t) => t.id),
      ),
    ),
  );
  let s;
  for (;;) {
    s = await cmd({ type: 'reconcile' });
    if (tabIds.every((tabId) => s.bindings.some((b) => b.tabId === tabId))) break;
    await page.waitForTimeout(100);
  }
  const nodes = tabIds.map((tabId) => s.bindings.find((b) => b.tabId === tabId).nodeId);
  await cmd({ type: 'saveClose', id: nodes[2] });
  const tile = (nodeId) =>
    page.locator(`[data-pinned-node-id="${nodeId}"] button[data-drag-surface]`);
  for (const nodeId of nodes) await tile(nodeId).waitFor();

  // Select several in the item menu starts selecting; Ctrl+click adds tiles without opening them.
  await tile(nodes[0]).click({ button: 'right' });
  await page.getByRole('button', { name: 'Select several', exact: true }).click();
  await tile(nodes[2]).click({ modifiers: ['Control'] });
  for (const nodeId of [nodes[0], nodes[2]])
    assert.equal(
      await page.locator(`[data-pinned-node-id="${nodeId}"] input[type=checkbox]`).isChecked(),
      true,
    );
  // A folder in the same selection gets its own button and is left alone by tab removal.
  s = await cmd({ type: 'create', kind: 'folder', title: 'Stays', parentId: 'inbox' });
  const folder = s.nodes.find((n) => n.title === 'Stays').id;
  await page
    .locator(`[data-node-id="${folder}"]`)
    .getByRole('button', { name: 'Stays', exact: true })
    .click({ modifiers: ['Control'] });
  await page.getByRole('button', { name: 'Delete folders (1)', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Remove tabs (2)', exact: true }).click();
  await page.getByRole('button', { name: 'Remove 2? Click again', exact: true }).click();
  await page.locator(`[data-pinned-node-id="${nodes[0]}"]`).waitFor({ state: 'detached' });
  await page.locator(`[data-pinned-node-id="${nodes[2]}"]`).waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Delete folders (1)', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: /^Remove tabs/ }).count(), 0);
  s = await cmd({ type: 'read' });
  assert.equal(
    s.nodes.some((n) => n.id === nodes[0] || n.id === nodes[2]),
    false,
  );
  assert.ok(
    s.nodes.some((n) => n.id === nodes[1]),
    'The unselected tile stays',
  );
  const open = await worker.evaluate(() =>
    chrome.tabs.query({}).then((t) => t.map((x) => x.pendingUrl || x.url)),
  );
  assert.ok(!open.includes('https://one.test/'), 'The selected open tile closed');
  assert.ok(open.includes('https://two.test/'));
  assert.deepEqual(errors, []);
  console.log('Pinned remove: Ctrl+click selects tiles and Remove selected removes them passed.');
} finally {
  await context.close();
}
