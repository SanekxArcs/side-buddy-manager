import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-sleep-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Sleepy page</title>' }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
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
  const tabIds = await worker.evaluate(async () => {
    const ids = [];
    for (const url of ['https://sleep.test/a', 'https://sleep.test/b']) {
      const tab = await chrome.tabs.create({ url, active: false });
      ids.push(tab.id);
    }
    // Discarding needs a loaded page; wait until both finish.
    await new Promise((resolve) => {
      const check = async () => {
        const tabs = await Promise.all(ids.map((id) => chrome.tabs.get(id)));
        if (tabs.every((t) => t.status === 'complete')) resolve();
        else setTimeout(check, 50);
      };
      void check();
    });
    return ids;
  });
  let s = await cmd({ type: 'reconcile' });
  s = await cmd({ type: 'create', kind: 'folder', title: 'Rest', parentId: 'inbox' });
  const folder = s.nodes.find((n) => n.title === 'Rest').id;
  const nodes = tabIds.map((tabId) => s.bindings.find((b) => b.tabId === tabId).nodeId);
  for (const [i, node] of nodes.entries()) {
    await cmd({ type: 'edit', id: node, title: `Sleepy ${i}` });
    await cmd({ type: 'move', id: node, parentId: folder });
  }
  // A real discard detaches the page from Playwright, which then closes the whole browser.
  // Record the calls instead; tests/sleep.test.ts covers the engine with discarded tabs.
  await worker.evaluate(() => {
    globalThis.slept = [];
    chrome.tabs.discard = async (id) => {
      globalThis.slept.push(id);
      return { ...(await chrome.tabs.get(id)), discarded: true };
    };
  });
  const slept = async (count) => {
    for (;;) {
      const ids = await worker.evaluate(() => [...globalThis.slept].sort((a, b) => a - b));
      if (ids.length >= count) return ids;
      await page.waitForTimeout(50);
    }
  };
  await page.getByRole('button', { name: 'Rest', exact: true }).click({ button: 'right' });
  await page.getByRole('button', { name: /^Sleep all tabs \(/ }).click();
  assert.deepEqual(
    await slept(2),
    [...tabIds].sort((a, b) => a - b),
  );
  // The panel tab is the one being viewed, so it is never put to sleep.
  await worker.evaluate(() => (globalThis.slept = []));
  // The stub left the tabs loaded; read Chrome again so the menu offers Sleep.
  await cmd({ type: 'reconcile' });
  await page.reload();
  await page.getByRole('button', { name: 'Sleepy 1', exact: true }).click({ button: 'right' });
  await page.getByRole('button', { name: 'Sleep', exact: true }).click();
  assert.deepEqual(await slept(1), [tabIds[1]]);
  await page.locator('[data-slot=popover-content]').waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
  console.log(
    'Sleep: folder button and item menu sleep the right tabs; the viewed tab stays awake.',
  );
} finally {
  await context.close();
}
