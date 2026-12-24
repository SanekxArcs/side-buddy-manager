import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3'),
  profile = await makeTempDir('nested-statuses-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 900 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://status.test/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Client page</title>' }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')),
    id = new URL(worker.url()).host,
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
  let s = await cmd({ type: 'create', kind: 'folder', title: 'Client project' });
  const folder = s.nodes.find((n) => n.title === 'Client project');
  const tab = await worker.evaluate(() =>
    chrome.tabs.create({ url: 'https://status.test/client', active: false }),
  );
  s = await cmd({ type: 'read' });
  const node = s.bindings.find((b) => b.tabId === tab.id).nodeId;
  await cmd({ type: 'move', id: node, parentId: folder.id });
  await cmd({ type: 'native', id: folder.id, enabled: true });
  const row = page.locator(`[data-node-id="${folder.id}"]`);
  await row.getByRole('button', { name: 'Client project', exact: true }).click({ button: 'right' });
  await page.getByRole('combobox', { name: 'Folder status', exact: true }).waitFor();
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.locator('[data-slot="popover-content"]').evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.screenshot({
    path: path.join(root, 'screenshots/folder-status-picker.png'),
    animations: 'disabled',
  });

  await page.getByRole('button', { name: 'Manage statuses', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await page.getByRole('region', { name: 'Status management' }).waitFor();
  await page.getByRole('textbox', { name: 'Status name', exact: true }).fill('For review');
  await page.getByRole('button', { name: 'Status color purple', exact: true }).click();
  await page.getByRole('button', { name: 'Add status', exact: true }).click();
  await page.getByRole('button', { name: 'Edit status For review', exact: true }).waitFor();
  const originalOrder = (await cmd({ type: 'read' })).statuses.map((v) => v.name);
  await page.getByRole('button', { name: 'Move status For review up', exact: true }).click();
  await page.waitForFunction(async () => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.statuses.at(-2)?.name === 'For review';
  });
  await page.getByRole('button', { name: 'Move status For review down', exact: true }).click();
  await page.waitForFunction(async () => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.statuses.at(-1)?.name === 'For review';
  });
  assert.deepEqual(
    (await cmd({ type: 'read' })).statuses.map((v) => v.name),
    originalOrder,
  );
  await page.getByRole('button', { name: 'Move status For review up', exact: true }).click();
  await page.waitForFunction(async () => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.statuses.at(-2)?.name === 'For review';
  });
  const reordered = (await cmd({ type: 'read' })).statuses.map((v) => v.name);
  assert.equal(
    await page
      .getByRole('button', { name: `Move status ${reordered[0]} up`, exact: true })
      .isDisabled(),
    true,
  );
  assert.equal(
    await page
      .getByRole('button', { name: `Move status ${reordered.at(-1)} down`, exact: true })
      .isDisabled(),
    true,
  );
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await row.getByRole('button', { name: 'Client project', exact: true }).click({ button: 'right' });
  await page.getByRole('combobox', { name: 'Folder status', exact: true }).click();
  assert.deepEqual(
    (await page.getByRole('option').allTextContents()).map((v) => v.trim()),
    ['No status', ...reordered],
  );
  await page.getByRole('option', { name: 'For review', exact: true }).click();
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return (
      r.value.nodes.find((n) => n.id === id)?.status === 'For review' &&
      r.value.nodes.find((n) => n.id === id)?.color === 'purple'
    );
  }, folder.id);
  s = await cmd({ type: 'read' });
  assert.equal(
    (
      await worker.evaluate(
        (id) => chrome.tabGroups.get(id),
        s.mappings.find((m) => m.folderId === folder.id).groupId,
      )
    ).color,
    'purple',
  );
  assert.equal(
    await page
      .getByRole('switch', { name: 'Color follows status', exact: true })
      .getAttribute('aria-checked'),
    'true',
  );
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  await row.getByRole('button', { name: /: Change status for Client project$/ }).click();
  // The pill opens the list of statuses itself, with the current one ticked.
  await page
    .getByRole('menuitemradio', { name: 'For review', exact: true, checked: true })
    .waitFor();
  await page.getByRole('menuitem', { name: 'Manage statuses', exact: true }).click();
  await page.getByRole('button', { name: 'Edit status For review', exact: true }).click();
  await page.getByRole('textbox', { name: 'Status name', exact: true }).fill('Client feedback');
  await page.getByRole('button', { name: 'Status color orange', exact: true }).click();
  await page.getByRole('button', { name: 'Save status', exact: true }).click();
  await page.getByRole('button', { name: 'Edit status Client feedback', exact: true }).waitFor();
  s = await cmd({ type: 'read' });
  assert.equal(s.nodes.find((n) => n.id === folder.id).status, 'Client feedback');
  assert.equal(s.nodes.find((n) => n.id === folder.id).color, 'orange');
  assert.equal(
    (
      await worker.evaluate(
        (id) => chrome.tabGroups.get(id),
        s.mappings.find((m) => m.folderId === folder.id).groupId,
      )
    ).color,
    'orange',
  );
  // Duplicate names are explained locally rather than silently failing.
  await page.getByRole('textbox', { name: 'Status name', exact: true }).fill('Done');
  await page.getByRole('button', { name: 'Add status', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'already exists' }).waitFor();
  await page.getByRole('textbox', { name: 'Status name', exact: true }).fill('');
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.setViewportSize({ width: 320, height: 900 });
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, 'screenshots/status-management.png'),
    animations: 'disabled',
  });
  await page.reload();
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('button', { name: 'Statuses', exact: true })
    .click();
  await page.getByRole('button', { name: 'Edit status Client feedback', exact: true }).waitFor();
  const backup = JSON.parse(await cmd({ type: 'export' }));
  assert.equal(backup.statuses.find((v) => v.name === 'Client feedback').color, 'orange');
  assert.deepEqual(
    backup.statuses.map((v) => v.name),
    reordered.map((v) => (v === 'For review' ? 'Client feedback' : v)),
  );
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await row.getByRole('button', { name: 'Client project', exact: true }).click({ button: 'right' });
  await page.getByRole('combobox', { name: 'Folder status', exact: true }).click();
  assert.deepEqual(
    (await page.getByRole('option').allTextContents()).map((v) => v.trim()),
    ['No status', ...backup.statuses.map((v) => v.name)],
  );
  await page.getByRole('option', { name: 'No status', exact: true }).click();
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return !r.value.nodes.find((n) => n.id === id)?.status;
  }, folder.id);
  await page.getByRole('combobox', { name: 'Folder status', exact: true }).click();
  await page.getByRole('option', { name: 'Client feedback', exact: true }).click();
  await page.getByRole('button', { name: 'Manage statuses', exact: true }).click();
  await page.getByRole('button', { name: 'Delete status Client feedback', exact: true }).click();
  await page.getByRole('button', { name: 'Delete status', exact: true }).click();
  await page
    .getByRole('button', { name: 'Edit status Client feedback', exact: true })
    .waitFor({ state: 'hidden' });
  s = await cmd({ type: 'read' });
  assert.ok(s.nodes.some((n) => n.id === folder.id));
  assert.ok(s.nodes.some((n) => n.id === node));
  assert.equal(s.nodes.find((n) => n.id === folder.id).status, undefined);
  assert.ok(!s.statuses.some((v) => v.name === 'Client feedback'));
  assert.deepEqual(errors, []);
  console.log(
    'PASS: visible immediate folder status picker, management shortcut, custom create/rename/delete/colors, reorder arrows and persistent selector order, native group color sync, badge shortcut, no-status reset, duplicate feedback, persistence/backups and 240–380px UI.',
  );
} finally {
  await context.close();
}
