import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-durable-pins-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 300, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Pinned project</title>' }),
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
  const tabs = await worker.evaluate(async () => {
    const a = await chrome.tabs.create({ url: 'https://pin.test/chrome', active: false });
    const b = await chrome.tabs.create({ url: 'https://pin.test/extension', active: false });
    return { a: a.id, b: b.id };
  });
  let s = await cmd({ type: 'reconcile' });
  const a = s.bindings.find((b) => b.tabId === tabs.a).nodeId,
    b = s.bindings.find((b) => b.tabId === tabs.b).nodeId;
  await cmd({ type: 'edit', id: a, title: 'Chrome pin' });
  await cmd({ type: 'edit', id: b, title: 'Extension pin' });
  await worker.evaluate((id) => chrome.tabs.update(id, { pinned: true }), tabs.a);
  await page.getByRole('button', { name: 'Switch to pinned Chrome pin', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Extension pin', exact: true }).click({ button: 'right' });
  await page.getByRole('button', { name: 'Pin', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Switch to pinned Extension pin', exact: true }).waitFor();
  await worker.evaluate((ids) => chrome.tabs.remove(ids), [tabs.a, tabs.b]);
  for (const name of ['Chrome pin', 'Extension pin'])
    await page.getByRole('button', { name: `Open saved pinned ${name}`, exact: true }).waitFor();
  assert.equal(
    await page.getByLabel('Pinned tabs', { exact: true }).locator('[data-pinned-node-id]').count(),
    2,
  );
  await page.reload();
  for (const name of ['Chrome pin', 'Extension pin'])
    await page.getByRole('button', { name: `Open saved pinned ${name}`, exact: true }).waitFor();
  await page
    .getByRole('button', { name: 'Open saved pinned Extension pin', exact: true })
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Unpin', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.locator(`[data-node-id="${b}"]`).waitFor();
  s = await cmd({ type: 'read' });
  assert.ok(!s.bindings.some((x) => x.nodeId === b));
  assert.equal(s.nodes.find((n) => n.id === b).home.pinned, false);
  await page.getByRole('button', { name: 'Extension pin', exact: true }).click({ button: 'right' });
  await page.getByRole('button', { name: 'Pin', exact: true }).click();
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: 'Open saved pinned Extension pin', exact: true })
    .waitFor();
  await page.getByRole('button', { name: 'Open saved pinned Chrome pin', exact: true }).click();
  await page.getByRole('button', { name: 'Switch to pinned Chrome pin', exact: true }).waitFor();
  s = await cmd({ type: 'read' });
  const live = s.bindings.find((x) => x.nodeId === a);
  assert.equal((await worker.evaluate((id) => chrome.tabs.get(id), live.tabId)).pinned, true);
  await worker.evaluate((id) => chrome.tabs.update(id, { pinned: false }), live.tabId);
  await page.locator(`[data-node-id="${a}"]`).waitFor();
  s = await cmd({ type: 'read' });
  assert.equal(s.nodes.find((n) => n.id === a).home.pinned, false);
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.setViewportSize({ width: 320, height: 850 });
  await page.mouse.move(310, 800);
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, 'screenshots/saved-pinned-tabs.png'),
    animations: 'disabled',
  });
  await page
    .getByRole('button', { name: 'Open saved pinned Extension pin', exact: true })
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return !r.value.nodes.some((n) => n.id === id);
  }, b);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: Chrome/extension pin, two closed pinned tiles, reload persistence, saved unpin/repin without opening, pinned reopen, external unpin, explicit removal and narrow layout.',
  );
} finally {
  await context.close();
}
