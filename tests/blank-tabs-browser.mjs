import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3');
const profile = await makeTempDir('nested-blank-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 850 },
});
try {
  context.setDefaultTimeout(15000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Real page</title>' }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const started = Date.now();
  const id = new URL(worker.url()).host,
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
  // Tabs that exist right after startup count as restored by Chrome and are left alone.
  await page.waitForTimeout(Math.max(0, started + 6000 - Date.now()));
  await page.bringToFront();
  const mine = new Set();
  const open = async (urls) => {
    const ids = await worker.evaluate(async (urls) => {
      const ids = [];
      for (const url of urls) ids.push((await chrome.tabs.create({ url, active: false })).id);
      return ids;
    }, urls);
    for (const tabId of ids) mine.add(tabId);
  };
  const urls = async () =>
    (
      await worker.evaluate(async () =>
        (await chrome.tabs.query({})).map((t) => [t.id, t.url || t.pendingUrl]),
      )
    )
      .filter(([tabId]) => mine.has(tabId))
      .map(([, url]) => url);
  const newTabs = (list) => list.filter((u) => /newtab|new-tab-page/.test(u ?? '')).length;
  const aboutBlank = (list) => list.filter((u) => u === 'about:blank').length;
  const settle = async (done, ms = 10000) => {
    const end = Date.now() + ms;
    let list = await urls();
    while (!done(list) && Date.now() < end) {
      await page.waitForTimeout(200);
      list = await urls();
    }
    return list;
  };

  // Three New Tab pages and two about:blank pages in the background, next to a real page.
  await open([
    'chrome://newtab/',
    'chrome://newtab/',
    'about:blank',
    'chrome://newtab/',
    'about:blank',
    'https://real.test/',
  ]);
  let list = await settle((l) => newTabs(l) === 1 && aboutBlank(l) === 0);
  assert.equal(newTabs(list), 1, `one New Tab stays: ${list.join(', ')}`);
  assert.equal(aboutBlank(list), 0, `background about:blank pages close: ${list.join(', ')}`);
  assert.ok(list.includes('https://real.test/'), 'real pages stay');
  let s = await cmd({ type: 'reconcile' });
  assert.equal(
    s.nodes.filter((n) => n.type === 'tab' && n.home && /newtab|about:blank/.test(n.home.url))
      .length,
    0,
    'closed blank tabs leave no saved links',
  );

  // Turned off, empty tabs stay.
  await cmd({ type: 'preferences', closeBlankTabs: false });
  await open(['chrome://newtab/', 'about:blank']);
  await page.waitForTimeout(6500);
  list = await urls();
  assert.equal(newTabs(list), 2, 'New Tab pages stay with the setting off');
  assert.equal(aboutBlank(list), 1, 'about:blank stays with the setting off');

  // The switch in Settings → Behaviour turns it back on.
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('button', { name: 'Behaviour', exact: true })
    .click();
  await page.getByRole('button', { name: /^Opening pages and duplicates/ }).click();
  const toggle = page.getByRole('switch', { name: 'Close empty tabs' });
  assert.equal(await toggle.getAttribute('aria-checked'), 'false');
  await toggle.click();
  await page.waitForFunction(async () => {
    const s = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return s.value.closeBlankTabs === true;
  });
  await open(['https://real.test/again']);
  list = await settle((l) => newTabs(l) === 1 && aboutBlank(l) === 0);
  assert.equal(newTabs(list), 1, `cleanup resumes once turned back on: ${list.join(', ')}`);
  assert.equal(aboutBlank(list), 0, `cleanup resumes once turned back on: ${list.join(', ')}`);
  assert.deepEqual(errors, []);
  console.log(
    'Blank tabs: background about:blank pages close, one New Tab per window stays, no saved links left, setting off keeps them.',
  );
} finally {
  await context.close();
}
