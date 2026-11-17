import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

// The illustrated guide: the newcomer card, the "?" button of every view, walking every step
// of every guide, and the three interface languages.
// GUIDE_SHOTS=<dir> also writes a PNG of each step (GUIDE_LANG=en|uk|pl, GUIDE_THEME=dark|light).
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3'),
  profile = await mkdtemp(path.join(tmpdir(), 'nested-guide-')),
  shots = process.env.GUIDE_SHOTS,
  shotLang = process.env.GUIDE_LANG ?? 'en',
  shotTheme = process.env.GUIDE_THEME ?? 'dark';
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  deviceScaleFactor: shots ? 2 : 1,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 360, height: 760 },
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
  const dialog = page.locator('[data-guide]');
  const views = page.getByRole('navigation', { name: 'Panel views' });
  const help = () => page.getByRole('button', { name: 'How this view works', exact: true });

  // 1. A newcomer sees the card; opening the guide from it dismisses the card for good.
  const welcome = page.locator('[data-guide-welcome]');
  await welcome.waitFor();
  await welcome.getByRole('button', { name: 'Show me', exact: true }).click();
  await dialog.waitFor();
  assert.equal(await dialog.getAttribute('data-guide'), 'start');
  assert.equal(await page.evaluate(() => localStorage.getItem('nested-guide-welcome')), '1');

  // 2. Next walks every step of every guide in order and the last button closes the dialog.
  const order = ['start', 'tabs', 'bookmarks', 'tracker', 'tasks'];
  const seen = {};
  for (let i = 0; i < 80; i++) {
    const guide = await dialog.getAttribute('data-guide');
    const step = Number(await dialog.locator('[data-guide-step]').getAttribute('data-guide-step'));
    seen[guide] = Math.max(seen[guide] ?? 0, step);
    assert.ok((await dialog.locator('h3').innerText()).trim().length > 3, 'step has a title');
    assert.ok(await dialog.locator('.guide-art').isVisible(), 'step has a drawing');
    // Every pin in the drawing has its line in the list, and the other way round.
    const pins = await dialog
      .locator('.guide-art span.rounded-full.bg-primary.tabular-nums')
      .allInnerTexts();
    const lines = await dialog.locator('ol > li').count();
    assert.deepEqual(
      [...new Set(pins.map(Number))].sort((a, b) => a - b),
      Array.from({ length: lines }, (_, n) => n + 1),
      `${guide} step ${step}: pins match the list`,
    );
    const next = dialog.getByRole('button', { name: /^(Next step|Next: .+|Done)$/ });
    const label = (await next.innerText()).trim();
    await next.click();
    if (label === 'Done') break;
    await page.waitForTimeout(60);
  }
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual(Object.keys(seen), order);
  for (const guide of order) assert.ok(seen[guide] >= 4, `${guide} has at least four steps`);
  assert.equal(await welcome.count(), 0, 'the newcomer card is gone');

  // 3. Each view opens its own guide; arrow keys and the dots move between steps.
  await help().click();
  await dialog.waitFor();
  assert.equal(await dialog.getAttribute('data-guide'), 'tabs');
  await page.keyboard.press('ArrowRight');
  await dialog.locator('[data-guide-step="2"]').waitFor();
  await page.keyboard.press('ArrowLeft');
  await dialog.locator('[data-guide-step="1"]').waitFor();
  await dialog.getByRole('group', { name: 'Steps' }).getByRole('button').nth(3).click();
  await dialog.locator('[data-guide-step="4"]').waitFor();
  await dialog.getByRole('navigation', { name: 'Guides' }).getByRole('button').first().click();
  await page.waitForFunction(
    () => document.querySelector('[data-guide]')?.getAttribute('data-guide') === 'start',
  );
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  await views.getByRole('button', { name: 'Bookmarks', exact: true }).click();
  await help().click();
  await dialog.waitFor();
  assert.equal(await dialog.getAttribute('data-guide'), 'bookmarks');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  await views.getByRole('button', { name: 'Tracker', exact: true }).click();
  await help().click();
  await dialog.waitFor();
  assert.equal(await dialog.getAttribute('data-guide'), 'tracker');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  await page.evaluate(() => chrome.storage.local.set({ tasksEnabled: true }));
  await views.getByRole('button', { name: 'Tasks', exact: true }).click();
  await help().click();
  await dialog.waitFor();
  assert.equal(await dialog.getAttribute('data-guide'), 'tasks');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  // 4. The guide follows the interface language.
  await page.evaluate(() => localStorage.setItem('nested-language', 'uk'));
  await page.reload();
  await page.getByRole('tree').first().waitFor();
  await page.getByRole('button', { name: 'Завдання', exact: true }).click();
  await page.locator('[data-tasks-view]').waitFor();
  await page.getByRole('button', { name: 'Як працює ця вкладка', exact: true }).click();
  await dialog.waitFor();
  assert.equal((await dialog.locator('h3').innerText()).trim(), 'Завдання і звички');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  // 5. Optional pictures of every step, for looking the drawings over.
  if (shots) {
    await mkdir(shots, { recursive: true });
    await page.evaluate(
      ([lang, theme]) => {
        localStorage.setItem('nested-language', lang);
        localStorage.setItem('nested-theme', theme);
      },
      [shotLang, shotTheme],
    );
    await page.goto(`chrome-extension://${id}/sidepanel.html`);
    await page.getByRole('tree').first().waitFor();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(shots, `00-panel-${shotLang}.png`) });
    await page.locator('button:has(svg.lucide-circle-question-mark)').first().click();
    await dialog.waitFor();
    for (const guide of order) {
      await dialog
        .locator('nav button')
        .nth(order.indexOf(guide))
        .click();
      await page.waitForFunction(
        (guide) => document.querySelector('[data-guide]')?.getAttribute('data-guide') === guide,
        guide,
      );
      const count = await dialog.locator('[role=group] button').count();
      for (let step = 1; step <= count; step++) {
        await dialog.locator('[role=group] button').nth(step - 1).click();
        await dialog.locator(`[data-guide-step="${step}"]`).waitFor();
        await page.waitForTimeout(350);
        await page.screenshot({
          path: path.join(shots, `${guide}-${step}-${shotLang}-${shotTheme}.png`),
          animations: 'disabled',
        });
      }
    }
    console.log(`Guide pictures: ${shots}`);
  }

  assert.deepEqual(errors, []);
  console.log(
    `Guide passed: ${order.map((guide) => `${guide} ${seen[guide]}`).join(', ')} steps; every view opens its guide.`,
  );
} finally {
  await context.close();
}
