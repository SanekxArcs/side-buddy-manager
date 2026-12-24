// The pinned grid folds to its heading, stays folded after a reload and while the panel
// follows Chrome's active tab, and opens again when the user asks to see a pinned tab.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';

const extension = path.resolve(import.meta.dirname, '../.output/chrome-mv3');
const context = await chromium.launchPersistentContext(await makeTempDir('nested-pin-fold-'), {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 360, height: 700 },
});
try {
  context.setDefaultTimeout(12000);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const page = await context.newPage();
  await page.goto(`chrome-extension://${new URL(worker.url()).host}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const cmd = async (command) => {
    const r = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(r.ok, true, r.error);
    return r.value;
  };
  let id;
  for (const title of ['One', 'Two', 'Three']) {
    const url = `https://example.com/?${title}`;
    const s = await cmd({ type: 'create', kind: 'tab', title, parentId: 'inbox', url });
    id = s.nodes.find((n) => n.url === url).id;
    await cmd({ type: 'pin', id, pinned: true });
  }
  const section = page.getByRole('region', { name: 'Pinned tabs' });
  const toggle = section.locator('[data-pins-fold]');
  const grid = section.getByLabel('Pinned grid', { exact: true });
  await grid.waitFor();
  const height = async () => (await section.boundingBox()).height;
  const open = await height();
  await toggle.click();
  await grid.waitFor({ state: 'detached' });
  await page.waitForTimeout(400);
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  assert.ok((await height()) < 40 && open > 60, 'only the heading is left');
  assert.match(await toggle.innerText(), /3/, 'the heading still counts the pins');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/pins-folded.png` });

  await page.reload();
  await toggle.waitFor();
  assert.equal(await grid.count(), 0, 'folded after a reload');
  await cmd({ type: 'reveal', id, follow: true });
  await page.waitForTimeout(500);
  assert.equal(await grid.count(), 0, 'following the active tab keeps it folded');
  await cmd({ type: 'reveal', id });
  await grid.waitFor();
  await toggle.click();
  await grid.waitFor({ state: 'detached' });
  await toggle.click();
  await grid.waitFor();
  await page.waitForTimeout(600);
  assert.ok(Math.abs((await height()) - open) <= 1, 'the grid is back at its full height');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/pins-open.png` });
  console.log('PASS: the pinned grid folds, remembers it and opens on request.');
} finally {
  await context.close();
}
