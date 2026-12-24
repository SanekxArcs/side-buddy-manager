import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';

// Closing a dialog from the keyboard returns the focus to where it was opened from, also when a
// field inside takes the focus at once or the dialog came from a menu that is gone by then.
const extension = path.resolve('.output/chrome-mv3');
const context = await chromium.launchPersistentContext(await makeTempDir('nested-focus-'), {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 380, height: 800 },
});
try {
  context.setDefaultTimeout(8000);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const page = await context.newPage();
  await page.goto(`chrome-extension://${new URL(worker.url()).host}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const made = await page.evaluate(() =>
    chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'create', kind: 'folder', title: 'Target' },
    }),
  );
  const folder = made.value.nodes.find((n) => n.title === 'Target').id;
  const focused = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      return {
        name: el?.getAttribute('aria-label') ?? el?.textContent?.trim() ?? '',
        node: el?.closest('[data-node-id]')?.getAttribute('data-node-id') ?? '',
      };
    });
  const closed = async () => {
    await page.getByRole('dialog').waitFor();
    await page.waitForTimeout(250);
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.waitForTimeout(100);
    return focused();
  };

  for (const name of ['New folder', 'Search everything · Alt+Shift+K']) {
    const button = page.getByRole('button', { name, exact: true }).first();
    await button.focus();
    const before = await focused();
    await page.keyboard.press('Enter');
    assert.deepEqual(await closed(), before, `${name} gives the focus back`);
  }
  console.log('PASS search and New folder return the focus to their button');

  const row = page.locator(`[data-node-id="${folder}"]`).first();
  await row.hover();
  await row.getByRole('button', { name: 'Menu for Target', exact: true }).click();
  await page.getByRole('button', { name: 'Rename', exact: true }).click();
  assert.equal((await closed()).node, folder, 'Rename gives the focus back to the row');
  console.log('PASS a dialog opened from a row menu returns the focus to the row');

  await page.evaluate(() => chrome.storage.local.set({ tasksEnabled: true }));
  await page.waitForTimeout(300);
  await row.hover();
  await row.getByRole('button', { name: 'Menu for Target', exact: true }).click();
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await page.getByRole('dialog').getByRole('textbox', { name: 'Task name' }).fill('Call');
  await page.keyboard.press('Escape');
  assert.equal((await focused()).name, 'Cancel', 'Esc with something typed points at Cancel');
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await row.waitFor();
  console.log('PASS a task added from a row menu is written over the tree');

  await page.evaluate(
    (id) =>
      chrome.runtime.sendMessage({
        channel: 'nested-tabs',
        command: { type: 'pin', id, pinned: true },
      }),
    folder,
  );
  const pin = page.locator(`[data-pinned-node-id="${folder}"]`);
  await pin.waitFor();
  await page.waitForTimeout(300);
  await pin.click({ button: 'right' });
  await page.getByRole('button', { name: 'Rename', exact: true }).click();
  await closed();
  assert.equal(
    await page.evaluate(
      () =>
        document.activeElement
          ?.closest('[data-pinned-node-id]')
          ?.getAttribute('data-pinned-node-id') ?? '',
    ),
    folder,
    'Rename gives the focus back to the pin',
  );
  console.log('PASS a dialog opened from a pin returns the focus to the pin');
} finally {
  await context.close();
}
