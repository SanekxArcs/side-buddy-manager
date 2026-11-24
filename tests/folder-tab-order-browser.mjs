import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3');
const profile = await makeTempDir('nested-folder-tab-order-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 300, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: `<title>${new URL(r.request().url()).pathname}</title>` }),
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
  const titles = async (folder) =>
    (await cmd({ type: 'read' })).nodes
      .filter((n) => n.parentId === folder)
      .sort((a, b) => a.position - b.position)
      .map((n) => n.title);
  // Background reconciles run on their own; wait for each Chrome change to settle.
  const settle = async () => {
    await page.waitForTimeout(400);
    return cmd({ type: 'reconcile' });
  };

  for (const native of [false, true]) {
    const name = native ? 'grouped' : 'plain';
    // A spare tab left of the folder's tabs: closing it shifts every index after it.
    const spare = await worker.evaluate(
      async (url) => (await chrome.tabs.create({ url, active: false })).id,
      `https://order.test/${name}-spare`,
    );
    const tabIds = await worker.evaluate(async (name) => {
      const ids = [];
      for (const key of ['a', 'b', 'c', 'd'])
        ids.push((await chrome.tabs.create({ url: `https://order.test/${name}-${key}`, active: false })).id);
      return ids;
    }, name);
    let s = await settle();
    s = await cmd({ type: 'create', kind: 'folder', title: `Order ${name}`, parentId: 'inbox' });
    const folder = s.nodes.find((n) => n.title === `Order ${name}`).id;
    const nodes = tabIds.map((tabId) => s.bindings.find((b) => b.tabId === tabId).nodeId);
    const labels = ['Alpha', 'Bravo', 'Charlie', 'Delta'];
    for (const [i, node] of nodes.entries()) {
      await cmd({ type: 'edit', id: node, title: labels[i] });
      await cmd({ type: 'move', id: node, parentId: folder });
    }
    if (native) await cmd({ type: 'native', id: folder, enabled: true });
    await settle();
    assert.deepEqual(await titles(folder), labels, `${name}: starting order`);

    // Bravo goes to sleep (saved and closed), then wakes: Chrome opens it at the end.
    await cmd({ type: 'saveClose', id: nodes[1] });
    await settle();
    assert.deepEqual(await titles(folder), labels, `${name}: after Bravo closed`);
    await cmd({ type: 'open', id: nodes[1] });
    await settle();
    assert.deepEqual(await titles(folder), labels, `${name}: after Bravo woke`);

    // An unrelated tab closes: every index shifts, the order in the folder must not.
    await worker.evaluate((id) => chrome.tabs.remove(id), spare);
    await settle();
    assert.deepEqual(await titles(folder), labels, `${name}: after another tab closed`);

    // Another tab of the folder sleeps and wakes; nothing else moves.
    await cmd({ type: 'saveClose', id: nodes[0] });
    await settle();
    await cmd({ type: 'open', id: nodes[0] });
    await settle();
    assert.deepEqual(await titles(folder), labels, `${name}: after Alpha slept and woke`);

    // Dragging a tab in the Chrome strip still moves it in the tree, and only that tab.
    const live = (await cmd({ type: 'read' })).bindings;
    const tabOf = (node) => live.find((b) => b.nodeId === node).tabId;
    const target = await worker.evaluate(async (id) => (await chrome.tabs.get(id)).index, tabOf(nodes[2]));
    await worker.evaluate(
      ([id, index]) => chrome.tabs.move(id, { index }),
      [tabOf(nodes[3]), target],
    );
    await settle();
    const after = await titles(folder);
    assert.equal(after.indexOf('Delta'), after.indexOf('Charlie') - 1, `${name}: Delta before Charlie, got ${after}`);
    assert.deepEqual(
      after.filter((t) => t !== 'Delta'),
      ['Alpha', 'Bravo', 'Charlie'],
      `${name}: the other tabs kept their order`,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    'PASS: tabs in a folder keep their order when tabs sleep, wake or close elsewhere; a Chrome strip drag still moves only the dragged tab (plain and grouped folders).',
  );
} finally {
  await context.close();
}
