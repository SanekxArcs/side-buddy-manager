import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-tab-locks-'));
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

  // A folder whose tabs are the only ones in their window.
  let s = await cmd({ type: 'create', kind: 'folder', title: 'Away', parentId: 'inbox' });
  const folder = s.nodes.find((n) => n.title === 'Away').id;
  const win = await worker.evaluate(async () => {
    const w = await chrome.windows.create({ url: 'https://away.test/', focused: false });
    await chrome.tabs.create({ windowId: w.id, url: 'https://away2.test/', active: false });
    return w.id;
  });
  let ids = [];
  for (;;) {
    s = await cmd({ type: 'reconcile' });
    ids = s.bindings.filter((b) => b.windowId === win).map((b) => b.nodeId);
    if (ids.length === 2) break;
    await page.waitForTimeout(100);
  }
  for (const nodeId of ids) await cmd({ type: 'move', id: nodeId, parentId: folder });
  await cmd({ type: 'saveCloseTree', id: folder });
  const left = await worker.evaluate(
    (windowId) => chrome.tabs.query({ windowId }).then((t) => t.map((x) => x.pendingUrl || x.url)),
    win,
  );
  assert.deepEqual(left, ['chrome://newtab/'], 'The emptied window stays open with a new tab');

  // Keep open and Never sleep from the item menu.
  await worker.evaluate(() => chrome.tabs.create({ url: 'https://keep.test/', active: false }));
  let keep;
  for (;;) {
    s = await cmd({ type: 'reconcile' });
    keep = s.nodes.find(
      (n) => n.url === 'https://keep.test/' && s.bindings.some((b) => b.nodeId === n.id),
    );
    if (keep) break;
    await page.waitForTimeout(100);
  }
  await cmd({ type: 'move', id: keep.id, parentId: folder });
  const row = page.locator(`[data-node-id="${keep.id}"]`);
  await row
    .getByRole('button', { name: /^(https:\/\/keep\.test\/|Fixture)$/ })
    .click({ button: 'right' });
  const menu = page.getByRole('region', { name: 'Selected item', exact: true });
  await menu.getByRole('switch', { name: 'Keep open', exact: true }).click();
  await menu.getByRole('switch', { name: 'Never sleep', exact: true }).click();
  await menu.getByText('Kept open. Turn off Keep open to close it.').waitFor();
  for (const name of ['Close tab', 'Save & close', 'Remove'])
    assert.equal(
      await menu.getByRole('button', { name, exact: true }).isDisabled(),
      true,
      `${name} is off for a kept-open tab`,
    );
  await menu.getByRole('button', { name: 'Close item details', exact: true }).click();
  await row.getByRole('img', { name: /^Kept open / }).waitFor();
  assert.equal(await row.getByRole('button', { name: /^Close and remove / }).count(), 0);
  await page.waitForFunction(
    async (url) => (await chrome.tabs.query({ url }))[0]?.autoDiscardable === false,
    'https://keep.test/',
  );
  await cmd({ type: 'saveCloseTree', id: folder });
  assert.equal(
    await worker.evaluate(() =>
      chrome.tabs.query({ url: 'https://keep.test/' }).then((t) => t.length),
    ),
    1,
    'Save & close all leaves a kept-open tab',
  );
  assert.deepEqual(errors, []);
  console.log(
    'Tab locks: emptied window kept open, Keep open and Never sleep from the menu passed.',
  );
} finally {
  await context.close();
}
