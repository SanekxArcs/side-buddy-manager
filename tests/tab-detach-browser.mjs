// Real MV3 APIs plus native in-panel mouse dragging. Outside release/cross-panel
// events are injected: OS drag delivery is a separate manual verification boundary.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const extension = path.resolve(import.meta.dirname, '../.output/chrome-mv3');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-detach-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: !process.env.HEADED,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 380, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://detach.test/**', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<title>Stateful tab</title><input id="draft"><script>window.liveState={count:42}</script>',
    }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const extensionId = new URL(worker.url()).host;
  const panelUrl = `chrome-extension://${extensionId}/sidepanel.html`;
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(panelUrl);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const command = async (command) => {
    const result = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(result.ok, true, result.error);
    return result.value;
  };
  const live = await context.newPage();
  await live.goto('https://detach.test/form');
  await live.locator('#draft').fill('unsaved work');
  let state = await command({ type: 'reconcile' });
  const node = state.nodes.find((n) => n.url === 'https://detach.test/form');
  const binding = state.bindings.find((b) => b.nodeId === node.id);
  state = await command({ type: 'create', kind: 'folder', title: 'Detach project' });
  const folder = state.nodes.find((n) => n.title === 'Detach project');
  await command({ type: 'savePlace', id: node.id });
  await command({ type: 'edit', id: node.id, notes: 'Preserve me' });
  const row = page.locator(`[data-node-id="${node.id}"] .tree-row`);
  await row.waitFor();
  await page.bringToFront();
  // Exercise actual native mouse drag, including folder target semantics.
  await row.dragTo(page.locator(`[data-node-id="${folder.id}"] .tree-row`));
  await page.waitForFunction(
    async ({ id, parentId }) => {
      const r = await chrome.runtime.sendMessage({
        channel: 'nested-tabs',
        command: { type: 'read' },
      });
      return r.value.nodes.find((n) => n.id === id)?.parentId === parentId;
    },
    { id: node.id, parentId: folder.id },
  );
  console.log('PASS: real native mouse drag preserves in-panel tree moves');

  state = await command({
    type: 'create',
    kind: 'tab',
    title: 'Order neighbor',
    url: 'https://detach.test/saved',
    parentId: folder.id,
  });
  const neighbor = state.nodes.find((n) => n.title === 'Order neighbor');
  const neighborRow = page.locator(`[data-node-id="${neighbor.id}"] .tree-row`);
  for (const placement of ['after', 'before']) {
    const rect = await neighborRow.boundingBox();
    await row.dragTo(neighborRow, {
      targetPosition: { x: rect.width / 2, y: placement === 'before' ? 2 : rect.height - 2 },
    });
    await page.waitForFunction(
      async ({ id, neighborId, placement }) => {
        const r = await chrome.runtime.sendMessage({
          channel: 'nested-tabs',
          command: { type: 'read' },
        });
        const tab = r.value.nodes.find((n) => n.id === id);
        const neighbor = r.value.nodes.find((n) => n.id === neighborId);
        return placement === 'before'
          ? tab.position < neighbor.position
          : tab.position > neighbor.position;
      },
      { id: node.id, neighborId: neighbor.id, placement },
    );
  }
  console.log('PASS: real native mouse reordering before and after sibling rows');

  const start = async () =>
    page.evaluate((id) => {
      const element = document.querySelector(`[data-native-tab="${id}"]`);
      window.testTransfer = new DataTransfer();
      element.dispatchEvent(
        new DragEvent('dragstart', {
          bubbles: true,
          cancelable: true,
          dataTransfer: window.testTransfer,
        }),
      );
      return window.testTransfer.getData('application/x-nested-tabs-tab');
    }, node.id);
  const end = async (options = {}) =>
    page.evaluate(
      async ({ id, options }) => {
        const windowBounds = await chrome.windows.getCurrent();
        window.testTransfer.dropEffect = options.accepted ? 'move' : 'none';
        const screenX = options.inside ? windowBounds.left + 50 : windowBounds.left - 100;
        const screenY = windowBounds.top + 120;
        document.querySelector(`[data-native-tab="${id}"]`).dispatchEvent(
          new DragEvent('dragend', {
            bubbles: true,
            dataTransfer: window.testTransfer,
            screenX,
            screenY,
          }),
        );
      },
      { id: node.id, options },
    );
  const windowCount = () =>
    page.evaluate(async () => (await chrome.windows.getAll({ windowTypes: ['normal'] })).length);
  await page.evaluate(async () => {
    const w = await chrome.windows.getCurrent();
    await chrome.windows.update(w.id, { left: 200, top: 20, width: 516, height: 700 });
  });
  const beforeWindows = await windowCount();
  await start();
  assert.equal(await windowCount(), beforeWindows, 'No window before release');
  await end({ inside: true });
  await page.waitForTimeout(200);
  assert.equal(await windowCount(), beforeWindows, 'No detach inside source Chrome window');
  await start();
  await page.evaluate(() =>
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
  );
  await end();
  await page.waitForTimeout(200);
  assert.equal(await windowCount(), beforeWindows, 'Escape cancels');

  await worker.evaluate(() => {
    globalThis.originalWindowCreate = chrome.windows.create;
    chrome.windows.create = async () => {
      throw Error('Injected creation failure');
    };
  });
  await start();
  await end();
  await page.getByRole('alert').filter({ hasText: 'Injected creation failure' }).waitFor();
  state = await command({ type: 'read' });
  assert.equal(state.bindings.find((b) => b.nodeId === node.id).windowId, binding.windowId);
  assert.equal(await windowCount(), beforeWindows);
  await worker.evaluate(() => {
    chrome.windows.create = globalThis.originalWindowCreate;
  });
  console.log('PASS: no early detach, inside-window release, Escape, and creation failure');

  await start();
  await end();
  // Wait using authoritative Chrome state rather than just rendered rows.
  await page.waitForFunction(
    async ({ id, source }) => {
      const tab = await chrome.tabs.get(id);
      return tab.windowId >= 0 && tab.windowId !== source && tab.active;
    },
    { id: binding.tabId, source: binding.windowId },
  );
  state = await command({ type: 'reconcile' });
  const detached = state.bindings.find((b) => b.nodeId === node.id);
  assert.equal(
    await page.evaluate((id) => chrome.windows.get(id).then((w) => w.focused), detached.windowId),
    true,
  );
  assert.equal(await windowCount(), beforeWindows + 1);
  assert.equal(state.bindings.filter((b) => b.tabId === binding.tabId).length, 1);
  assert.equal(state.nodes.find((n) => n.id === node.id).parentId, folder.id);
  assert.equal(state.nodes.find((n) => n.id === node.id).notes, 'Preserve me');
  assert.equal(await live.locator('#draft').inputValue(), 'unsaved work');
  assert.equal(await live.evaluate(() => window.liveState.count), 42);
  console.log('PASS: outside release moves the same tab, preserving form and JS state');

  // Source document remains open; drop onto a second panel in an existing window.
  const newPanel = context.waitForEvent('page');
  const targetWindow = await page.evaluate(
    async (url) => chrome.windows.create({ url, focused: true }),
    panelUrl,
  );
  const destinationPage = await newPanel;
  await destinationPage.waitForLoadState();
  await destinationPage.getByLabel('Workspace folders and tabs').waitFor();
  const payload = await start();
  await destinationPage.evaluate(
    ({ payload }) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.setData('application/x-nested-tabs-tab', payload);
      document
        .querySelector('main')
        .dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
    },
    { payload },
  );
  await end({ accepted: true });
  await page.waitForFunction(
    async ({ id, windowId }) => (await chrome.tabs.get(id)).windowId === windowId,
    { id: binding.tabId, windowId: targetWindow.id },
  );
  assert.equal(await live.locator('#draft').inputValue(), 'unsaved work');
  assert.equal(await live.evaluate(() => window.liveState.count), 42);
  const windows = await page.evaluate(() => chrome.windows.getAll());
  assert.equal(
    windows.some((w) => w.id === detached.windowId),
    false,
    'Chrome closes the source of its last tab',
  );
  state = await command({ type: 'reconcile' });
  assert.equal(state.bindings.filter((b) => b.tabId === binding.tabId).length, 1);
  assert.equal(state.bindings.find((b) => b.nodeId === node.id).active, true);
  assert.equal(
    await page.evaluate((id) => chrome.windows.get(id).then((w) => w.focused), targetWindow.id),
    true,
  );
  assert.equal(errors.length, 0, errors.join('\n'));
  console.log('PASS: cross-panel transfer, last-tab empty-window behavior, no duplication');
} finally {
  await context.close();
}
