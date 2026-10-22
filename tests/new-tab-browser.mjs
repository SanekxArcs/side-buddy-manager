import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3'),
  profile = await mkdtemp(path.join(tmpdir(), 'nested-new-tab-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://new-tab.test/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>New project page</title>' }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')),
    id = new URL(worker.url()).host;
  const page = await context.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const cmd = async (c) => {
    const r = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      c,
    );
    assert.equal(r.ok, true, r.error);
    return r.value;
  };
  let s = await cmd({ type: 'create', kind: 'workspace', title: 'New tab project' }),
    ws = s.nodes.find((n) => n.title === 'New tab project');
  await page.getByRole('combobox', { name: 'Workspace', exact: true }).click();
  await page.getByRole('option', { name: 'New tab project', exact: true }).click();
  const created = [];
  for (const width of [240, 300, 380]) {
    await page.bringToFront();
    await page.setViewportSize({ width, height: 850 });
    if (width === 300) {
      await page
        .getByRole('navigation', { name: 'Panel views' })
        .getByRole('button', { name: 'Tracker', exact: true })
        .click();
      await page.getByRole('region', { name: 'Activity tracker' }).waitFor();
    }
    await page.getByRole('button', { name: 'New tab', exact: true }).click();
    await page.getByLabel('Workspace folders and tabs').waitFor();
    s = await cmd({ type: 'read' });
    const nodes = s.nodes.filter((n) => n.parentId === ws.id && n.type === 'tab');
    assert.equal(nodes.length, created.length + 1);
    const n = nodes.find((n) => !created.includes(n.id));
    created.push(n.id);
    const b = s.bindings.find((b) => b.nodeId === n.id);
    assert.ok(b);
    assert.equal(n.home, undefined);
    await page.waitForFunction(async (id) => {
      const tab = await chrome.tabs.get(id);
      return (tab.pendingUrl || tab.url || '').includes('newtab');
    }, b.tabId);
    const actual = await worker.evaluate((id) => chrome.tabs.get(id), b.tabId);
    assert.equal(actual.active, true);
    assert.ok((actual.pendingUrl || actual.url || '').includes('newtab'));
    await worker.evaluate(
      (id) => chrome.tabs.update(id, { url: 'https://new-tab.test/project' }),
      b.tabId,
    );
    await page.waitForFunction(async (id) => {
      const r = await chrome.runtime.sendMessage({
        channel: 'nested-tabs',
        command: { type: 'read' },
      });
      return r.value.nodes.find((n) => n.id === id)?.url === 'https://new-tab.test/project';
    }, n.id);
    s = await cmd({ type: 'reconcile' });
    assert.equal(
      s.nodes.filter((n) => n.parentId === ws.id && n.type === 'tab').length,
      created.length,
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.bringToFront();
  await page.setViewportSize({ width: 320, height: 850 });
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, 'screenshots/new-tab-button.png'),
    animations: 'disabled',
  });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: New tab opens native active Chrome tab in selected workspace, from Tabs/Tracker, navigation keeps identity, no duplicate or saved home, 240–380px layouts.',
  );
} finally {
  await context.close();
}
