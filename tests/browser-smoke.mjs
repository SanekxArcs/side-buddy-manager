// Run after npm run build. This uses an isolated Chromium profile, never your tabs.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeTempDir } from './temp-dir.mjs';
// Item-menu sections stay as the viewer left them, so open one only when it is closed.
const expandSection = async (page, name) => {
  const button = page
    .getByRole('region', { name: 'Selected item', exact: true })
    .getByRole('button', { name, exact: true });
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
};

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const extension = path.join(root, '.output/chrome-mv3');
const profile = await makeTempDir('nested-tabs-smoke-');
console.log('Launching isolated Chromium…');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  timeout: 30000,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 380, height: 850 },
});
let page;
try {
  context.setDefaultTimeout(15000);
  console.log('Waiting for MV3 worker…');
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  console.log('Side panel loaded; testing UI…');
  // The loading screen can be gone before the first check, so wait for the tree itself.
  await page.getByLabel('Workspace folders and tabs').waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.classList.contains('dark')),
    true,
    'Dark theme should be the default',
  );
  await page.getByRole('button', { name: 'Switch to light theme', exact: true }).click();
  await page.reload();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.classList.contains('dark')),
    false,
    'Light preference should survive reload',
  );
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click();
  await page.reload();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.classList.contains('dark')),
    true,
    'Dark preference should survive reload',
  );
  // Row actions take no width until their row is hovered, so point at the row first, as a mouse does.
  const rowAction = async (button) => {
    await button
      .locator('xpath=ancestor::*[contains(concat(" ", @class, " "), " tree-row ")][1]')
      .hover();
    await button.click();
  };
  const command = async (command) => {
    const result = await page.evaluate(
      async (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(result.ok, true, result.error);
    return result.value;
  };
  const read = () => command({ type: 'read' });
  await page.getByRole('button', { name: 'New workspace', exact: true }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Smoke workspace');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  let state = await read();
  const ws = state.nodes.find((n) => n.title === 'Smoke workspace');
  assert.ok(ws);
  // New workspaces save on close; this flow checks the opt-in "ask" policy.
  assert.equal(ws.closePolicy, 'save');
  await command({ type: 'edit', id: ws.id, closePolicy: 'ask' });
  await page.getByRole('combobox', { name: 'Workspace', exact: true }).click();
  await page.getByRole('option', { name: 'Smoke workspace', exact: true }).click();
  await page.getByRole('button', { name: 'New folder', exact: true }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Project');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  state = await read();
  const folder = state.nodes.find((n) => n.title === 'Project');
  assert.ok(folder);
  await page.getByRole('button', { name: 'Project', exact: true }).click();
  await page.waitForFunction(
    (id) =>
      document.querySelector(`[data-node-id="${id}"]`)?.getAttribute('aria-expanded') === 'false',
    folder.id,
  );
  assert.equal(
    await page.getByRole('dialog').count(),
    0,
    'Folder click must toggle, not open settings',
  );
  await page.getByRole('button', { name: 'Project', exact: true }).click();
  await page.waitForFunction(
    (id) =>
      document.querySelector(`[data-node-id="${id}"]`)?.getAttribute('aria-expanded') === 'true',
    folder.id,
  );
  const emptyTree = page.getByTestId('tab-list-scroll');
  const emptyBounds = await emptyTree.boundingBox();
  await emptyTree.click({
    button: 'right',
    position: { x: emptyBounds.width / 2, y: emptyBounds.height - 15 },
  });
  await page.getByRole('button', { name: 'New saved link', exact: true }).click();
  await page.getByRole('combobox', { name: 'Create in', exact: true }).click();
  await page.getByRole('option', { name: 'Smoke workspace / Project', exact: true }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Browser test link');
  await page.getByRole('textbox', { name: 'URL', exact: true }).fill('about:blank');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  state = await read();
  const saved = state.nodes.find((n) => n.title === 'Browser test link');
  assert.equal(saved.parentId, folder.id);
  await page.getByRole('button', { name: 'Browser test link', exact: true }).click();
  await page.waitForFunction(async (id) => {
    const response = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return response.value.bindings.some((b) => b.nodeId === id);
  }, saved.id);
  assert.equal(await page.getByRole('dialog').count(), 0, 'Clicking a tab must not open settings');
  state = await read();
  const opened = state.bindings.find((b) => b.nodeId === saved.id);
  assert.equal(
    await worker.evaluate(async (id) => (await chrome.tabs.get(id)).active, opened.tabId),
    true,
    'Single click activates the tab',
  );
  await page.bringToFront();
  const savedRow = page.locator(`[data-node-id="${saved.id}"]`);
  assert.ok((await savedRow.locator('img').getAttribute('src')).includes('/_favicon/'));
  await savedRow.locator('.row-title').click({ button: 'right' });
  await page.getByRole('button', { name: 'Save & close', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  await savedRow.locator('button.row-title').click({ button: 'right' });
  await page.getByRole('button', { name: 'Save & close', exact: true }).waitFor();
  state = await read();
  assert.ok(state.bindings.some((b) => b.nodeId === saved.id));
  await page.getByRole('button', { name: 'Save & close', exact: true }).click();
  // The menu closes with the tab.
  await page
    .getByRole('button', { name: 'Close item details', exact: true })
    .waitFor({ state: 'hidden' });
  state = await read();
  assert.ok(!state.bindings.some((b) => b.nodeId === saved.id));
  assert.equal(state.nodes.find((n) => n.id === saved.id).pending, false);

  // Exercise actual Chrome APIs across two normal windows.
  const live = await worker.evaluate(async () => {
    const first = await chrome.tabs.create({
      url: 'https://example.com/?nested-smoke=1',
      active: false,
    });
    const second = await chrome.windows.create({
      url: 'https://example.com/?nested-smoke=2',
      focused: false,
    });
    return { a: first.id, b: second.tabs[0].id };
  });
  state = await command({ type: 'reconcile' });
  for (const tabId of [live.a, live.b]) {
    const binding = state.bindings.find((b) => b.tabId === tabId);
    assert.ok(binding);
    state = await command({ type: 'move', id: binding.nodeId, parentId: folder.id });
  }
  state = await command({ type: 'native', id: folder.id, enabled: true });
  assert.equal(state.mappings.filter((m) => m.folderId === folder.id).length, 2);
  let mapping = state.mappings.find((m) => m.folderId === folder.id);
  await worker.evaluate(
    async (groupId) =>
      chrome.tabGroups.update(groupId, { title: 'Renamed in Chrome', color: 'purple' }),
    mapping.groupId,
  );
  state = await command({ type: 'reconcile' });
  assert.equal(state.nodes.find((n) => n.id === folder.id).title, 'Renamed in Chrome');
  assert.ok(
    state.mappings
      .filter((m) => m.folderId === folder.id)
      .every((m) => m.title === 'Renamed in Chrome'),
  );
  await worker.evaluate(async (tabId) => chrome.tabs.remove(tabId), live.b);
  state = await command({ type: 'reconcile' });
  const pending = state.nodes.find((n) => n.pending && n.parentId === folder.id);
  assert.ok(pending);
  await page.getByRole('button', { name: /Closed tabs to review/ }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  state = await read();
  assert.equal(state.nodes.find((n) => n.id === pending.id).pending, false);
  const backup = await command({ type: 'export' });
  assert.equal(JSON.parse(backup).version, 1);
  const beforeImport = state.nodes.length;
  state = await command({ type: 'import', text: backup });
  assert.equal(state.nodes.length, beforeImport * 2);
  await command({
    type: 'create',
    kind: 'tab',
    title: 'Browser notes',
    url: 'https://example.com/notes',
    parentId: folder.id,
  });
  await page.getByRole('button', { name: 'Search everything · Alt+Shift+K', exact: true }).click();
  await page.getByLabel('Find a workspace, folder or tab').fill('Browser');
  await page.getByRole('option').filter({ hasText: 'Browser notes' }).waitFor();
  await page.bringToFront();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  // A folder-name click hides and restores its descendants.
  await page.locator(`[data-node-id="${folder.id}"] .row-title`).click();
  await page
    .getByRole('button', { name: 'Browser notes', exact: true })
    .waitFor({ state: 'hidden' });
  await page.locator(`[data-node-id="${folder.id}"] .row-title`).click();
  await page.getByRole('button', { name: 'Browser notes', exact: true }).waitFor();
  state = await command({
    type: 'create',
    kind: 'folder',
    title: 'Reference',
    parentId: folder.id,
  });
  const nested = state.nodes.find((n) => n.title === 'Reference');
  state = await command({ type: 'create', kind: 'folder', title: 'Research', parentId: nested.id });
  const deepest = state.nodes.find((n) => n.title === 'Research');
  const note = state.nodes.find((n) => n.title === 'Browser notes');
  const handle = page.locator('.row-title').filter({ hasText: 'Browser notes' });
  const target = page.locator('.row-title').filter({ hasText: 'Research' });
  await handle.waitFor();
  await target.waitFor();
  const from = await handle.boundingBox();
  const to = await target.boundingBox();
  assert.ok(from && to);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2, { steps: 3 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 15 });
  await page.mouse.up();
  await page.waitForFunction(
    async ({ id, parentId }) => {
      const result = await chrome.runtime.sendMessage({
        channel: 'nested-tabs',
        command: { type: 'read' },
      });
      return result.value.nodes.find((n) => n.id === id)?.parentId === parentId;
    },
    { id: note.id, parentId: deepest.id },
  );
  const pins = await worker.evaluate(async () => {
    const a = await chrome.tabs.create({
      url: 'https://example.com/?pinned=one',
      pinned: true,
      active: false,
    });
    const win = await chrome.windows.create({
      url: 'https://example.com/?pinned=two',
      focused: false,
    });
    const b = await chrome.tabs.update(win.tabs[0].id, { pinned: true });
    return [a.id, b.id];
  });
  state = await command({ type: 'reconcile' });
  const pinNodes = pins.map((tabId) => state.bindings.find((b) => b.tabId === tabId).nodeId);
  for (const nodeId of pinNodes) await command({ type: 'move', id: nodeId, parentId: ws.id });
  const pinnedSection = page.getByRole('region', { name: 'Pinned tabs', exact: true });
  await pinnedSection.waitFor();
  await page.waitForFunction(
    () => document.querySelectorAll('[aria-label^="Switch to pinned "]').length === 2,
  );
  // Pinned entries must appear once, outside the ordinary tree, with cached local icons.
  for (const nodeId of pinNodes) {
    assert.equal(await page.locator(`.tree [data-node-id="${nodeId}"]`).count(), 0);
    assert.equal(await page.locator(`[data-pinned-node-id="${nodeId}"]`).count(), 1);
  }
  const firstPin = page
    .locator(`[data-pinned-node-id="${pinNodes[0]}"]`)
    .getByRole('button', { name: /^Switch to pinned / });
  await firstPin.click();
  await page.waitForFunction(async (id) => (await chrome.tabs.get(id)).active, pins[0]);
  assert.equal(
    await worker.evaluate(async (id) => (await chrome.tabs.get(id)).active, pins[0]),
    true,
  );
  await worker.evaluate(async (id) => chrome.tabs.update(id, { pinned: false }), pins[0]);
  await command({ type: 'reconcile' });
  await page.waitForFunction(
    () => document.querySelectorAll('[aria-label^="Switch to pinned "]').length === 1,
  );
  state = await command({ type: 'pin', id: pinNodes[0], pinned: true });
  await page.waitForFunction(
    () => document.querySelectorAll('[aria-label^="Switch to pinned "]').length === 2,
  );
  assert.ok(state.bindings.find((b) => b.nodeId === pinNodes[0]).pinned);
  // Compact global search includes pinned entries without filtering the pinned strip.
  await page.getByRole('button', { name: 'Search everything · Alt+Shift+K', exact: true }).click();
  await page.getByLabel('Find a workspace, folder or tab').fill('pinned=one');
  await page.getByRole('option').first().waitFor();
  await page.bringToFront();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.ok(
    (await pinnedSection.locator('img').first().getAttribute('src')).includes('/_favicon/'),
  );
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, 'screenshots/sidepanel-380.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 300, height: 800 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
    false,
    'Panel overflows narrow viewport',
  );
  await page.screenshot({
    path: path.join(root, 'screenshots/sidepanel-300.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 260, height: 800 });
  await page.getByRole('button', { name: 'Workspace settings', exact: true }).click();
  const settings = page.getByRole('dialog');
  await settings.waitFor();
  const settingsBox = await settings.boundingBox();
  assert.ok(
    settingsBox.x >= 0 && settingsBox.x + settingsBox.width <= 260,
    'Settings popover overflows',
  );
  await page.getByRole('combobox', { name: 'When a tab closes' }).click();
  const menu = page.getByRole('listbox');
  const menuBox = await menu.boundingBox();
  assert.ok(menuBox.x >= 0 && menuBox.x + menuBox.width <= 260, 'Select menu overflows');
  await page.screenshot({
    path: path.join(root, 'screenshots/workspace-menu-260.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('option', { name: 'Save link', exact: true }).click();
  await page.waitForFunction(async (id) => {
    const result = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return result.value.nodes.find((n) => n.id === id)?.closePolicy === 'save';
  }, ws.id);
  await page.getByRole('combobox', { name: 'When a tab closes' }).click();
  await page.getByRole('option', { name: 'Ask every time', exact: true }).click();
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  await page
    .getByRole('button', { name: 'Renamed in Chrome', exact: true })
    .click({ button: 'right' });
  await expandSection(page, 'Appearance');
  await page.getByRole('switch', { name: 'Chrome groups' }).waitFor();
  assert.equal(await page.getByRole('switch', { name: 'Chrome groups' }).isChecked(), true);
  await page.screenshot({
    path: path.join(root, 'screenshots/folder-actions-260.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  await page.setViewportSize({ width: 240, height: 800 });
  await page.getByRole('button', { name: 'New workspace', exact: true }).click();
  const dialogBox = await page.getByRole('dialog').boundingBox();
  assert.ok(dialogBox.x >= 0 && dialogBox.x + dialogBox.width <= 240, 'Compact dialog overflows');
  await page.bringToFront();
  for (let i = 0; i < 7; i++) await page.keyboard.press('Tab');
  assert.equal(
    await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]')),
    true,
    'Dialog should trap keyboard focus',
  );
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 300, height: 800 });
  await page
    .getByRole('region', { name: 'Pinned tabs', exact: true })
    .locator('button[data-drag-surface]')
    .first()
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Unpin', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('[data-pinned-node-id]').length === 1);
  await page.getByRole('button', { name: 'Pin', exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('[data-pinned-node-id]').length === 2);
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  // Pinned presentation must stay scoped to the active workspace.
  await page.getByRole('combobox', { name: 'Workspace', exact: true }).click();
  await page.locator('[role="option"][data-value="inbox"]').click();
  assert.equal(await page.getByRole('region', { name: 'Pinned tabs', exact: true }).count(), 0);
  await page.getByRole('combobox', { name: 'Workspace', exact: true }).click();
  await page.locator(`[role="option"][data-value="${ws.id}"]`).click();
  await page.getByRole('region', { name: 'Pinned tabs', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Switch to light theme', exact: true }).click();
  await page.screenshot({
    path: path.join(root, 'screenshots/sidepanel-light-300.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click();
  await page.screenshot({
    path: path.join(root, 'screenshots/sidepanel-dark-300.png'),
    fullPage: true,
    animations: 'disabled',
  });
  const quickCloseId = (await read()).bindings.find((b) => b.tabId === live.a).nodeId;
  // Pin a regular tab that currently belongs to a native Chrome group.
  await page
    .locator(`[data-node-id="${quickCloseId}"]`)
    .locator('button.row-title')
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Pin', exact: true }).click();
  await page.locator(`[data-pinned-node-id="${quickCloseId}"]`).waitFor();
  assert.equal(
    await worker.evaluate(async (id) => (await chrome.tabs.get(id)).pinned, live.a),
    true,
    'Pin must update actual Chrome state for grouped tabs',
  );
  assert.equal(
    (await read()).nodes.find((n) => n.id === quickCloseId).parentId,
    folder.id,
    'Pin must preserve folder ownership',
  );
  await page.getByRole('button', { name: 'Unpin', exact: true }).click();
  await page.locator(`[data-node-id="${quickCloseId}"]`).waitFor();
  assert.equal(
    await worker.evaluate(async (id) => (await chrome.tabs.get(id)).pinned, live.a),
    false,
    'Unpin must update actual Chrome state',
  );
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  await rowAction(
    page
      .locator(`[data-node-id="${quickCloseId}"]`)
      .getByRole('button', { name: /^Save and close / }),
  );
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return (
      !!r.value.nodes.find((n) => n.id === id)?.home &&
      !r.value.bindings.some((b) => b.nodeId === id)
    );
  }, quickCloseId);
  await rowAction(
    page
      .locator(`[data-node-id="${quickCloseId}"]`)
      .getByRole('button', { name: /^Remove saved address / }),
  );
  assert.equal(
    await worker.evaluate(async (id) => {
      try {
        await chrome.tabs.get(id);
        return true;
      } catch {
        return false;
      }
    }, live.a),
    false,
    'X must close the Chrome tab',
  );
  await page
    .locator(`[data-pinned-node-id="${pinNodes[0]}"] button[data-drag-surface]`)
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Save & close', exact: true }).click();
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return (
      !!r.value.nodes.find((n) => n.id === id)?.home?.pinned &&
      !r.value.bindings.some((b) => b.nodeId === id)
    );
  }, pinNodes[0]);
  await page
    .getByRole('button', { name: 'Close item details', exact: true })
    .waitFor({ state: 'hidden' });
  await page
    .locator(`[data-pinned-node-id="${pinNodes[0]}"] button[data-drag-surface]`)
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  assert.equal(
    await worker.evaluate(async (id) => {
      try {
        await chrome.tabs.get(id);
        return true;
      } catch {
        return false;
      }
    }, pins[0]),
    false,
    'Pinned menu must close the Chrome tab',
  );
  await rowAction(
    page.locator(`[data-node-id="${saved.id}"]`).getByRole('button', { name: /^Remove / }),
  );
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return !r.value.nodes.some((n) => n.id === id);
  }, saved.id);
  assert.equal(
    (await read()).nodes.some(
      (n) => n.pending && [quickCloseId, pinNodes[0], saved.id].includes(n.id),
    ),
    false,
    'X must not create pending closures',
  );
  assert.deepEqual(errors, [], 'Browser runtime errors');
  await command({
    type: 'create',
    kind: 'tab',
    title: 'Rapid remove A',
    url: 'https://example.com/rapid-a',
    parentId: ws.id,
  });
  state = await command({
    type: 'create',
    kind: 'tab',
    title: 'Rapid remove B',
    url: 'https://example.com/rapid-b',
    parentId: ws.id,
  });
  const rapidIds = state.nodes
    .filter((n) => n.title === 'Rapid remove A' || n.title === 'Rapid remove B')
    .map((n) => n.id);
  await page
    .getByRole('button', { name: 'Remove saved address Rapid remove B', exact: true })
    .waitFor();
  await page.evaluate((ids) => {
    for (const id of ids)
      document.querySelector(`[data-node-id="${id}"] button[title="Remove saved address"]`).click();
  }, rapidIds);
  await page.waitForFunction(async (ids) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return ids.every((id) => !r.value.nodes.some((n) => n.id === id));
  }, rapidIds);
  console.log(
    'PASS: MV3 worker, shadcn UI, live/saved tabs, two-window groups, external rename, pending closures, import/export, pointer drag, 240–380px layouts, compact menus, dialog focus trapping, pinned grid/actions/search/workspace scope, and persistent dark/light themes.',
  );
} finally {
  await context.close();
  // Leave the disposable profile for diagnostics. It contains test pages only.
  console.log(`Isolated test profile: ${profile}`);
}
