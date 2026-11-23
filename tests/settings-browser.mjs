import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const extension = path.join(root, '.output/chrome-mv3');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-settings-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 850 },
});
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const palette = await context.newPage();
  await palette.goto(`chrome-extension://${id}/palette.html`);
  await page.bringToFront();
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  for (const [name, value] of [
    ['Light', 'light'],
    ['AMOLED', 'amoled'],
    ['Black', 'black'],
    ['Blue', 'blue'],
    ['Red', 'red'],
    ['Beige', 'beige'],
    ['Slate', 'slate'],
    ['Midnight', 'midnight'],
    ['Purple', 'purple'],
    ['Forest', 'forest'],
    ['Coffee', 'coffee'],
    ['Solarized', 'solarized'],
    ['Petrol', 'petrol'],
    ['Paper', 'paper'],
    ['Sky', 'sky'],
    ['Mint', 'mint'],
    ['Lavender', 'lavender'],
    ['Rose', 'rose'],
    ['Solarized light', 'solarized-light'],
    ['Dark', 'dark'],
  ]) {
    await page.getByRole('button', { name: `Theme ${name}`, exact: true }).click();
    await page.waitForFunction((value) => document.documentElement.dataset.theme === value, value);
    await palette.waitForFunction(
      (value) => document.documentElement.dataset.theme === value,
      value,
    );
    assert.equal(await page.evaluate(() => localStorage.getItem('nested-theme')), value);
    assert.equal(
      await page
        .getByRole('button', { name: `Theme ${name}`, exact: true })
        .getAttribute('aria-pressed'),
      'true',
    );
    if (name === 'AMOLED')
      assert.equal(
        await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
        'rgb(0, 0, 0)',
      );
  }
  // Accent colour: applies over any theme, reaches the palette, survives reload and theme changes.
  const primary = (target) =>
    target.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.background = 'var(--primary)';
      document.body.append(probe);
      const value = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return value;
    });
  const themePrimary = await primary(page);
  await page.getByRole('button', { name: 'Accent Violet', exact: true }).click();
  await palette.waitForFunction(() => document.documentElement.dataset.accent === 'violet');
  const violet = await primary(page);
  assert.notEqual(violet, themePrimary, 'Accent must replace the theme primary');
  assert.doesNotMatch(violet, /rgba\(0, 0, 0, 0\)/, 'Accent colour must resolve');
  assert.equal(await primary(palette), violet);
  await page.getByRole('button', { name: 'Theme Paper', exact: true }).click();
  const violetLight = await primary(page);
  assert.notEqual(violetLight, violet, 'Light themes use a deeper shade of the accent');
  await page.getByRole('button', { name: 'Theme Dark', exact: true }).click();
  await page.reload();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-accent'), 'violet');
  assert.equal(await primary(page), violet);
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  await page.getByLabel('Custom accent color').fill('#ff00aa');
  await page.waitForFunction(() => localStorage.getItem('nested-accent') === '#ff00aa');
  assert.notEqual(await primary(page), violet);
  await page.getByRole('button', { name: 'Theme default', exact: true }).click();
  await palette.waitForFunction(() => !document.documentElement.dataset.accent);
  assert.equal(await primary(page), themePrimary);
  for (const [name, value] of [
    ['AMOLED', 'amoled'],
    ['Black', 'black'],
    ['Blue', 'blue'],
    ['Red', 'red'],
    ['Midnight', 'midnight'],
    ['Dark', 'dark'],
  ]) {
    await page.getByRole('button', { name: `Theme ${name}`, exact: true }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Switch to light theme', exact: true }).click();
    await page.reload();
    await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click();
    await page.waitForFunction((value) => document.documentElement.dataset.theme === value, value);
    await palette.waitForFunction(
      (value) => document.documentElement.dataset.theme === value,
      value,
    );
    await page.getByRole('button', { name: 'General settings', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Theme Beige', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click();
  await page.getByRole('button', { name: 'Switch to light theme', exact: true }).click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'beige');
  await palette.waitForFunction(() => document.documentElement.dataset.theme === 'beige');
  await page.reload();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'beige');
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    for (const name of [
      'Appearance',
      'Behaviour',
      'Statuses',
      'Duplicates',
      'Tracker',
      'AI',
      'Data',
      'About',
    ]) {
      await page
        .getByRole('navigation', { name: 'Settings sections' })
        .getByRole('button', { name, exact: true })
        .click();
      const metrics = await dialog.evaluate((el) => ({
        width: el.clientWidth,
        scroll: el.scrollWidth,
        left: el.getBoundingClientRect().left,
        right: el.getBoundingClientRect().right,
      }));
      assert.ok(
        metrics.scroll <= metrics.width + 1 &&
          metrics.left === 0 &&
          Math.abs(metrics.right - width) <= 1,
        JSON.stringify({ name, width, metrics }),
      );
    }
  }
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('button', { name: 'Behaviour', exact: true })
    .click();
  await page.getByRole('button', { name: /^Tree and folders/ }).click();
  await page.getByRole('switch', { name: 'Folders on top' }).click();
  await page.waitForFunction(async () => {
    const s = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return s.value.foldersFirst === true;
  });
  await page.getByRole('switch', { name: 'Folders on top' }).click();
  // Close handling lives in the workspace menu only; new workspaces save on close.
  assert.equal(await page.getByRole('combobox', { name: 'Settings close policy' }).count(), 0);
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('button', { name: 'AI', exact: true })
    .click();
  await page.getByLabel('Gemini API key').waitFor();
  // Bookmark access is optional and starts off; it lives in its own Bookmarks section.
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('button', { name: 'Bookmarks', exact: true })
    .click();
  assert.equal(
    await page.getByRole('switch', { name: 'Bookmark access' }).getAttribute('aria-checked'),
    'false',
  );
  await page.getByText('Bookmark access is off', { exact: true }).waitFor();
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('button', { name: 'Appearance', exact: true })
    .click();
  await page.setViewportSize({ width: 320, height: 850 });
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({ path: path.join(root, 'screenshots/settings-beige.png') });
  await page.getByRole('button', { name: 'Theme AMOLED', exact: true }).click();
  await page.screenshot({ path: path.join(root, 'screenshots/settings-amoled.png') });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: twenty themes, accent colours (preset, custom, theme default) with palette sync, persistence, live palette synchronization, AMOLED black, all settings sections full-width at 240–380px, workspace policy and optional bookmarks state.',
  );
} finally {
  await context.close();
}
