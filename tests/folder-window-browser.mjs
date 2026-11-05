import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-folder-window-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Window page</title>' }),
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
  // Enough other tabs that the panel's window stays the main window.
  const { panelWindow, tripTabs } = await worker.evaluate(async () => {
    const [panel] = await chrome.tabs.query({ url: chrome.runtime.getURL('/sidepanel.html') });
    for (const n of [1, 2, 3, 4])
      await chrome.tabs.create({ url: `https://other.test/${n}`, active: false });
    const tripTabs = [];
    for (const n of [1, 2])
      tripTabs.push(
        (await chrome.tabs.create({ url: `https://trip.test/${n}`, active: false })).id,
      );
    return { panelWindow: panel.windowId, tripTabs };
  });
  let s = await cmd({ type: 'reconcile' });
  s = await cmd({ type: 'create', kind: 'folder', title: 'Trip', parentId: 'inbox' });
  const folder = s.nodes.find((n) => n.title === 'Trip').id;
  s = await cmd({
    type: 'create',
    kind: 'tab',
    title: 'Trip saved',
    url: 'https://trip.test/saved',
    parentId: folder,
  });
  const nodes = [
    ...tripTabs.map((tabId) => s.bindings.find((b) => b.tabId === tabId).nodeId),
    s.nodes.find((n) => n.title === 'Trip saved').id,
  ];
  for (const node of nodes.slice(0, 2)) await cmd({ type: 'move', id: node, parentId: folder });

  await page.getByRole('button', { name: 'Trip', exact: true }).click({ button: 'right' });
  await page.getByRole('button', { name: 'Open in new window (3)', exact: true }).click();
  const windowOf = (state, node) => state.bindings.find((b) => b.nodeId === node)?.windowId;
  let opened;
  for (;;) {
    s = await cmd({ type: 'read' });
    const windows = new Set(nodes.map((node) => windowOf(s, node)));
    if (windows.size === 1 && !windows.has(undefined) && !windows.has(panelWindow)) {
      opened = [...windows][0];
      break;
    }
    await page.waitForTimeout(100);
  }
  assert.equal(
    (await worker.evaluate((w) => chrome.tabs.query({ windowId: w }), opened)).length,
    3,
  );
  assert.equal(
    (await worker.evaluate((url) => chrome.tabs.query({ url }), 'https://trip.test/saved')).length,
    1,
    'the saved link opens once, in the new window',
  );

  // The bring-back action lives in the Windows overview since 0.8.29.
  await page.getByRole('button', { name: 'Windows', exact: true }).click();
  await page
    .getByRole('button', { name: 'Bring back 3 tabs from other windows', exact: true })
    .click();
  for (;;) {
    s = await cmd({ type: 'read' });
    if (nodes.every((node) => windowOf(s, node) === panelWindow)) break;
    await page.waitForTimeout(100);
  }
  // The bring-back action lives in the Windows overview since 0.8.29.
  await page.getByRole('button', { name: 'Windows', exact: true }).click();
  await page
    .getByRole('button', { name: 'Bring back 3 tabs from other windows', exact: true })
    .waitFor({ state: 'detached' });
  await page.keyboard.press('Escape');
  const windows = await worker.evaluate(() => chrome.windows.getAll({ windowTypes: ['normal'] }));
  assert.deepEqual(
    windows.map((w) => w.id),
    [panelWindow],
    'the emptied window closes',
  );
  for (const pinned of [false, true]) {
    const node = nodes[0];
    const tabId = tripTabs[0];
    await cmd({ type: 'pin', id: node, pinned });
    const surface = page.locator(
      pinned
        ? `[data-pinned-node-id="${node}"] [data-drag-surface]`
        : `[data-node-id="${node}"] .row-title`,
    );
    await surface.click({ button: 'right' });
    await page.getByRole('button', { name: 'Move to new window', exact: true }).click();
    await page
      .getByRole('button', { name: 'Close item details', exact: true })
      .waitFor({ state: 'detached' });
    s = await cmd({ type: 'read' });
    const moved = s.bindings.find((binding) => binding.nodeId === node);
    assert.equal(moved.tabId, tabId, 'the menu moves the original tab');
    assert.notEqual(moved.windowId, panelWindow);
    assert.equal(moved.pinned, pinned);
    assert.equal(s.nodes.find((item) => item.id === node).parentId, folder);
    assert.equal(
      (await worker.evaluate(() => chrome.tabs.query({ url: 'https://trip.test/1' }))).length,
      1,
    );
    await cmd({
      type: 'transferTab',
      id: node,
      expectedWindowId: moved.windowId,
      windowId: panelWindow,
    });
  }
  assert.deepEqual(errors, []);
  console.log('Folder window: open folder in a new window and bring separated tabs back passed.');
} finally {
  await context.close();
}
