// Settings in a tab of their own: the panel stays usable and shows each change at once.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';

const extension = path.resolve(import.meta.dirname, '../.output/chrome-mv3');
const context = await chromium.launchPersistentContext(await makeTempDir('nested-settings-tab-'), {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 360, height: 760 },
});
try {
  context.setDefaultTimeout(12000);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const panel = await context.newPage();
  const errors = [];
  panel.on('pageerror', (e) => errors.push(e.message));
  await panel.goto(`chrome-extension://${new URL(worker.url()).host}/sidepanel.html`);
  await panel.getByLabel('Workspace folders and tabs').waitFor();
  const openSettings = () =>
    panel.getByRole('button', { name: 'General settings', exact: true }).click();
  await openSettings();
  await panel.getByRole('button', { name: 'Behaviour', exact: true }).click();
  if (process.env.SHOTS) {
    await panel.waitForTimeout(400);
    await panel.screenshot({ path: `${process.env.SHOTS}/settings-panel.png` });
  }
  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    panel.getByRole('button', { name: 'Open settings in a tab', exact: true }).click(),
  ]);
  tab.on('pageerror', (e) => errors.push(e.message));
  // The panel is back on its tree; the tab shows the same section and cannot be closed away.
  await panel.getByRole('dialog').waitFor({ state: 'detached' });
  await tab.setViewportSize({ width: 1100, height: 760 });
  const section = (name) => tab.getByRole('button', { name, exact: true });
  await section('Behaviour').waitFor();
  assert.equal(await section('Behaviour').getAttribute('aria-pressed'), 'true');
  await tab.keyboard.press('Escape');
  await tab.waitForTimeout(300);
  assert.equal(await tab.getByRole('dialog').count(), 1, 'Escape leaves the page as it is');
  assert.equal(await tab.getByRole('button', { name: 'Close', exact: true }).count(), 0);
  assert.equal(await tab.locator('[data-settings-tab]').count(), 0);

  // A behaviour setting, the theme, the menu position and the language reach the panel live.
  const picker = panel.getByRole('combobox', { name: 'Workspace', exact: true });
  await picker.waitFor();
  await tab.getByRole('button', { name: /^Tree and folders/ }).click();
  await tab.getByRole('switch', { name: 'Show workspace picker' }).click();
  await picker.waitFor({ state: 'detached' });
  await section('Appearance').click();
  if (process.env.SHOTS) {
    await tab.waitForTimeout(400);
    await tab.screenshot({ path: `${process.env.SHOTS}/settings-tab.png` });
  }
  await tab.getByRole('button', { name: 'Theme Light', exact: true }).click();
  await panel.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  const menu = panel.locator('[data-menu-position]').first();
  assert.equal(await menu.getAttribute('data-menu-position'), 'bottom');
  await tab.getByRole('button', { name: /^Top/ }).click();
  await panel.locator('[data-menu-position="top"]').first().waitFor();
  await tab.getByRole('combobox', { name: 'Language' }).click();
  await tab.getByRole('option', { name: 'Polski' }).click();
  await panel.getByRole('button', { name: 'Ustawienia ogólne', exact: true }).waitFor();
  await tab.getByRole('combobox', { name: 'Język' }).click();
  await tab.getByRole('option', { name: 'English' }).click();
  await panel.getByRole('button', { name: 'General settings', exact: true }).waitFor();

  // A reload keeps the section; the panel's button now goes to the open tab.
  await section('Data').click();
  await tab.reload();
  await section('Data').waitFor();
  assert.equal(await section('Data').getAttribute('aria-pressed'), 'true');
  const pages = context.pages().length;
  await openSettings();
  await panel.getByRole('button', { name: 'Go to the settings tab', exact: true }).click();
  await panel.getByRole('dialog').waitFor({ state: 'detached' });
  await panel.waitForTimeout(400);
  assert.equal(context.pages().length, pages, 'no second settings tab');
  const active = await panel.evaluate(async () =>
    (await chrome.tabs.query({ active: true })).map((t) => t.url),
  );
  assert.ok(active.some((url) => url.endsWith('#settings')));
  // Dialogs that Settings lead to open over the page, not behind it.
  await tab.getByRole('button', { name: 'Snapshots and recovery', exact: true }).click();
  const recovery = tab.getByRole('dialog').last();
  await tab.waitForFunction(() => document.querySelectorAll('[role=dialog]').length === 2);
  await recovery.getByRole('button', { name: 'Close', exact: true }).click();
  await section('Data').waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS: settings in a tab, live in the panel.');
} finally {
  await context.close();
}
