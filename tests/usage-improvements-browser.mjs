import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const extension = path.join(root, '.output/chrome-mv3');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-usage-review-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 380, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const extensionId = new URL(worker.url()).host;
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs', { exact: true }).waitFor();
  const cmd = async (command) => {
    const result = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(result.ok, true, result.error);
    return result.value;
  };
  let s = await cmd({ type: 'create', kind: 'folder', parentId: 'inbox', title: 'Client Alpha' });
  const alpha = s.nodes.find((n) => n.title === 'Client Alpha').id;
  await cmd({ type: 'create', kind: 'folder', parentId: 'inbox', title: 'Client Beta' });
  await cmd({
    type: 'create',
    kind: 'tab',
    parentId: alpha,
    title: 'Project notes',
    url: 'https://example.test/notes',
  });
  assert.equal(await page.getByRole('button', { name: 'Select', exact: true }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Link', exact: true }).count(), 0);
  const alphaRow = page.locator(`[data-node-id="${alpha}"][data-tree-view="main"]`);
  await alphaRow.focus();
  await page.keyboard.press('Space');
  assert.ok(await page.getByLabel('Selection controls', { exact: true }).isVisible());
  await page.keyboard.press('Escape');
  // The bar collapses before it leaves the DOM.
  await page.getByLabel('Selection controls', { exact: true }).waitFor({ state: 'detached' });
  const notes = (await cmd({ type: 'read' })).nodes.find((node) => node.title === 'Project notes');
  await cmd({ type: 'pin', id: notes.id, pinned: true });
  await page.getByRole('button', { name: 'Open saved pinned Project notes', exact: true }).focus();
  await page.keyboard.press('Control+Space');
  assert.ok(
    await page
      .getByRole('checkbox', { name: 'Select pinned Project notes', exact: true })
      .isChecked(),
  );
  assert.ok(!(await cmd({ type: 'read' })).bindings.some((binding) => binding.nodeId === notes.id));
  await page.keyboard.press('Escape');
  // The bar collapses before it leaves the DOM.
  await page.getByLabel('Selection controls', { exact: true }).waitFor({ state: 'detached' });
  await page.evaluate(async (folderId) => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('nested-tabs-activity-v1');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction('intervals', 'readwrite');
    const end = Date.now(),
      start = end - 705000;
    tx.objectStore('intervals').put({
      id: 'today-total-fixture',
      visitId: 'today-total-fixture',
      day: new Date().toLocaleDateString('sv-SE'),
      start,
      end,
      timezone: 'Europe/Warsaw',
      tabId: -1,
      url: 'https://example.test/notes',
      title: 'Project notes',
      domain: 'example.test',
      workspace: 'Inbox',
      folder: 'Client Alpha',
      folderId,
    });
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, alpha);
  // A direct database write sends no change signal, so the footer waits for the 20 s poll.
  await page
    .getByLabel('Tracked today', { exact: true })
    .filter({ hasText: '0:11' })
    .waitFor({ timeout: 30000 });
  assert.ok(
    await page
      .getByRole('navigation', { name: 'Panel views' })
      .getByRole('button', { name: 'Auto group', exact: true })
      .isVisible(),
  );
  await page.getByRole('button', { name: 'Client Alpha', exact: true }).click({ button: 'right' });
  await page
    .getByLabel('Selected item', { exact: true })
    .getByRole('button', { name: 'New folder inside', exact: true })
    .click();
  assert.match(
    await page.getByRole('combobox', { name: 'Create in', exact: true }).textContent(),
    /Client Alpha/,
  );
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Inside Alpha');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(
    (await cmd({ type: 'read' })).nodes.find((n) => n.title === 'Inside Alpha').parentId,
    alpha,
  );

  // A selected folder must not silently become the global button's destination.
  await page.getByRole('button', { name: 'Folder', exact: true }).click();
  // The workspace itself: its name alone, no folder path.
  assert.equal(
    (await page.getByRole('combobox', { name: 'Create in', exact: true }).textContent()).trim(),
    'Inbox',
  );
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Root project');
  await page.getByRole('combobox', { name: 'Create in', exact: true }).click();
  await page.getByRole('option', { name: 'Inbox / Client Alpha', exact: true }).click();
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(
    (await cmd({ type: 'read' })).nodes.find((n) => n.title === 'Root project').parentId,
    alpha,
  );

  const scroll = page.getByTestId('tab-list-scroll');
  const box = await scroll.boundingBox();
  await scroll.click({ button: 'right', position: { x: box.width / 2, y: box.height - 20 } });
  await page.getByRole('button', { name: 'New folder at root', exact: true }).click();
  // The workspace itself: its name alone, no folder path.
  assert.equal(
    (await page.getByRole('combobox', { name: 'Create in', exact: true }).textContent()).trim(),
    'Inbox',
  );
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Client Beta');
  await page
    .getByRole('status')
    .filter({ hasText: 'A folder with this name already exists here.' })
    .waitFor();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();

  await page.getByRole('button', { name: 'Recent folders', exact: true }).click();
  await page.getByRole('combobox', { name: 'Working on', exact: true }).click();
  await page.getByRole('option', { name: /^Inbox \/ Client Alpha\s*\d/ }).click();
  await page.waitForFunction(
    async (id) =>
      (
        await chrome.runtime.sendMessage({
          channel: 'nested-tabs',
          command: { type: 'trackerRead', day: new Date().toLocaleDateString('sv-SE') },
        })
      ).value.settings.activeProjectId === id,
    alpha,
  );
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  await page.getByRole('button', { name: 'AI', exact: true }).click();
  assert.match(
    await page.getByRole('combobox', { name: 'Recap language', exact: true }).textContent(),
    /Українська/,
  );
  await page.getByRole('combobox', { name: 'Recap language', exact: true }).click();
  await page.getByRole('option', { name: 'Polski', exact: true }).click();
  await page.getByLabel('Gemini API key', { exact: true }).fill('test-placeholder-never-real');
  await page.evaluate(() => {
    chrome.permissions.request = async () => true;
  });
  await page.getByRole('button', { name: 'Save AI settings', exact: true }).click();
  await page.waitForFunction(
    async () => (await chrome.storage.local.get('nestedAI')).nestedAI?.recapLanguage === 'pl',
  );
  assert.equal(await page.evaluate(() => localStorage.getItem('nested-language') ?? 'en'), 'en');
  await page.getByRole('button', { name: 'Data', exact: true }).click();
  const controls = page.getByLabel('Full backup', { exact: true });
  assert.equal(
    await controls
      .getByRole('checkbox', { name: 'Include Gemini API key', exact: true })
      .isChecked(),
    false,
  );
  const downloaded = page.waitForEvent('download');
  await controls.getByRole('button', { name: 'Share diagnostics', exact: true }).click();
  const download = await downloaded;
  const diagnosticText = await readFile(await download.path(), 'utf8');
  assert.equal(JSON.parse(diagnosticText).kind, 'nested-tabs-diagnostics');
  for (const secret of [
    'test-placeholder-never-real',
    'Client Alpha',
    'example.test',
    'Project notes',
  ])
    assert.ok(!diagnosticText.includes(secret));
  await page.keyboard.press('Escape');

  s = await cmd({
    type: 'create',
    kind: 'tab',
    parentId: 'inbox',
    title: 'Review login home',
    url: 'https://accounts.google.com/signin?code_challenge=temporary',
  });
  const login = s.nodes.find((n) => n.title === 'Review login home').id;
  await page.getByRole('button', { name: 'Review login home', exact: true }).click();
  const loginMenu = page.getByRole('region', { name: 'Selected item', exact: true });
  await loginMenu.getByLabel('Address', { exact: true }).fill('https://example.test/app');
  await loginMenu.getByRole('button', { name: 'Save', exact: true }).click();
  await page.waitForFunction(
    async (id) =>
      (
        await chrome.runtime.sendMessage({ channel: 'nested-tabs', command: { type: 'read' } })
      ).value.nodes.find((n) => n.id === id).home.url === 'https://example.test/app',
    login,
  );
  await page.keyboard.press('Escape');

  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const dock = await page.getByLabel('Bottom menu', { exact: true }).boundingBox();
    assert.ok(dock.y > 600 && dock.y + dock.height <= 851);
    for (const name of ['Folder', 'Auto group', 'New tab']) {
      const button = await page.getByRole('button', { name, exact: true }).boundingBox();
      assert.ok(button.x >= 0 && button.x + button.width <= width, `${name} clipped at ${width}px`);
    }
    await page.screenshot({
      path: path.join(root, `screenshots/usage-bottom-${width}.png`),
      animations: 'disabled',
    });
    await page.getByRole('button', { name: 'Recent folders', exact: true }).click();
    const projectMenu = await page
      .getByRole('combobox', { name: 'Working on', exact: true })
      .boundingBox();
    assert.ok(projectMenu.x >= 0 && projectMenu.x + projectMenu.width <= width);
    await page.screenshot({
      path: path.join(root, `screenshots/project-timing-${width}.png`),
      animations: 'disabled',
    });
    await page.keyboard.press('Escape');
  }
  await page.getByRole('button', { name: 'Tracker', exact: true }).click();
  await page.getByRole('button', { name: 'Compact', exact: true }).click();
  assert.ok(await page.getByRole('combobox', { name: 'Working on', exact: true }).isVisible());
  assert.ok(await page.getByLabel('Bottom menu', { exact: true }).isVisible());
  assert.deepEqual(errors, []);
  console.log(
    'PASS: bottom dock at 240–380px, explicit folder destination, folder/empty-space context creation, duplicate-name warning, project selection, independent recap language, secret-free diagnostics, saved-home repair, and Tracker access.',
  );
} finally {
  await context.close();
}
