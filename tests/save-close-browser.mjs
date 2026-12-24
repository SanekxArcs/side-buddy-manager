import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..');
const extension = path.join(root, '.output/chrome-mv3');
const profile = await makeTempDir('nested-save-close-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 300, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Project page</title>' }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = await context.newPage();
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
  // Row actions take no width until their row is hovered, so point at the row first, as a mouse does.
  const rowAction = async (button) => {
    await button
      .locator('xpath=ancestor::*[contains(concat(" ", @class, " "), " tree-row ")][1]')
      .hover();
    await button.click();
  };
  const unsavableTab = await worker.evaluate(() =>
    chrome.tabs.create({ url: 'chrome://version/', active: false }),
  );
  const unsavableState = await cmd({ type: 'reconcile' });
  const unsavableNode = unsavableState.bindings.find(
    (binding) => binding.tabId === unsavableTab.id,
  ).nodeId;
  await cmd({ type: 'edit', id: unsavableNode, title: 'Unsavable tab' });
  // Pages that cannot be saved offer a plain close button instead of Save & close.
  assert.equal(
    await page.getByRole('button', { name: 'Save and close Unsavable tab', exact: true }).count(),
    0,
  );
  await rowAction(
    page.getByRole('button', { name: 'Close and remove Unsavable tab', exact: true }),
  );
  await page.waitForFunction(async (nodeId) => {
    const response = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return !response.value.nodes.some((node) => node.id === nodeId);
  }, unsavableNode);
  let s = await cmd({ type: 'create', kind: 'folder', title: 'Daily project' });
  const folder = s.nodes.find((n) => n.title === 'Daily project');
  s = await cmd({ type: 'create', kind: 'folder', title: 'Nested research', parentId: folder.id });
  const child = s.nodes.find((n) => n.title === 'Nested research');
  const tabs = await worker.evaluate(async () => {
    const a = await chrome.tabs.create({ url: 'https://project.test/a', active: false });
    const w = await chrome.windows.create({ url: 'https://project.test/b', focused: false });
    const p = await chrome.tabs.create({
      url: 'https://project.test/pin',
      pinned: true,
      active: false,
    });
    return { a: a.id, b: w.tabs[0].id, p: p.id };
  });
  s = await cmd({ type: 'reconcile' });
  const a = s.bindings.find((b) => b.tabId === tabs.a).nodeId;
  const b = s.bindings.find((b) => b.tabId === tabs.b).nodeId;
  const p = s.bindings.find((b) => b.tabId === tabs.p).nodeId;
  for (const [node, title, parent] of [
    [a, 'Design home', folder.id],
    [b, 'Research tab', child.id],
    [p, 'Pinned daily', folder.id],
  ]) {
    await cmd({ type: 'edit', id: node, title });
    await cmd({ type: 'move', id: node, parentId: parent });
  }
  await cmd({ type: 'native', id: folder.id, enabled: true });
  await page.bringToFront();
  await rowAction(page.getByRole('button', { name: 'Save and close Design home', exact: true }));
  await page.waitForFunction(async (node) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return (
      !r.value.bindings.some((b) => b.nodeId === node) &&
      !!r.value.nodes.find((n) => n.id === node)?.home
    );
  }, a);
  assert.equal(
    await worker.evaluate(async (id) => {
      try {
        await chrome.tabs.get(id);
        return true;
      } catch {
        return false;
      }
    }, tabs.a),
    false,
  );
  await page.locator(`[data-node-id="${a}"] .row-title`).click();
  await page.waitForFunction(async (node) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.bindings.some((b) => b.nodeId === node);
  }, a);
  s = await cmd({ type: 'read' });
  const live = s.bindings.find((b) => b.nodeId === a).tabId;
  await worker.evaluate(({ id }) => chrome.tabs.update(id, { url: 'https://project.test/away' }), {
    id: live,
  });
  await page
    .getByRole('button', { name: 'Switch to pinned Pinned daily', exact: true })
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Save & close', exact: true }).click();
  await page.waitForFunction(async (node) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return (
      !r.value.bindings.some((b) => b.nodeId === node) &&
      r.value.nodes.find((n) => n.id === node)?.home?.pinned
    );
  }, p);
  await page
    .getByRole('button', { name: 'Close item details', exact: true })
    .waitFor({ state: 'hidden' });
  await rowAction(
    page.getByRole('button', { name: 'Save and close folder Daily project', exact: true }),
  );
  await page.getByRole('button', { name: 'Open folder Daily project', exact: true }).waitFor();
  s = await cmd({ type: 'read' });
  for (const node of [a, b, p]) {
    assert.ok(s.nodes.find((n) => n.id === node)?.home);
    assert.ok(!s.bindings.some((b) => b.nodeId === node));
  }
  assert.equal(s.nodes.find((n) => n.id === a).home.url, 'https://project.test/a');
  assert.equal(s.nodes.find((n) => n.id === child.id).parentId, folder.id);
  await page.reload();
  await rowAction(page.getByRole('button', { name: 'Open folder Daily project', exact: true }));
  await page
    .getByRole('button', { name: 'Save and close folder Daily project', exact: true })
    .waitFor();
  s = await cmd({ type: 'read' });
  for (const node of [a, b, p]) assert.equal(s.bindings.filter((b) => b.nodeId === node).length, 1);
  assert.equal(s.bindings.find((b) => b.nodeId === p).pinned, true);
  await page.getByRole('button', { name: 'Daily project', exact: true }).click({ button: 'right' });
  // Everything is open already, so the menu has nothing to open.
  await page.getByRole('button', { name: 'New tab', exact: true }).first().waitFor();
  assert.equal(await page.getByRole('button', { name: /^Open all/ }).count(), 0);
  s = await cmd({ type: 'read' });
  for (const node of [a, b, p]) assert.equal(s.bindings.filter((b) => b.nodeId === node).length, 1);
  await page.keyboard.press('Escape');
  await page.locator('[data-slot=popover-content]').waitFor({ state: 'hidden' });
  await page.mouse.move(315, 800);
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.setViewportSize({ width: 320, height: 850 });
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, 'screenshots/save-close-actions.png'),
    animations: 'disabled',
  });
  console.log(
    'PASS: quick single/pinned save-close, nested cross-window group save-close, home protection, reload/reopen, restored pin, native mapping, no duplicate reopen and narrow layouts.',
  );
} finally {
  await context.close();
}
