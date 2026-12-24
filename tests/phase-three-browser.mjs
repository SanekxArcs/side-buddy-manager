// Production UI, isolated profile, pregranted fixture permission, mocked Gemini transport.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
// Item-menu sections stay as the viewer left them, so open one only when it is closed.
const expandSection = async (page, name) => {
  const button = page
    .getByRole('region', { name: 'Selected item', exact: true })
    .getByRole('button', { name, exact: true });
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
};
const root = path.resolve(import.meta.dirname, '..');
const tmp = await makeTempDir('nested-phase-three-');
const extension = path.join(tmp, 'extension');
await cp(path.join(root, '.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
manifest.host_permissions = manifest.optional_host_permissions;
delete manifest.optional_host_permissions;
await writeFile(path.join(extension, 'manifest.json'), JSON.stringify(manifest));
const context = await chromium.launchPersistentContext(path.join(tmp, 'profile'), {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 900 },
});
try {
  context.setDefaultTimeout(15000);
  await context.route('https://**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<title>${new URL(route.request().url()).hostname}</title>Fixture`,
    }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host,
    page = await context.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const command = async (command) => {
    const result = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(result.ok, true, result.error);
    return result.value;
  };
  const node = (id, type, title, parentId, position = 0) => ({
    id,
    type,
    title,
    parentId,
    position,
    color: 'blue',
    nativeEnabled: false,
    closePolicy: 'ask',
    expanded: true,
    updatedAt: 1,
  });
  const nodes = [
    node('ux', 'workspace', 'UX project', null),
    node('private', 'workspace', 'Private project', null),
    node('folder', 'folder', 'Folder', 'ux'),
    node('target', 'folder', 'Target', 'ux', 1),
    { ...node('archived', 'folder', 'Archived child', 'folder', 1), archived: true },
    { ...node('archived-link', 'tab', 'Archived link', 'archived'), url: 'https://archived.test/' },
  ];
  for (let i = 0; i < 650; i++)
    nodes.push({
      ...node(`entry-${i}`, 'tab', `Entry ${i}`, i === 0 ? 'folder' : 'ux', i + 2),
      url: i === 0 ? 'https://route.test/one' : `https://library.test/${i}`,
    });
  const imported = await command({ type: 'import', text: JSON.stringify({ version: 1, nodes }) });
  const byTitle = (title) => imported.nodes.find((n) => n.title === title);
  const project = byTitle('UX project'),
    privateProject = byTitle('Private project'),
    folder = byTitle('Folder'),
    target = byTitle('Target'),
    first = byTitle('Entry 0'),
    last = byTitle('Entry 649');
  const row = (n) => page.locator(`[data-node-id="${n.id}"][data-tree-view="main"]`);
  const focused = async (n) =>
    page.waitForFunction((id) => document.activeElement?.getAttribute('data-node-id') === id, n.id);
  await command({ type: 'reveal', id: folder.id });
  await row(folder).focus();
  await page.keyboard.press('End');
  await focused(last);
  assert.ok(await page.locator('[data-windowed=true]').count());
  assert.ok((await page.locator('[data-node-id]').count()) < 150);
  await page.keyboard.press('Home');
  await focused(folder);
  await page.keyboard.press('ArrowRight');
  await focused(first);
  await page.keyboard.press('ArrowLeft');
  await focused(folder);
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(
    (id) =>
      document.querySelector(`[data-node-id="${id}"]`)?.getAttribute('aria-expanded') === 'false',
    folder.id,
  );
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(
    (id) =>
      document.querySelector(`[data-node-id="${id}"]`)?.getAttribute('aria-expanded') === 'true',
    folder.id,
  );
  await page.keyboard.press('Space');
  assert.equal(await row(folder).getByRole('checkbox').isChecked(), true);
  await page.keyboard.press('Space');
  assert.equal(await row(folder).getByRole('checkbox').count(), 0);
  await page.keyboard.press('Shift+F10');
  await page.getByRole('region', { name: 'Selected item', exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await focused(folder);
  assert.equal(await page.locator('[role=treeitem][tabindex="0"]').count(), 1);
  console.log(
    'PASS virtualized keyboard Home/End, arrows, expand/collapse, selection and context-menu focus restoration',
  );
  const archived = byTitle('Archived child'),
    archivedLink = byTitle('Archived link');
  await page.getByRole('button', { name: 'Toggle archive in Folder', exact: true }).click();
  await row(folder).focus();
  await page.keyboard.press('ArrowRight');
  await focused(first);
  await page.keyboard.press('ArrowDown');
  await focused(archived);
  assert.equal(await page.locator(':focus').getAttribute('data-tree-view'), `local:${folder.id}`);
  await page.keyboard.press('ArrowDown');
  await focused(archivedLink);
  await page.keyboard.press('ArrowLeft');
  await focused(archived);
  await page.getByRole('button', { name: 'Toggle folder archive', exact: true }).click();
  const contextRow = page.locator(`[data-archive-context-id="${folder.id}"]`);
  await contextRow.focus();
  await page.keyboard.press('ArrowRight');
  await focused(archived);
  assert.equal(await page.locator(':focus').getAttribute('data-tree-view'), 'global');
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(
    (id) =>
      document
        .querySelector(`[data-node-id="${id}"][data-tree-view="global"]`)
        ?.getAttribute('aria-expanded') === 'false',
    archived.id,
  );
  await page.keyboard.press('ArrowLeft');
  await focused(folder);
  assert.equal(await page.locator(':focus').getAttribute('data-tree-view'), 'global');
  await page.getByRole('button', { name: 'Toggle folder archive', exact: true }).click();
  await page.waitForFunction(
    () =>
      document
        .querySelector('[aria-label="Workspace folders and tabs"]')
        ?.getAttribute('tabindex') === '0',
  );
  // Closing the archive removes its rows from the tab order.
  await page.waitForFunction(() => !document.querySelector('[data-tree-view="global"]'));
  // The archive toggle sits between the tree and the add buttons: Tab moves on to New tab and
  // New folder, and Shift+Tab walks back through the toggle into the main tree.
  const focusedLabel = () =>
    page.locator(':focus').evaluate((el) => el.getAttribute('aria-label') ?? el.textContent.trim());
  await page.keyboard.press('Tab');
  assert.equal(await focusedLabel(), 'New tab');
  await page.keyboard.press('Tab');
  assert.equal(await focusedLabel(), 'New folder');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await focusedLabel(), 'New tab');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await focusedLabel(), 'Toggle folder archive');
  await page.keyboard.press('Shift+Tab');
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('data-tree-view') === 'main',
  );
  await command({ type: 'reveal', id: folder.id });
  await page.getByRole('button', { name: 'Toggle archive in Folder', exact: true }).click();
  console.log('PASS local/global archive keyboard navigation and parent breadcrumb focus');
  const routedTab = await worker.evaluate(
    async () => (await chrome.tabs.create({ url: 'https://route.test/live', active: false })).id,
  );
  await page.waitForFunction(
    async (id) => (await chrome.tabs.get(id)).url === 'https://route.test/live',
    routedTab,
  );
  const beforeRouting = await command({ type: 'reconcile' });
  const routedId = beforeRouting.bindings.find((b) => b.tabId === routedTab).nodeId;
  await command({ type: 'reveal', id: target.id });
  await row(target).getByRole('button', { name: 'Target', exact: true }).click({ button: 'right' });
  await expandSection(page, 'Auto-routing rules');
  await page.getByLabel('Routing pattern', { exact: true }).fill('route.test');
  await page.getByRole('button', { name: 'Add rule', exact: true }).click();
  await page.getByRole('heading', { name: 'Routing preview', exact: true }).waitFor();
  assert.equal(
    (await command({ type: 'read' })).nodes.find((n) => n.id === first.id).parentId,
    folder.id,
  );
  assert.equal((await command({ type: 'read' })).rules.length, 0, 'Preview must not install rules');
  await page.getByRole('button', { name: 'Confirm routing', exact: true }).click();
  await page.waitForFunction(
    async (id) =>
      (await chrome.runtime.sendMessage({ channel: 'nested-tabs', command: { type: 'read' } }))
        .value.rules.length === 1,
    target.id,
  );
  const afterRouting = await command({ type: 'read' });
  assert.equal(
    afterRouting.nodes.find((n) => n.id === first.id).parentId,
    folder.id,
    'Saved home stays protected',
  );
  assert.equal(afterRouting.nodes.find((n) => n.id === routedId).parentId, target.id);
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  await command({ type: 'closeRemove', id: routedId });
  console.log('PASS routing preview has no mutation until explicit confirmation');
  const tabs = await worker.evaluate(async () =>
    Promise.all(
      ['include.test', 'exclude.test', 'secret.test'].map(
        async (host) => (await chrome.tabs.create({ url: `https://${host}/`, active: false })).id,
      ),
    ),
  );
  await page.waitForFunction(
    async (ids) =>
      (await Promise.all(ids.map((id) => chrome.tabs.get(id)))).every(
        (tab) => tab.url?.startsWith('https://') && !tab.pendingUrl,
      ),
    tabs,
  );
  let s = await command({ type: 'reconcile' });
  for (const [index, tabId] of tabs.entries()) {
    const n = s.bindings.find((b) => b.tabId === tabId);
    await command({
      type: 'move',
      id: n.nodeId,
      parentId: index === 2 ? privateProject.id : project.id,
    });
    await command({
      type: 'edit',
      id: n.nodeId,
      title: ['Include webtab', 'Exclude webtab', 'Secret webtab'][index],
    });
  }
  await command({ type: 'reveal', id: target.id });
  await worker.evaluate(async (projectId) => {
    await chrome.storage.local.set({ nestedAI: { apiKey: 'test-fixture', model: 'fixture' } });
    globalThis.scopedRequests = [];
    globalThis.fetch = async (_url, options) => {
      const prompt = JSON.parse(options.body).contents[0].parts[0].text;
      const data = JSON.parse(prompt.slice(prompt.lastIndexOf('DATA:') + 5).trim());
      globalThis.scopedRequests.push(data);
      return new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: 'STOP',
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      groups: [
                        {
                          title: 'Scoped group',
                          folderId: null,
                          parentId: projectId,
                          tabIds: data.tabs.map((t) => t.id),
                          reason: 'Fixture',
                          rules: [],
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      );
    };
  }, project.id);
  await page.getByRole('button', { name: 'Auto group', exact: true }).click();
  assert.equal(
    (
      await page.getByRole('combobox', { name: 'AI grouping scope', exact: true }).textContent()
    ).trim(),
    project.title,
  );
  // Open tabs only first: the precise payload check below covers scope and exclusions.
  await page.getByRole('switch', { name: 'Include saved links in AI grouping' }).click();
  await page.getByText('Review titles and URLs before sending (', { exact: false }).click();
  await page.getByRole('checkbox', { name: 'Send tab Exclude webtab', exact: true }).uncheck();
  assert.equal(await worker.evaluate(() => globalThis.scopedRequests.length), 0);
  await page.getByRole('button', { name: 'Analyze tabs', exact: true }).click();
  await page.getByRole('button', { name: 'Apply selected groups', exact: true }).waitFor();
  const requests = await worker.evaluate(() => globalThis.scopedRequests);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].tabs.length, 1);
  assert.equal(requests[0].tabs[0].title, 'Include webtab');
  assert.doesNotMatch(
    JSON.stringify(requests),
    /exclude\.test|secret\.test|Private project|Secret webtab/,
  );
  // Saved links of the same workspace are sent too, still nothing from outside the scope.
  await page.getByRole('switch', { name: 'Include saved links in AI grouping' }).click();
  await page.getByRole('button', { name: 'Analyze tabs', exact: true }).click();
  await page.getByRole('button', { name: 'Apply selected groups', exact: true }).waitFor();
  const withSaved = (await worker.evaluate(() => globalThis.scopedRequests)).at(-1);
  assert.ok(withSaved.tabs.length > 1, 'Saved links are included');
  assert.ok(withSaved.tabs.some((t) => t.open === false));
  assert.doesNotMatch(
    JSON.stringify(withSaved),
    /exclude\.test|secret\.test|Private project|Secret webtab/,
  );
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  console.log(
    'PASS workspace scope, saved links and per-tab exclusions are enforced in actual mocked provider payload',
  );
  const palette = await context.newPage();
  await palette.goto(`chrome-extension://${id}/palette.html`);
  await palette.getByLabel('Find a workspace, folder or tab', { exact: true }).waitFor();
  await page.bringToFront();
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  await page.getByRole('combobox', { name: 'Language', exact: true }).click();
  await page.getByRole('option', { name: 'Українська', exact: true }).click();
  await page.getByRole('heading', { name: 'Налаштування', exact: true }).waitFor();
  await palette.getByLabel('Знайти простір, теку чи вкладку', { exact: true }).waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'uk');
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.screenshot({
    path: path.join(root, 'screenshots/phase-three-uk.png'),
    animations: 'disabled',
  });
  await page.getByRole('combobox', { name: 'Мова', exact: true }).click();
  await page.getByRole('option', { name: 'Polski', exact: true }).click();
  await page.getByRole('heading', { name: 'Ustawienia', exact: true }).waitFor();
  await palette.getByLabel('Znajdź obszar, folder lub kartę', { exact: true }).waitFor();
  await page.reload();
  await page.getByLabel('Foldery i karty obszaru', { exact: true }).waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'pl');
  await command({ type: 'reveal', id: folder.id });
  await row(folder).getByRole('button', { name: 'Folder', exact: true }).waitFor();
  await page.screenshot({
    path: path.join(root, 'screenshots/phase-three-pl.png'),
    animations: 'disabled',
  });
  assert.deepEqual(errors, []);
  console.log(
    'PASS UA/EN/PL switching, persisted preference, cross-document sync, unchanged user names and narrow layouts',
  );
} finally {
  await context.close();
}
