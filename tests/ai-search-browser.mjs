// Actual production JS in an isolated extension. Optional permissions are
// pregranted in this fixture manifest so native permission bubbles do not block headless CI.
// Gemini is replaced at the worker fetch boundary; no paid/live API key is used.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { cp, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..');
const tmp = await makeTempDir('nested-ai-search-');
const extension = path.join(tmp, 'extension');
await cp(path.join(root, '.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
assert.ok(manifest.optional_permissions.includes('bookmarks'));
assert.ok(
  manifest.optional_host_permissions.includes('https://generativelanguage.googleapis.com/*'),
);
manifest.permissions.push(...manifest.optional_permissions);
manifest.host_permissions = manifest.optional_host_permissions;
delete manifest.optional_permissions;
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
      body: '<title>Fixture page</title><h1>Fixture</h1>',
    }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const command = async (c) => {
    const r = await page.evaluate(
      (c) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command: c }),
      c,
    );
    if (!r.ok)
      console.error(
        'Fixture command failed:',
        { type: c.type, id: c.id },
        await page.evaluate(async () =>
          (await chrome.tabs.query({})).map((t) => ({
            id: t.id,
            url: t.url,
            pendingUrl: t.pendingUrl,
          })),
        ),
      );
    assert.equal(r.ok, true, r.error);
    return r.value;
  };
  let s = await command({ type: 'create', kind: 'workspace', title: 'AI client' });
  const ws = s.nodes.find((n) => n.title === 'AI client');
  s = await command({ type: 'create', kind: 'folder', title: 'Design', parentId: ws.id });
  const existing = s.nodes.find((n) => n.title === 'Design');
  const tabs = await worker.evaluate(async () => {
    const a = await chrome.tabs.create({ url: 'https://design.test/home', active: false });
    const w = await chrome.windows.create({ url: 'https://video.test/watch', focused: false });
    const c = await chrome.tabs.create({
      url: 'https://video.test/later',
      windowId: w.id,
      active: false,
    });
    const p = await chrome.tabs.create({
      url: 'https://pin.test/daily',
      pinned: true,
      active: false,
    });
    // A second copy of the active video page: AI grouping offers to close it.
    const d = await chrome.tabs.create({ url: 'https://video.test/watch', active: false });
    return { a: a.id, b: w.tabs[0].id, c: c.id, p: p.id, d: d.id };
  });
  await page.waitForFunction(
    async (id) => (await chrome.tabs.get(id)).url === 'https://design.test/home',
    tabs.a,
  );
  s = await command({ type: 'reconcile' });
  const node = Object.fromEntries(
    Object.entries(tabs).map(([k, v]) => [k, s.bindings.find((b) => b.tabId === v).nodeId]),
  );
  await command({
    type: 'edit',
    id: node.a,
    title: 'A very long saved tab title ' + 'LongUnbrokenTitle'.repeat(20),
  });
  await command({ type: 'savePlace', id: node.a });
  await worker.evaluate(async (tab) => {
    await chrome.tabs.update(tab, { url: 'https://design.test/work' });
  }, tabs.a);
  await worker.evaluate(
    ({ existing, workspace }) => {
      globalThis.aiFixture = { existing, workspace, calls: 0 };
      const original = globalThis.fetch;
      globalThis.fetch = async (url, options) => {
        if (!String(url).startsWith('https://generativelanguage.googleapis.com/'))
          return original(url, options);
        if (!String(url).includes(':generateContent'))
          return new Response(
            JSON.stringify({
              models: [
                {
                  name: 'models/gemini-3.8-flash',
                  displayName: 'Fixture Gemini',
                  supportedGenerationMethods: ['generateContent'],
                },
              ],
            }),
          );
        globalThis.aiFixture.calls++;
        const body = JSON.parse(options.body);
        const prompt = body.contents[0].parts[0].text;
        const data = JSON.parse(prompt.slice(prompt.lastIndexOf('DATA:') + 5).trim());
        let result;
        if (prompt.startsWith('Find up to'))
          result = { ids: data.filter((n) => n.url.includes('knowledge.test')).map((n) => n.id) };
        else
          result = {
            groups: [
              {
                title: 'Design',
                folderId: existing,
                parentId: workspace,
                tabIds: data.tabs.filter((t) => !t.url.includes('video.test')).map((t) => t.id),
                reason: 'Design and daily project tools. ' + 'LongUnbrokenExplanation'.repeat(15),
                rules: [],
              },
              {
                title: 'Video',
                folderId: null,
                parentId: workspace,
                tabIds: data.tabs.filter((t) => t.url.includes('video.test')).map((t) => t.id),
                reason: 'Video resources.',
                rules: prompt.includes('Return an empty rules')
                  ? []
                  : [{ kind: 'domain', pattern: 'video.test' }],
              },
            ],
          };
        return new Response(
          JSON.stringify({
            candidates: [
              { finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(result) }] } },
            ],
          }),
        );
      };
    },
    { existing: existing.id, workspace: ws.id },
  );
  await page.getByRole('button', { name: 'Auto group', exact: true }).click();
  await page.getByRole('button', { name: 'AI', exact: true }).click();
  await page.getByLabel('Gemini API key', { exact: true }).fill('test-only-key');
  await page.getByRole('button', { name: 'Load models', exact: true }).click();
  await page.getByText(/Loaded 1 available models/).waitFor();
  const modelSelect = page.getByRole('combobox', { name: 'Gemini model', exact: true });
  assert.match(await modelSelect.innerText(), /Gemini 3.5 Flash-Lite/);
  await modelSelect.click();
  await page.getByRole('option', { name: 'Fixture Gemini', exact: true }).click();
  await page.waitForFunction(
    async () => (await chrome.storage.local.get('nestedAI')).nestedAI?.model === 'gemini-3.8-flash',
  );
  await modelSelect.click();
  await page.getByRole('option', { name: 'Gemini 3.5 Flash-Lite', exact: true }).click();
  await page.waitForFunction(
    async () =>
      (await chrome.storage.local.get('nestedAI')).nestedAI?.model === 'gemini-3.5-flash-lite',
  );
  console.log('PASS compact model selector, Flash-Lite default and persisted model switching');

  await page.getByRole('button', { name: 'Group tabs', exact: true }).click();
  await page.getByRole('switch', { name: 'Create AI routing rules' }).click();
  const before = (await command({ type: 'read' })).nodes.map((n) => ({
    id: n.id,
    parent: n.parentId,
  }));
  await page.getByRole('combobox', { name: 'AI grouping scope', exact: true }).click();
  await page.getByRole('option', { name: 'All workspaces and windows', exact: true }).click();
  await page.getByRole('button', { name: 'Analyze tabs', exact: true }).click();
  await page.getByRole('button', { name: 'Apply selected groups', exact: true }).waitFor();
  assert.deepEqual(
    (await command({ type: 'read' })).nodes.map((n) => ({ id: n.id, parent: n.parentId })),
    before,
    'Generating a proposal must not move tabs',
  );
  const aiDialog = page.getByRole('dialog');
  await aiDialog.locator('section details > summary').first().click();
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const layout = await aiDialog.evaluate((el) => ({
      scroll: el.scrollWidth,
      width: el.clientWidth,
      rect: el.getBoundingClientRect().toJSON(),
      viewport: innerWidth,
      cssWidth: getComputedStyle(el).width,
      cssMax: getComputedStyle(el).maxWidth,
      cssTransform: getComputedStyle(el).transform,
      cssLeft: getComputedStyle(el).left,
    }));
    assert.ok(
      layout.scroll <= layout.width + 1,
      `AI dialog must not scroll horizontally at ${width}px`,
    );
    assert.ok(
      layout.rect.left >= 0 && layout.rect.right <= layout.viewport + 1,
      'Dialog stays inside the viewport',
    );
    const title = aiDialog
      .locator('details label span[title]')
      .filter({ hasText: 'A very long saved tab title' })
      .first();
    assert.ok(
      await title.evaluate(
        (el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === 'ellipsis',
      ),
      'Long tab titles are truncated with an ellipsis',
    );
  }
  await page.setViewportSize({ width: 320, height: 900 });
  console.log(
    'PASS expanded AI groups with long titles/reasons at 240–380px without horizontal overflow',
  );
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({ path: path.join(root, 'screenshots/ai-grouping-review-320.png') });
  await worker.evaluate(
    async (tab) => chrome.tabs.update(tab, { url: 'https://changed.test/new' }),
    tabs.c,
  );
  await command({ type: 'reconcile' });
  await page.getByText('Remove duplicates (1)', { exact: true }).waitFor();
  assert.equal(
    await page.getByRole('switch', { name: 'Remove duplicates (1)' }).getAttribute('aria-checked'),
    'true',
    'Duplicate cleanup is on by default',
  );
  await page.getByRole('button', { name: 'Apply selected groups', exact: true }).click();
  await page.getByText(/Moved 2 tabs.*Removed 1 duplicates/).waitFor();
  s = await command({ type: 'read' });
  assert.equal(s.lastAIReport.duplicates, 1);
  assert.equal(
    await worker.evaluate(async (id) => !!(await chrome.tabs.get(id).catch(() => null)), tabs.d),
    false,
    'The duplicate Chrome tab is closed',
  );
  assert.ok(
    s.trash.some((x) => x.node.id === node.d),
    'The duplicate entry is restorable',
  );
  assert.ok(
    s.bindings.some((b) => b.nodeId === node.b),
    'The kept copy stays open',
  );
  assert.equal(s.lastAIReport.skipped, 1);
  assert.equal(s.lastAIReport.rules, 1);
  const video = s.nodes.find((n) => n.title === 'Video');
  assert.ok(video);
  assert.equal(s.nodes.find((n) => n.id === node.a).parentId, existing.id);
  assert.equal(s.nodes.find((n) => n.id === node.b).parentId, video.id);
  assert.equal(s.nodes.find((n) => n.id === node.c).parentId, 'inbox');
  assert.equal(s.nodes.find((n) => n.id === node.a).home.url, 'https://design.test/home');
  assert.equal(s.bindings.find((b) => b.nodeId === node.p).pinned, true);
  assert.equal(s.bindings.find((b) => b.nodeId === node.p).groupId, -1);
  // Pinned tabs are never sent for grouping, so the pin stays where it was.
  assert.equal(s.nodes.find((n) => n.id === node.p).parentId, 'inbox');
  assert.equal(s.mappings.length, 2);
  console.log(
    'PASS AI settings, model discovery, review, stale-tab skip, duplicate cleanup, existing/new native groups, preserved homes/pins and opt-in rules',
  );
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await worker.evaluate(async () =>
    chrome.tabs.create({ url: 'https://video.test/next', active: false }),
  );
  s = await command({ type: 'reconcile' });
  assert.equal(s.nodes.find((n) => n.url === 'https://video.test/next').parentId, video.id);
  assert.equal(s.mappings.filter((m) => m.folderId === video.id).length, 2);
  await command({ type: 'undo' });
  s = await command({ type: 'read' });
  assert.equal(
    s.nodes.some((n) => n.title === 'Video'),
    false,
  );
  assert.equal(s.rules.length, 0);
  console.log('PASS generated routing rule across windows and AI organization undo');
  await page.getByRole('combobox', { name: 'Workspace', exact: true }).click();
  await page.getByRole('option', { name: 'AI client', exact: true }).click();
  s = await command({ type: 'create', kind: 'folder', title: 'Drop A', parentId: ws.id });
  const dropA = s.nodes.find((n) => n.title === 'Drop A');
  s = await command({ type: 'create', kind: 'folder', title: 'Drop B', parentId: ws.id });
  const dropB = s.nodes.find((n) => n.title === 'Drop B');
  s = await command({
    type: 'create',
    kind: 'tab',
    title: 'Drag whole row',
    url: 'https://drag.test/home',
    parentId: ws.id,
  });
  const dragged = s.nodes.find((n) => n.title === 'Drag whole row');
  const drag = async (source, target) => {
    const a = await source.boundingBox(),
      b = await target.boundingBox();
    assert.ok(a && b);
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 9, a.y + a.height / 2, { steps: 3 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 15 });
    await page.mouse.up();
    // dnd-kit retains its document click guard for 50 ms after a pointer drop.
    await page.waitForTimeout(80);
  };
  const targetA = page.getByRole('button', { name: 'Drop A', exact: true });
  await drag(page.getByRole('button', { name: 'Drag whole row', exact: true }), targetA);
  await page.waitForFunction(
    async ({ id, parent }) => {
      const r = await chrome.runtime.sendMessage({
        channel: 'nested-tabs',
        command: { type: 'read' },
      });
      return r.value.nodes.find((n) => n.id === id)?.parentId === parent;
    },
    { id: dragged.id, parent: dropA.id },
  );
  assert.equal(
    (await command({ type: 'read' })).bindings.some((b) => b.nodeId === dragged.id),
    false,
    'Dragging a saved tab title must not open it',
  );
  const icon = page.locator(`[data-node-id="${dragged.id}"] .tree-row > span.relative`);
  await drag(icon, page.getByRole('button', { name: 'Drop B', exact: true }));
  await page.waitForFunction(
    async ({ id, parent }) => {
      const r = await chrome.runtime.sendMessage({
        channel: 'nested-tabs',
        command: { type: 'read' },
      });
      return r.value.nodes.find((n) => n.id === id)?.parentId === parent;
    },
    { id: dragged.id, parent: dropB.id },
  );
  assert.equal(
    (await command({ type: 'read' })).bindings.some((b) => b.nodeId === dragged.id),
    false,
  );
  console.log('PASS dragging by tab title and favicon without opening a saved tab');
  const pin = page.locator(`[data-pinned-node-id="${node.p}"] button[data-drag-surface]`);
  await command({ type: 'move', id: node.p, parentId: ws.id });
  await pin.waitFor();
  await drag(pin, page.getByRole('button', { name: 'Drop A', exact: true }));
  await page.waitForFunction(
    async ({ id, parent }) => {
      const r = await chrome.runtime.sendMessage({
        channel: 'nested-tabs',
        command: { type: 'read' },
      });
      return r.value.nodes.find((n) => n.id === id)?.parentId === parent;
    },
    { id: node.p, parent: dropA.id },
  );
  assert.equal(
    (await command({ type: 'read' })).bindings.find((b) => b.nodeId === node.p).pinned,
    true,
  );
  console.log('PASS dragging the whole pinned tile while preserving Chrome pin state');
  const bookmark = await worker.evaluate(async () => {
    const roots = await chrome.bookmarks.getTree();
    const root = roots[0].children.find((n) => !n.unmodifiable);
    const folder = await chrome.bookmarks.create({ parentId: root.id, title: 'Research' });
    return chrome.bookmarks.create({
      parentId: folder.id,
      title: 'Knowledge library',
      url: 'https://knowledge.test/spec',
    });
  });
  await page.bringToFront();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Search everything · Alt+Shift+K', exact: true }).click();
  const search = page.getByRole('dialog');

  await search.getByRole('button', { name: 'Bookmarks', exact: true }).click();
  await search.getByLabel('Find a workspace, folder or tab').fill('knowldge');
  await search.getByRole('option').filter({ hasText: 'Knowledge library' }).waitFor();
  await search.getByLabel('Find a workspace, folder or tab').fill('reference manual');
  await search.getByRole('button', { name: 'Ask AI', exact: true }).click();
  await search.getByRole('option').filter({ hasText: 'Knowledge library' }).waitFor();
  await page.screenshot({ path: path.join(root, 'screenshots/ai-bookmark-search-320.png') });
  await search.getByRole('option').filter({ hasText: 'Knowledge library' }).click();
  await page.waitForFunction(async () =>
    (await chrome.tabs.query({})).some((t) => t.url === 'https://knowledge.test/spec'),
  );
  assert.equal(
    await worker.evaluate(async (id) => (await chrome.bookmarks.get(id))[0].title, bookmark.id),
    'Knowledge library',
  );
  assert.ok(!(await command({ type: 'export' })).includes('test-only-key'));
  console.log(
    'PASS bookmark access, typo-ranked compact global search, AI semantic search, bookmark opening and secret-free backup',
  );
  await page.getByRole('button', { name: 'Auto group', exact: true }).click();
  await page.getByRole('button', { name: 'AI', exact: true }).click();
  await page.getByRole('button', { name: 'Forget key', exact: true }).click();
  await page.getByRole('button', { name: 'Group tabs', exact: true }).click();
  await page.getByRole('combobox', { name: 'AI grouping scope', exact: true }).click();
  await page.getByRole('option', { name: 'All workspaces and windows', exact: true }).click();
  // Without a key the screen offers to add one instead of a button that can only fail.
  await page.getByRole('button', { name: 'Add Gemini key', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Analyze tabs', exact: true }).count(), 0);
  assert.deepEqual(errors, []);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  console.log('PASS missing-key feedback and compact 320px UI without runtime errors');
} catch (error) {
  console.error('AI/search browser failure:', error);
  const failedPage = context.pages().find((p) => p.url().includes('/sidepanel.html'));
  if (failedPage) {
    await failedPage.screenshot({ path: path.join(root, 'screenshots/ai-failure.png') });
    console.error(await failedPage.locator('body').innerText());
  }
  throw error;
} finally {
  await context.close();
  console.log(`Isolated AI/search profile: ${tmp}`);
}
