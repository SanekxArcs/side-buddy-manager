import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3'),
  profile = await makeTempDir('nested-follow-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 760 },
});
try {
  context.setDefaultTimeout(15000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Follow active fixture</title>' }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')),
    id = new URL(worker.url()).host;
  const page = await context.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  assert.equal(await page.getByLabel('Search workspace', { exact: true }).count(), 0);
  const cmd = async (command) => {
    const r = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(r.ok, true, r.error);
    return r.value;
  };
  let s = await cmd({ type: 'create', kind: 'workspace', title: 'Client A' });
  const a = s.nodes.find((n) => n.title === 'Client A');
  s = await cmd({ type: 'create', kind: 'workspace', title: 'Client B' });
  const b = s.nodes.find((n) => n.title === 'Client B');
  s = await cmd({ type: 'create', kind: 'folder', title: 'Deep project', parentId: b.id });
  const folder = s.nodes.find((n) => n.title === 'Deep project');
  s = await cmd({ type: 'create', kind: 'folder', title: 'Nested folder', parentId: folder.id });
  const nested = s.nodes.find((n) => n.title === 'Nested folder');
  // Following into another workspace is opt-in; the panel stays put by default (below).
  await cmd({ type: 'preferences', followAcrossWorkspaces: true });
  const native = await worker.evaluate(async () => {
    const w = await chrome.windows.getLastFocused({ windowTypes: ['normal'] }),
      a = await chrome.tabs.create({ url: 'https://follow.test/a', windowId: w.id, active: false }),
      other = await chrome.windows.create({ url: 'about:blank', focused: false }),
      b = await chrome.tabs.create({
        url: 'https://follow.test/b',
        windowId: other.id,
        active: false,
      }),
      pins = [];
    for (let i = 0; i < 8; i++) {
      const t = await chrome.tabs.create({
        url: `https://pin.test/${i}`,
        windowId: other.id,
        active: false,
        pinned: true,
      });
      pins.push(t.id);
    }
    return { a: a.id, b: b.id, wa: w.id, wb: other.id, pins };
  });
  s = await cmd({ type: 'reconcile' });
  const na = s.bindings.find((t) => t.tabId === native.a).nodeId,
    nb = s.bindings.find((t) => t.tabId === native.b).nodeId;
  await cmd({ type: 'move', id: na, parentId: a.id });
  await cmd({ type: 'move', id: nb, parentId: nested.id });
  for (const pin of native.pins)
    await cmd({ type: 'move', id: s.bindings.find((t) => t.tabId === pin).nodeId, parentId: b.id });
  for (let i = 0; i < 45; i++)
    await cmd({
      type: 'create',
      kind: 'tab',
      parentId: nested.id,
      title: `Resource ${String(i).padStart(2, '0')}`,
      url: `https://resources.test/${i}`,
    });
  await cmd({ type: 'move', id: nb, parentId: nested.id });
  await cmd({ type: 'edit', id: folder.id, expanded: false });
  await cmd({ type: 'edit', id: nested.id, expanded: false });
  const activate = async (tab, window) =>
    worker.evaluate(
      async ({ tab, window }) => {
        // Headless Chrome reports both windows focused and may omit focus events.
        // Ensure a genuine native tab activation in each target window.
        if ((await chrome.tabs.get(tab)).active) {
          const other = (await chrome.tabs.query({ windowId: window })).find((t) => t.id !== tab);
          if (other) await chrome.tabs.update(other.id, { active: true });
        }
        await chrome.tabs.update(tab, { active: true });
        await chrome.windows.update(window, { focused: true });
      },
      { tab, window },
    );
  const located = async (node, workspace) => {
    await page.waitForFunction(
      ({ node, workspace }) =>
        document.querySelector('[aria-label="Workspace"]')?.textContent.includes(workspace) &&
        [...document.querySelectorAll('[data-node-id]')].some(
          (el) => el.dataset.nodeId === node && el.getAttribute('aria-selected') === 'true',
        ),
      { node, workspace },
    );
  };
  await activate(native.b, native.wb);
  await located(nb, 'Client B');
  await page.waitForFunction((id) => {
    const row = [...document.querySelectorAll('[data-node-id]')].find(
        (el) => el.dataset.nodeId === id,
      ),
      list = document.querySelector('[data-testid="tab-list-scroll"]');
    if (!row || !list) return false;
    const r = row.getBoundingClientRect(),
      b = list.getBoundingClientRect();
    return list.scrollTop > 0 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
  }, nb);
  s = await cmd({ type: 'read' });
  assert.equal(s.nodes.find((n) => n.id === nested.id).expanded, true);
  assert.equal(s.nodes.find((n) => n.id === folder.id).expanded, true);
  const pins = page.getByRole('region', { name: 'Pinned tabs', exact: true });
  const before = await pins.boundingBox();
  await page.getByTestId('tab-list-scroll').evaluate((el) => {
    el.scrollTop = 0;
  });
  const after = await pins.boundingBox();
  assert.equal(before.y, after.y);
  await page.getByTestId('tab-list-scroll').evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  assert.equal((await pins.boundingBox()).y, before.y);
  await activate(native.a, native.wa);
  await located(na, 'Client A');
  await activate(native.b, native.wb);
  await located(nb, 'Client B');
  await page.reload();
  await located(nb, 'Client B');
  await activate(native.pins[0], native.wb);
  await page.locator('[data-pinned-node-id] [aria-current="page"]').waitFor();
  assert.ok((await pins.boundingBox()).y > 0);
  // Tracker stays open as native activation changes the tracked tab.
  await page
    .getByRole('navigation', { name: 'Panel views' })
    .getByRole('button', { name: 'Tracker', exact: true })
    .evaluate((el) => el.click());
  await page.getByRole('region', { name: 'Activity tracker' }).waitFor();
  await activate(native.a, native.wa);
  await page.getByRole('region', { name: 'Activity tracker' }).waitFor();
  await page
    .getByRole('navigation', { name: 'Panel views' })
    .getByRole('button', { name: 'Tabs', exact: true })
    .evaluate((el) => el.click());
  await located(na, 'Client A');
  await activate(native.b, native.wb);
  await located(nb, 'Client B');
  await page.getByRole('button', { name: 'Search everything · Alt+Shift+K', exact: true }).click();
  await page.getByLabel('Find a workspace, folder or tab').fill('Resource 30');
  await page.getByRole('option').filter({ hasText: 'Resource 30' }).waitFor();
  await page.bringToFront();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  // Off: activating a tab saved in another workspace leaves the panel where it is, and a
  // reopened panel comes back to the workspace used last.
  await cmd({ type: 'preferences', followAcrossWorkspaces: false });
  await activate(native.a, native.wa);
  await page.waitForTimeout(800);
  const picker = () => page.locator('[aria-label="Workspace"]').textContent();
  assert.match(await picker(), /Client B/);
  await page.reload();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  await page.waitForTimeout(800);
  assert.match(await picker(), /Client B/);
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 760 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.setViewportSize({ width: 320, height: 760 });
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, 'screenshots/sticky-pins-follow-active.png'),
    animations: 'disabled',
  });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: sticky pins while long list scrolls, compact search, native activation across windows/workspaces, ancestor expansion and scrolling, initial panel follow, pinned highlight, Tracker preserved and narrow layouts.',
  );
} finally {
  await context.close();
}
