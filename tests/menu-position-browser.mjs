import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';

const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3'),
  profile = await makeTempDir('nested-menu-position-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 700 },
});
try {
  context.setDefaultTimeout(12000);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')),
    id = new URL(worker.url()).host;
  const page = await context.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const bar = page.locator('footer[data-menu-position]');
  const menu = page.getByRole('menu', { name: 'Menu position', exact: true });
  assert.equal(await bar.getAttribute('data-menu-position'), 'bottom');

  // Right-click an empty part of the bar: the position menu opens above it.
  const box = await bar.boundingBox();
  await page.mouse.click(box.x + box.width - 4, box.y + 4, { button: 'right' });
  await menu.waitFor();
  assert.equal(
    await menu
      .getByRole('menuitemradio', { name: 'Menu at the bottom' })
      .getAttribute('aria-checked'),
    'true',
  );
  await page.waitForTimeout(300);
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({ path: path.join(root, 'screenshots/menu-position-menu.png') });
  await menu.getByRole('menuitemradio', { name: 'Menu at the top' }).click();
  await page.waitForFunction(
    () => document.querySelector('footer[data-menu-position]')?.dataset.menuPosition === 'top',
  );
  await menu.waitFor({ state: 'hidden' });
  const top = await bar.boundingBox();
  assert.ok(top.y < 5, 'The bar moved to the top of the panel');

  // Survives a reload, and right-clicking a button in the bar works too.
  await page.reload();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  assert.equal(await bar.getAttribute('data-menu-position'), 'top');
  await bar.getByRole('button', { name: 'Tabs', exact: true }).click({ button: 'right' });
  await menu.waitFor();
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  assert.equal(await bar.getAttribute('data-menu-position'), 'top', 'Escape changes nothing');
  await bar.getByRole('button', { name: 'Tabs', exact: true }).click({ button: 'right' });
  await menu.getByRole('menuitemradio', { name: 'Menu at the bottom' }).click();
  await page.waitForFunction(
    () => document.querySelector('footer[data-menu-position]')?.dataset.menuPosition === 'bottom',
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS: right-click the menu bar to move it top/bottom, checked state, reload persistence, Escape.',
  );
} finally {
  await context.close();
}
