import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
// Item-menu sections stay as the viewer left them, so open one only when it is closed.
const expandSection = async (page, name) => {
  const button = page
    .getByRole('region', { name: 'Selected item', exact: true })
    .getByRole('button', { name, exact: true });
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
};
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3'),
  profile = await makeTempDir('nested-pin-order-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 900 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Pin fixture</title>' }),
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
    const normal = await chrome.windows.getLastFocused({ windowTypes: ['normal'] }),
      other = await chrome.windows.create({ url: 'about:blank', focused: false }),
      ids = [];
    for (let i = 0; i < 12; i++) {
      const t = await chrome.tabs.create({
        url: `https://pin-order.test/${i + 1}`,
        windowId: i < 6 ? normal.id : other.id,
        active: false,
        pinned: true,
      });
      ids.push(t.id);
    }
    return ids;
  });
  let s = await cmd({ type: 'reconcile' });
  for (let i = 0; i < 12; i++) {
    const node = s.bindings.find((b) => b.tabId === tabIds[i]).nodeId;
    await cmd({ type: 'edit', id: node, title: `Pin ${String(i + 1).padStart(2, '0')}` });
  }
  const tiles = page.locator('[data-pinned-node-id]');
  await tiles.nth(11).waitFor();
  s = await cmd({ type: 'read' });
  const ids = s.bindings.filter((b) => tabIds.includes(b.tabId)).map((b) => b.nodeId);
  const target = ids[11],
    first = ids[0];
  const tile = (id) => page.locator(`[data-pinned-node-id="${id}"]`);
  const surface = (id) => tile(id).locator('button[data-drag-surface]');
  const waitTile = async (id, t) =>
    page.waitForFunction(
      async ({ id, t }) => {
        const r = await chrome.runtime.sendMessage({
          channel: 'nested-tabs',
          command: { type: 'read' },
        });
        return (
          JSON.stringify(r.value.nodes.find((n) => n.id === id)?.pinTile) === JSON.stringify(t)
        );
      },
      { id, t },
    );
  const contextMenu = async (id) => {
    await surface(id).click({ button: 'right' });
    await page.getByRole('button', { name: 'Close item details', exact: true }).waitFor();
  };
  const dismiss = async () => {
    await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  };
  await page.getByRole('button', { name: 'Edit pinned layout', exact: true }).click();
  await page.getByRole('button', { name: 'Decrease columns', exact: true }).click();
  await page.getByRole('button', { name: 'Increase rows', exact: true }).click();
  await page.getByRole('button', { name: 'Increase rows', exact: true }).click();
  await page.waitForFunction(async () => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.nodes.find((n) => n.id === 'inbox')?.pinGrid?.columns === 6;
  });
  await page.keyboard.press('Escape');
  assert.equal(
    await tile(target).getByRole('button').count(),
    1,
    'No close, archive or dots buttons on pins',
  );
  await contextMenu(target);
  await expandSection(page, 'Pinned tile size');
  for (const label of ['Tile columns', 'Tile rows']) {
    await page
      .getByRole('group', { name: label, exact: true })
      .getByRole('button', { name: /^Increase / })
      .click();
    if (label === 'Tile columns')
      await page.waitForFunction(async (id) => {
        const r = await chrome.runtime.sendMessage({
          channel: 'nested-tabs',
          command: { type: 'read' },
        });
        return r.value.nodes.find((n) => n.id === id)?.pinTile?.w === 2;
      }, target);
  }
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.nodes.find((n) => n.id === id)?.pinTile?.h === 2;
  }, target);
  await expandSection(page, 'Name & icon');
  await page.getByRole('textbox', { name: 'Custom icon', exact: true }).fill('⭐');
  await page.getByRole('textbox', { name: 'Custom icon', exact: true }).press('Tab');
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.nodes.find((n) => n.id === id)?.icon === '⭐';
  }, target);
  await dismiss();
  assert.equal(await tile(target).getByText('⭐', { exact: true }).count(), 1);
  // Drag into empty grid space, then into occupied space: no overlap or click-open.
  const dragTo = async (id, x, y) => {
    await page.bringToFront();
    const a = await surface(id).boundingBox(),
      cell = page.locator(`[data-pin-cell="${x}:${y}"]`);
    await cell.scrollIntoViewIfNeeded();
    const b = await cell.boundingBox();
    assert.ok(a && b);
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2, { steps: 3 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 20 });
    await page.mouse.up();
    await page.waitForTimeout(80);
  };
  await dragTo(target, 2, 2);
  await waitTile(target, { x: 2, y: 2, w: 2, h: 2 });
  assert.equal(await tile(target).evaluate((el) => el.style.gridColumn), '3 / span 2');
  await dragTo(first, 2, 2);
  await waitTile(first, { x: 2, y: 2, w: 1, h: 1 });
  s = await cmd({ type: 'read' });
  const displaced = s.nodes.find((n) => n.id === target).pinTile;
  assert.notDeepEqual(displaced, { x: 2, y: 2, w: 2, h: 2 });
  await contextMenu(target);
  await expandSection(page, 'Name & icon');
  // Upload goes through the same bitmap decoding/downscaling path as a user image.
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#74b993';
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = '#0b1713';
    ctx.fillRect(8, 8, 16, 16);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page
    .getByLabel('Upload custom icon', { exact: true })
    .setInputFiles({ name: 'pin.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.nodes.find((n) => n.id === id)?.icon?.startsWith('data:image/png');
  }, target);
  await page.getByRole('button', { name: 'Save & close', exact: true }).click();
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return !r.value.bindings.some((b) => b.nodeId === id);
  }, target);
  await page
    .getByRole('button', { name: 'Close item details', exact: true })
    .waitFor({ state: 'hidden' });
  await dragTo(target, 4, 2);
  await waitTile(target, { x: 4, y: 2, w: 2, h: 2 });
  s = await cmd({ type: 'read' });
  assert.ok(!s.bindings.some((b) => b.nodeId === target));
  const positions = s.nodes.filter((n) => ids.includes(n.id)).map((n) => [n.id, n.pinTile]);
  await page.reload();
  await tiles.nth(11).waitFor();
  assert.deepEqual(
    (await cmd({ type: 'read' })).nodes
      .filter((n) => ids.includes(n.id))
      .map((n) => [n.id, n.pinTile]),
    positions,
  );
  assert.equal(await tile(target).locator('img').count(), 1);
  await surface(target).click();
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.bindings.some((b) => b.nodeId === id && b.pinned);
  }, target);
  assert.deepEqual(
    (await cmd({ type: 'read' })).nodes
      .filter((n) => ids.includes(n.id))
      .map((n) => [n.id, n.pinTile]),
    positions,
  );
  // Real native tab reorder cannot change the custom grid.
  s = await cmd({ type: 'read' });
  await worker.evaluate(
    (id) => chrome.tabs.move(id, { index: 0 }),
    s.bindings.find((b) => b.nodeId === target).tabId,
  );
  await cmd({ type: 'reconcile' });
  assert.deepEqual(
    (await cmd({ type: 'read' })).nodes
      .filter((n) => ids.includes(n.id))
      .map((n) => [n.id, n.pinTile]),
    positions,
  );
  const backup = JSON.parse(await cmd({ type: 'export' }));
  assert.deepEqual(backup.nodes.find((n) => n.id === 'inbox').pinGrid, {
    columns: 6,
    rows: 4,
    keepAspect: true,
  });
  assert.deepEqual(backup.nodes.find((n) => n.id === target).pinTile, { x: 4, y: 2, w: 2, h: 2 });
  assert.ok(backup.nodes.find((n) => n.id === target).icon.startsWith('data:image/png'));
  // Press and hold an open tile to save & close it; short presses show nothing.
  const held = ids[1];
  const bound = async (id) => (await cmd({ type: 'read' })).bindings.some((b) => b.nodeId === id);
  const press = async (id) => {
    await page.bringToFront();
    const box = await surface(id).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
  };
  const holdShown = () => tile(held).locator('[data-pin-hold]').count();
  await press(held);
  await page.waitForTimeout(150);
  assert.equal(await holdShown(), 0, 'A click-length press shows no hold ring');
  await page.mouse.up();
  // That click switched to the tab, hiding this page; let it land before pressing again.
  await page.waitForTimeout(500);
  await press(held);
  await page.waitForTimeout(650);
  assert.equal(await holdShown(), 1, 'The hold ring shows once a press outlasts a click');
  await page.mouse.up();
  assert.equal(await holdShown(), 0);
  assert.ok(await bound(held), 'Letting go early keeps the tab open');
  // Letting go early is a plain click: it switched to the tab, so let it land first.
  await page.waitForTimeout(500);
  await press(held);
  await page.waitForTimeout(1300);
  assert.ok(!(await bound(held)), 'A full hold saves and closes the tab');
  await page.mouse.up();
  await page.waitForTimeout(300);
  assert.ok(!(await bound(held)), 'The click that ends a hold does not reopen the tab');
  assert.ok(
    (await cmd({ type: 'read' })).nodes.some((n) => n.id === held),
    'Pin stays saved',
  );
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(
      await page
        .getByLabel('Pinned grid', { exact: true })
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
  }
  await page.setViewportSize({ width: 320, height: 900 });
  await page.bringToFront();
  await page.mouse.move(310, 800);
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, 'screenshots/pin-grid.png'),
    animations: 'disabled',
  });
  await contextMenu(target);
  await expandSection(page, 'Pinned tile size');
  await page.getByRole('group', { name: 'Tile rows', exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(root, 'screenshots/pin-grid-menu.png'),
    animations: 'disabled',
  });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: custom grid dimensions, 2x2 tile resizing, empty/occupied-cell dragging, right-click actions, emoji and uploaded image, saved-pin drag without opening, hold to save & close, reopen/reload/native-order persistence, backups, clean tiles and 240–380px layouts.',
  );
} finally {
  await context.close();
}
