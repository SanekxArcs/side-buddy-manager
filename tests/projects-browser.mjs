import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import ts from 'typescript';
// Item-menu sections stay as the viewer left them, so open one only when it is closed.
const expandSection = async (page, name) => {
  const button = page
    .getByRole('region', { name: 'Selected item', exact: true })
    .getByRole('button', { name, exact: true });
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
};
const root = path.resolve(import.meta.dirname, '..');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-projects-'));
const extension = path.join(root, '.output/chrome-mv3');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://project.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<title>Current project page</title><h1>Project</h1>',
    }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const panel = await context.newPage();
  const errors = [];
  panel.on('pageerror', (e) => errors.push(e.message));
  await panel.goto(`chrome-extension://${id}/sidepanel.html`);
  await panel.getByLabel('Workspace folders and tabs').waitFor();
  const cmd = async (command) => {
    const r = await panel.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(r.ok, true, r.error);
    return r.value;
  };
  let s = await cmd({ type: 'create', kind: 'workspace', title: 'Acme client' });
  const ws = s.nodes.find((n) => n.title === 'Acme client');
  s = await cmd({ type: 'create', kind: 'folder', title: 'Dashboard', parentId: ws.id });
  const folder = s.nodes.find((n) => n.title === 'Dashboard');
  const web = await context.newPage();
  await web.goto('https://project.test/home');
  s = await cmd({ type: 'read' });
  const n = s.nodes.find((n) => n.url === 'https://project.test/home');
  await cmd({ type: 'move', id: n.id, parentId: folder.id });
  await panel.getByRole('combobox', { name: 'Workspace', exact: true }).click();
  await panel.getByRole('option', { name: 'Acme client', exact: true }).click();
  const row = () => panel.locator(`[data-node-id="${n.id}"]`);
  await row()
    .getByRole('button', { name: `${n.title}`, exact: true })
    .click({ button: 'right' });
  await expandSection(panel, 'Saved address');
  await panel.getByRole('button', { name: 'Save address', exact: true }).click();
  await expandSection(panel, 'Name & icon');
  const name = panel.getByLabel('Custom name');
  await name.fill('Client portal');
  await name.press('Enter');
  await panel.getByRole('button', { name: 'Close item details', exact: true }).click();
  await web.goto('https://project.test/elsewhere');
  await panel
    .getByRole('button', { name: 'Return to saved address Client portal', exact: true })
    .waitFor();
  await panel.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.nodes.find((n) => n.id === id)?.url.endsWith('/elsewhere');
  }, n.id);
  assert.equal(await row().getByRole('button', { name: 'Client portal', exact: true }).count(), 1);
  await row()
    .getByRole('button', { name: 'Return to saved address Client portal', exact: true })
    .click();
  await web.waitForURL('https://project.test/home');
  console.log('PASS home save, rename, navigation indicator and return');
  await row()
    .getByRole('button', { name: 'Client portal', exact: true })
    .click({ button: 'middle' });
  await panel.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.nodes.some(
      (n) => n.parentId === id && n.type === 'tab' && !n.home && n.autoRouteDisabled,
    );
  }, folder.id);
  s = await cmd({ type: 'read' });
  const copy = s.nodes.find((x) => x.parentId === folder.id && x.id !== n.id);
  assert.ok(copy);
  assert.equal(copy.home, undefined);
  await row().getByRole('button', { name: 'Save and close Client portal', exact: true }).click();
  await panel.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return (
      !r.value.bindings.some((b) => b.nodeId === id) &&
      r.value.nodes.some((n) => n.id === id && n.home)
    );
  }, n.id);
  console.log('PASS middle-click transient duplicate and protected close');
  await panel.getByRole('button', { name: 'Dashboard', exact: true }).click({ button: 'right' });
  await panel.getByRole('combobox', { name: 'Folder status', exact: true }).click();
  await panel.getByRole('option', { name: 'In progress', exact: true }).click();
  await panel.getByRole('switch', { name: 'Color follows status', exact: true }).waitFor();
  await expandSection(panel, 'Appearance');
  await panel.getByLabel('Custom icon', { exact: true }).fill('🎬');
  await panel.getByLabel('Custom icon', { exact: true }).press('Tab');
  await expandSection(panel, 'Auto-routing rules');
  await panel.getByLabel('Routing pattern', { exact: true }).fill('video.project.test');
  await panel.getByRole('button', { name: 'Add rule', exact: true }).click();
  await panel.getByRole('button', { name: 'Confirm routing', exact: true }).click();
  await panel.getByRole('button', { name: 'Close item details', exact: true }).click();
  s = await cmd({ type: 'read' });
  assert.equal(s.nodes.find((x) => x.id === folder.id).status, 'In progress');
  assert.equal(s.nodes.find((x) => x.id === folder.id).color, 'blue');
  assert.equal(s.nodes.find((x) => x.id === folder.id).icon, '🎬');
  // Open it from nowhere, as a new Chrome tab: Playwright's newPage makes the active project tab
  // its opener, and a tab opened from another one rightly lands beside it in Dashboard.
  const routedPage = context.waitForEvent('page');
  await worker.evaluate(() =>
    chrome.tabs.create({ url: 'https://project.test/video', active: true }),
  );
  const routed = await routedPage;
  await routed.waitForURL('https://project.test/video');
  await worker.evaluate(async () => {
    await chrome.tabs.create({ url: 'https://video.project.test/watch', active: false });
  });
  await panel.waitForFunction(async (folderId) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.nodes.some(
      (n) => n.url?.includes('video.project.test') && n.parentId === folderId,
    );
  }, folder.id);
  console.log('PASS status, custom icon, domain rule and new Chrome tab routing');
  // Auto-follow moved the panel to the newly active ordinary page in Inbox.
  await panel.waitForFunction(() =>
    document.querySelector('[aria-label="Workspace"]')?.textContent.includes('Inbox'),
  );
  await panel.bringToFront();
  await panel.getByRole('combobox', { name: 'Workspace', exact: true }).click();
  await panel.getByRole('option', { name: 'Acme client', exact: true }).click();

  await panel.locator(`[data-node-id="${n.id}"][data-tree-view="main"]`).focus();
  await panel.keyboard.press('Space');
  await panel.getByRole('checkbox', { name: 'Select Client portal', exact: true }).check();
  assert.equal(
    (await cmd({ type: 'read' })).bindings.some((b) => b.nodeId === n.id),
    false,
    'Selecting a saved tab must not open it',
  );
  await panel.getByRole('checkbox', { name: `Select ${copy.title}`, exact: true }).check();
  await panel.getByRole('combobox', { name: 'Move selected items to', exact: true }).click();
  await panel.getByRole('option', { name: 'Acme client · Workspace root', exact: true }).click();
  await panel.getByRole('button', { name: 'Move', exact: true }).click();
  await panel.waitForFunction(
    async (ids) => {
      const r = await chrome.runtime.sendMessage({
        channel: 'nested-tabs',
        command: { type: 'read' },
      });
      return ids
        .slice(0, 2)
        .every((id) => r.value.nodes.find((n) => n.id === id)?.parentId === ids[2]);
    },
    [n.id, copy.id, ws.id],
  );
  await panel.getByRole('button', { name: 'Clear selection', exact: true }).click();
  await panel.getByRole('button', { name: 'Workspace settings', exact: true }).click();
  await expandSection(panel, 'More');
  await panel.getByRole('button', { name: 'Snapshot', exact: true }).click();
  await panel.getByRole('button', { name: 'Close item details', exact: true }).click();
  await panel.getByRole('button', { name: 'General settings', exact: true }).click();
  await panel
    .getByRole('navigation', { name: 'Settings sections' })
    .getByRole('button', { name: 'Data', exact: true })
    .click();
  await panel.getByRole('button', { name: 'Snapshots and recovery', exact: true }).click();
  await panel.getByRole('button', { name: 'Restore copy', exact: true }).click();
  await panel.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  console.log('PASS bulk move and project snapshot copy');
  await cmd({ type: 'create', kind: 'folder', title: 'Client portal folder', parentId: ws.id });
  const palette = await context.newPage();
  palette.on('pageerror', (e) => errors.push(e.message));
  await palette.goto(`chrome-extension://${id}/palette.html`);
  await palette.getByLabel('Find a workspace, folder or tab').fill('Client portal');
  await palette.getByRole('option').first().waitFor();
  assert.match(await palette.getByRole('option').first().getAttribute('id'), /^search-folder:/);
  const englishResults = await palette
    .getByRole('option')
    .evaluateAll((els) => els.map((el) => el.id));
  await palette.getByLabel('Find a workspace, folder or tab').fill('СДШУТЕ ЗЩКЕФД');
  await palette.waitForFunction(
    (ids) =>
      JSON.stringify(Array.from(document.querySelectorAll('[role=option]'), (el) => el.id)) ===
      JSON.stringify(ids),
    englishResults,
  );
  assert.equal(
    await palette
      .getByRole('option')
      .first()
      .locator('span.font-semibold.text-primary')
      .first()
      .textContent(),
    'Client',
  );
  await palette.getByLabel('Find a workspace, folder or tab').fill('Client portal');
  console.log('PASS folder priority, Ukrainian keyboard layout and matching highlights in search');
  const resultIndex = await palette
    .getByRole('option')
    .evaluateAll((els, id) => els.findIndex((el) => el.id === `search-tab:${id}`), n.id);
  assert.ok(resultIndex >= 0);
  await palette.getByLabel('Find a workspace, folder or tab').focus();
  for (let step = 0; step < resultIndex; step++) await palette.keyboard.press('ArrowDown');
  await palette.keyboard.press('Enter');
  await panel.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.bindings.some((b) => b.nodeId === id);
  }, n.id);
  // Exercise the production iframe injector on an ordinary page, including resource isolation.
  // Web pages may embed the palette only through its dynamic (per-session) extension URL.
  const paletteUrl = await worker.evaluate(() => chrome.runtime.getURL('/palette.html'));
  const src = await readFile(path.join(root, 'core/page-palette.ts'), 'utf8');
  const js = ts
    .transpile(src, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext })
    .replace('export function', 'function');
  await routed.evaluate(
    ({ js, url, origin }) => {
      new Function(js + ';mountPalette(arguments[0], arguments[1]);')(url, origin);
    },
    { js, url: paletteUrl, origin: `chrome-extension://${id}` },
  );
  const frame = await new Promise((resolve, reject) => {
    const start = Date.now();
    const timer = setInterval(() => {
      const f = routed.frames().find((f) => f.url().endsWith('/palette.html'));
      if (f) {
        clearInterval(timer);
        resolve(f);
      } else if (Date.now() - start > 10000) {
        clearInterval(timer);
        reject(Error('Embedded palette missing'));
      }
    }, 100);
  });
  await frame.getByLabel('Find a workspace, folder or tab').fill('Dashboard');
  await frame.getByRole('option').first().waitFor();
  await routed.bringToFront();
  await frame.getByLabel('Find a workspace, folder or tab').focus();
  // Escape removes the focused iframe. Chromium can leave the key-up dispatch
  // pending on the destroyed frame; successful DOM dismissal is the completion signal.
  const dismissed = routed.waitForFunction(
    () => !document.getElementById('nested-tabs-command-palette'),
  );
  await Promise.race([routed.keyboard.press('Escape'), dismissed]);
  await dismissed;
  const revealPage = await context.newPage();
  await revealPage.goto(`chrome-extension://${id}/palette.html`);
  await revealPage.getByLabel('Find a workspace, folder or tab').fill('Dashboard');
  await revealPage.locator(`[id="search-folder:${folder.id}"]`).click();
  await panel.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return r.value.focusRequest?.id === id && r.value.nodes.find((n) => n.id === id)?.expanded;
  }, folder.id);
  assert.ok(
    (await worker.evaluate(() => chrome.commands.getAll())).some(
      (c) => c.name === 'search-projects' && c.shortcut,
    ),
  );
  await routed.setViewportSize({ width: 1000, height: 800 });
  const nextFrame = routed.waitForEvent('framenavigated', {
    predicate: (f) => f.url().endsWith('/palette.html'),
    timeout: 12000,
  });
  await routed.evaluate(
    ({ js, url, origin }) => {
      new Function(js + ';mountPalette(arguments[0], arguments[1]);')(url, origin);
    },
    { js, url: paletteUrl, origin: `chrome-extension://${id}` },
  );
  const visualFrame = await nextFrame;
  await visualFrame.getByLabel('Find a workspace, folder or tab').fill('Acme');
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await routed.screenshot({ path: path.join(root, 'screenshots/command-palette-dark.png') });
  console.log('PASS command palette search, open, embedded iframe and Escape');
  // Like the address bar: the start of a known site's name offers the site first, and a
  // pasted address opens on Enter.
  const go = await context.newPage();
  go.on('pageerror', (e) => errors.push(e.message));
  await go.setViewportSize({ width: 560, height: 450 });
  await go.goto(`chrome-extension://${id}/palette.html`);
  const goField = go.getByLabel('Find a workspace, folder or tab');
  await goField.fill('proj');
  const site = go.getByRole('option').first();
  await site.waitFor();
  assert.equal(await site.getAttribute('data-go'), 'site');
  assert.match(await site.innerText(), /project\.test/);
  await go.screenshot({ path: path.join(root, 'screenshots/command-palette-site.png') });
  await goField.fill('https://project.test/pasted?x=1');
  await go.locator('[data-go="address"]').waitFor();
  assert.equal(await go.getByRole('option').first().getAttribute('data-go'), 'address');
  await go.screenshot({ path: path.join(root, 'screenshots/command-palette-link.png') });
  await goField.press('Enter');
  // A tab the extension opens is not routed by the test, so ask Chrome what it holds.
  await assert.doesNotReject(
    panel.waitForFunction(async () =>
      (await chrome.tabs.query({})).some(
        (tab) => (tab.pendingUrl || tab.url) === 'https://project.test/pasted?x=1' && tab.active,
      ),
    ),
  );
  console.log('PASS search offers a known site and opens a pasted address');
  await panel.getByRole('combobox', { name: 'Workspace', exact: true }).click();
  await panel.getByRole('option', { name: 'Inbox', exact: true }).click();
  await panel.reload();
  await panel.getByRole('combobox', { name: 'Workspace', exact: true }).waitFor();
  assert.match(
    await panel.getByRole('combobox', { name: 'Workspace', exact: true }).innerText(),
    /Inbox/,
  );
  console.log('PASS remembered workspace after consuming a folder reveal');
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await panel.setViewportSize({ width: 300, height: 850 });
  await panel.screenshot({ path: path.join(root, 'screenshots/projects-dark-300.png') });
  assert.equal(
    await panel.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  assert.deepEqual(errors, []);
  console.log('PASS compact 300px layout without page errors');
} catch (error) {
  console.error('Project verification failure:', error);
  throw error;
} finally {
  await context.close();
  console.log(`Isolated projects profile: ${profile}`);
}
