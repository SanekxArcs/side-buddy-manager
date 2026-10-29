import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-archive-hints-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host,
    page = await context.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // The panel lives 31 days ahead, so folders saved today look unused for a month.
  await page.addInitScript(() => {
    const real = Date.now;
    Date.now = () => real() + 31 * 86_400_000;
  });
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
  let s;
  for (const title of ['Dormant', 'Quiet']) {
    s = await cmd({ type: 'create', kind: 'folder', title, parentId: 'inbox' });
    const folder = s.nodes.find((n) => n.title === title).id;
    await cmd({
      type: 'create',
      kind: 'tab',
      title: `${title} link`,
      url: `https://${title.toLowerCase()}.test/`,
      parentId: folder,
    });
  }
  const hints = page.getByRole('region', { name: 'Archive suggestions' });
  await hints.getByRole('button', { name: /^Archive suggestions\s*2$/ }).click();
  await hints
    .getByText('No tab in these folders was opened for 30+ days.', { exact: false })
    .waitFor();
  await hints.getByRole('button', { name: 'Archive folder Dormant', exact: true }).click();
  await hints
    .getByRole('button', { name: 'Archive folder Dormant' })
    .waitFor({ state: 'detached' });
  s = await cmd({ type: 'read' });
  assert.equal(s.nodes.find((n) => n.title === 'Dormant').archived, true);

  await hints.getByRole('button', { name: 'Keep Quiet', exact: true }).click();
  for (;;) {
    s = await cmd({ type: 'read' });
    if (s.nodes.find((n) => n.title === 'Quiet').reviewedAt) break;
    await page.waitForTimeout(50);
  }
  // Kept today in real time, so the panel's clock (31 days ahead) still sees it as idle.
  // A 60-day threshold hides it; Off hides the whole section.
  await page.getByRole('button', { name: 'Keep Quiet', exact: true }).waitFor();
  await cmd({ type: 'preferences', archiveAfterDays: 60 });
  await page.reload();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  assert.equal(await page.getByRole('region', { name: 'Archive suggestions' }).count(), 0);
  await cmd({ type: 'preferences', archiveAfterDays: 0 });
  s = await cmd({ type: 'read' });
  assert.equal(s.archiveAfterDays, 0);
  assert.deepEqual(errors, []);
  console.log('Archive hints: suggestion list, archive, keep and day setting passed.');
} finally {
  await context.close();
}
