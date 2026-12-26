// An agent opens tabs through chrome.tabs and groups them afterwards. With Prevent
// duplicates and Close empty tabs on, its copies and empty tabs stay; the user's do not.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';

const extension = path.resolve(import.meta.dirname, '../.output/chrome-mv3');
const context = await chromium.launchPersistentContext(await makeTempDir('nested-agent-calm-'), {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 360, height: 700 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('http*://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Page</title>' }),
  );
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
  // Duplicates are not checked for two minutes after a start. End that in the stored state
  // and stop the worker; it reads the state again when the next message wakes it.
  await page.waitForTimeout(500);
  const cdp = await context.newCDPSession(page);
  await cdp.send('ServiceWorker.enable');
  await cdp.send('ServiceWorker.stopAllWorkers');
  await page.evaluate(async () => {
    const wait = (request) =>
      new Promise((ok, fail) => {
        request.onsuccess = () => ok(request.result);
        request.onerror = () => fail(request.error);
      });
    for (const { name } of await indexedDB.databases()) {
      const db = await wait(indexedDB.open(name));
      if (db.objectStoreNames.contains('snapshots')) {
        const store = db.transaction('snapshots', 'readwrite').objectStore('snapshots');
        const row = await wait(store.get('current'));
        if (row) await wait(store.put({ ...row, value: { ...row.value, recoveryUntil: 1 } }));
      }
      db.close();
    }
  });
  assert.equal((await cmd({ type: 'reconcile' })).recoveryUntil, 1, 'startup recovery is over');

  const doc = 'https://example.com/?doc';
  const openTab = (url, groupAfter, title, name = 0) =>
    page.evaluate(
      async ({ url, groupAfter, title, name }) => {
        const pause = (ms) => new Promise((r) => setTimeout(r, ms));
        const tab = await chrome.tabs.create({ url, active: false });
        if (title) {
          await pause(groupAfter);
          const groupId = await chrome.tabs.group({ tabIds: [tab.id] });
          await pause(name);
          await chrome.tabGroups.update(groupId, { title });
        }
        return tab.id;
      },
      { url, groupAfter, title, name },
    );
  const alive = (id) =>
    page.evaluate(
      (id) =>
        chrome.tabs.get(id).then(
          () => true,
          () => false,
        ),
      id,
    );
  await openTab(doc);
  await openTab('https://example.net/?between');
  // Grouped at once, grouped late, and named late.
  const mine = [
    await openTab(doc, 0, '⌛ Task'),
    await openTab(doc, 400, '✅ Claude'),
    await openTab(doc, 200, 'Claude (MCP)', 300),
    await openTab('chrome://newtab/', 0, '⌛ Empty'),
    await openTab('chrome://newtab/', 0, '⌛ Empty too'),
  ];
  await openTab('https://example.net/?between2');
  const user = await openTab(doc);
  // Generous: on a cold CI machine the browser is still busy starting.
  for (let i = 0; i < 120 && (await alive(user)); i++) await page.waitForTimeout(100);
  assert.equal(await alive(user), false, "the user's copy closes");
  await page.waitForTimeout(3000); // Past the empty tab grace period.
  for (const [i, id] of mine.entries()) assert.equal(await alive(id), true, `agent tab ${i} stays`);
  console.log('PASS: agent tabs are left alone, other copies are still prevented.');
} finally {
  await context.close();
}
