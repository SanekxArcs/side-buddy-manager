import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const extension = path.resolve('.output/chrome-mv3');
const out = path.resolve('.artifacts/ui/interaction-fixes');
await mkdir(out, { recursive: true });
const context = await chromium.launchPersistentContext(
  await mkdtemp(path.join(tmpdir(), 'nested-ui-fixes-')),
  {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    viewport: { width: 340, height: 760 },
  },
);
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = await context.newPage();
  const errors = [];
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
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  const nav = page.getByRole('navigation', { name: 'Settings sections' });
  await nav.hover();
  await page.mouse.wheel(0, 260);
  await page.waitForFunction(() => document.querySelector('.settings-tabs').scrollLeft > 100);
  await nav.evaluate((el) => {
    el.scrollLeft = 0;
  });
  const box = await nav.boundingBox();
  await page.mouse.move(box.x + 260, box.y + 14);
  await page.mouse.down();
  await page.mouse.move(box.x + 50, box.y + 14, { steps: 12 });
  await page.mouse.up();
  assert.ok(await nav.evaluate((el) => el.scrollLeft > 100));
  await nav.getByRole('button', { name: 'Tracker', exact: true }).click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[aria-label="Settings sections"]');
    const n = el?.querySelector('[aria-pressed="true"]')?.getBoundingClientRect();
    const r = el?.getBoundingClientRect();
    return n && r && Math.abs(n.x + n.width / 2 - r.x - r.width / 2) < 5;
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, 'settings.png') });
  await page.keyboard.press('Escape');
  const state = await cmd({ type: 'create', kind: 'folder', title: 'UI fixture' });
  const folder = state.nodes.find((n) => n.title === 'UI fixture');
  await page
    .locator(`[data-node-id="${folder.id}"]`)
    .getByRole('button', { name: 'UI fixture', exact: true })
    .click({ button: 'right' });
  for (const name of ['Appearance', 'Notes', 'More'])
    assert.equal(
      await page.getByRole('button', { name, exact: true }).getAttribute('aria-expanded'),
      'true',
    );
  const manage = await page
    .getByRole('button', { name: 'Manage statuses', exact: true })
    .boundingBox();
  const select = await page
    .getByRole('combobox', { name: 'Folder status', exact: true })
    .boundingBox();
  // The status select shares the field column; its manage button follows it on the same line.
  assert.ok(manage.x > select.x + select.width - 1 && Math.abs(manage.y - select.y) < 8);
  const input = page.getByRole('textbox', { name: 'Custom icon', exact: true });
  await input.scrollIntoViewIfNeeded();
  const ib = await input.boundingBox();
  const ub = await page.getByRole('button', { name: 'Upload icon', exact: true }).boundingBox();
  assert.ok(Math.abs(ib.y - ub.y) < 8);
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4d9eff';
    ctx.fillRect(0, 0, 32, 32);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page
    .getByLabel('Upload custom icon', { exact: true })
    .setInputFiles({ name: 'icon.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.nodes.find((n) => n.id === id).icon?.startsWith('data:');
  }, folder.id);
  assert.ok(
    (await cmd({ type: 'read' })).nodes
      .find((n) => n.id === folder.id)
      .icon?.startsWith('data:image/png'),
  );
  assert.equal(await page.getByRole('alert').count(), 0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, 'item-menu.png') });
  await page.keyboard.press('Escape');
  const tabId = await worker.evaluate(
    async () => (await chrome.tabs.create({ url: 'about:blank', pinned: true, active: false })).id,
  );
  const s = await cmd({ type: 'reconcile' });
  const pin = s.bindings.find((b) => b.tabId === tabId).nodeId;
  await cmd({ type: 'pinTile', id: pin, tile: { x: 0, y: 0, w: 2, h: 2 } });
  const tile = page.locator(`[data-pinned-node-id="${pin}"]`);
  await tile.waitFor();
  const data = await page.evaluateHandle(() => new DataTransfer());
  await tile.dispatchEvent('dragstart', { dataTransfer: data });
  await page.locator('[data-pin-cell="6:1"]').dispatchEvent('dragover', { dataTransfer: data });
  const preview = page.locator('[data-pin-preview]');
  await preview.waitFor();
  assert.deepEqual(await preview.evaluate((el) => [el.style.gridColumn, el.style.gridRow]), [
    '6 / span 2',
    '2 / span 2',
  ]);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, 'pin-preview.png') });
  await page.locator('[data-pin-cell="6:1"]').dispatchEvent('drop', { dataTransfer: data });
  await tile.dispatchEvent('dragend', { dataTransfer: data });
  assert.deepEqual((await cmd({ type: 'read' })).nodes.find((n) => n.id === pin).pinTile, {
    x: 5,
    y: 1,
    w: 2,
    h: 2,
  });
  // Full-width cells at fewer columns, both aspect modes, resize and reload.
  await page.getByRole('button', { name: 'Configure pinned grid', exact: true }).click();
  for (let i = 0; i < 3; i++)
    await page.getByRole('button', { name: 'Decrease columns', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('[role=switch][disabled]'));
  await page.keyboard.press('Escape');
  const geometry = async () =>
    page.locator('[data-pin-cell="0:0"]').evaluate((el) => {
      const first = el.getBoundingClientRect();
      const grid = el.parentElement.getBoundingClientRect();
      const last = el.parentElement.querySelector('[data-pin-cell="3:0"]').getBoundingClientRect();
      return { width: first.width, height: first.height, gap: Math.abs(grid.right - last.right) };
    });
  for (const width of [320, 420]) {
    await page.setViewportSize({ width, height: 760 });
    await page.waitForTimeout(300);
    const g = await geometry();
    assert.ok(g.gap < 2 && Math.abs(g.width - g.height) < 2, JSON.stringify(g));
  }
  await page.screenshot({ path: path.join(out, 'grid-square.png') });
  await page.getByRole('button', { name: 'Configure pinned grid', exact: true }).click();
  await page.getByRole('switch', { name: 'Keep square cells' }).click();
  await page.waitForFunction(() => !document.querySelector('[role=switch][disabled]'));
  await page.keyboard.press('Escape');
  await page.reload();
  await page.locator('[data-pin-cell="0:0"]').waitFor();
  await page.waitForTimeout(300);
  const stretched = await geometry();
  assert.ok(
    stretched.gap < 2 &&
      Math.abs(stretched.height - 48) < 2 &&
      stretched.width > stretched.height + 20,
    JSON.stringify(stretched),
  );
  await page.screenshot({ path: path.join(out, 'grid-stretched.png') });
  await page.getByRole('button', { name: 'Configure pinned grid', exact: true }).click();
  assert.equal(
    await page.getByRole('switch', { name: 'Keep square cells' }).getAttribute('aria-checked'),
    'false',
  );
  const restore = page.getByRole('button', { name: 'Restore previous settings', exact: true });
  assert.equal(await restore.isDisabled(), true);
  await page.getByRole('button', { name: 'Decrease columns', exact: true }).click();
  await page.getByRole('button', { name: 'Increase rows', exact: true }).click();
  await page.getByRole('switch', { name: 'Keep square cells' }).click();
  await restore.click();
  await page.waitForFunction(
    () => document.querySelector('[role=group][aria-label=Columns] output')?.textContent === '4',
  );
  const restored = (await cmd({ type: 'read' })).nodes.find((n) => n.id === 'inbox').pinGrid;
  assert.deepEqual(restored, { columns: 4, rows: 2, keepAspect: false });
  assert.equal(await restore.isDisabled(), true);
  await page.getByRole('button', { name: 'Decrease columns', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('[role=group][aria-label=Columns] output')?.textContent === '3',
  );
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Configure pinned grid', exact: true }).click();
  assert.equal(await restore.isDisabled(), true);
  await page.getByRole('button', { name: 'Decrease columns', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('[role=group][aria-label=Columns] output')?.textContent === '2',
  );
  assert.equal(
    await page.getByRole('button', { name: 'Decrease columns', exact: true }).isDisabled(),
    true,
  );
  await restore.click();
  await page.waitForFunction(
    () => document.querySelector('[role=group][aria-label=Columns] output')?.textContent === '3',
  );
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'grid-auto-save.png') });
  await page.keyboard.press('Escape');
  await page.goto(`chrome-extension://${id}/palette.html`);
  const query = page.getByRole('combobox');
  await query.waitFor();
  await query.focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(
    await page.locator('[data-search-filter=tabs]').getAttribute('aria-pressed'),
    'true',
  );
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.locator('[data-search-filter=all]').getAttribute('aria-pressed'), 'true');
  await query.fill('test');
  await query.press('Home');
  await query.press('ArrowRight');
  assert.equal(await query.evaluate((el) => el.selectionStart), 1);
  assert.equal(await page.locator('[data-search-filter=all]').getAttribute('aria-pressed'), 'true');
  const results = await page.locator('#search-results').boundingBox();
  const toolbar = await page
    .getByRole('button', { name: /Include bookmarks|Bookmarks on/ })
    .boundingBox();
  assert.ok(toolbar.y >= results.y + results.height);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, 'search.png') });
  assert.deepEqual(errors, []);
  console.log('UI interaction regression checks passed; screenshots:', out);
} finally {
  await context.close();
}
