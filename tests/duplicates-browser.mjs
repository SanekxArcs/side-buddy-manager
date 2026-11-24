import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..');
const profile = await makeTempDir('nested-duplicates-');
const extension = path.join(root, '.output/chrome-mv3');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 900 },
});
let scanState;
try {
  context.setDefaultTimeout(15000);
  await context.route('https://**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<title>Duplicate fixture</title><form><input value="unsaved fixture"></form>',
    }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const extensionId = new URL(worker.url()).host,
    page = await context.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const command = async (command) => {
    const result = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(result.ok, true, result.error);
    return result.value;
  };
  const node = (id, type, title, parentId, url) => ({
    id,
    type,
    title,
    parentId,
    url,
    position: 0,
    color: 'blue',
    nativeEnabled: false,
    closePolicy: 'ask',
    expanded: true,
    updatedAt: 1,
  });
  const savedURL = 'https://saved.copies.test/home';
  const nodes = [
    node('workspace', 'workspace', 'Cleanup project', null),
    node('private', 'workspace', 'Other project', null),
    node('saved-keep', 'tab', 'Keeper saved', 'workspace', savedURL),
    {
      ...node(
        'saved-extra',
        'tab',
        'Detailed saved copy',
        'workspace',
        'https://saved.copies.test/away',
      ),
      notes: 'Preserve these notes',
      favorite: true,
      icon: '⭐',
      customTitle: 'Detailed saved copy',
      home: { url: savedURL, title: 'Original home', pinned: false, at: 123 },
    },
    node('other-copy', 'tab', 'Other project copy', 'private', savedURL),
  ];
  for (let i = 0; i < 25; i++)
    nodes.push(node(`page-${i}`, 'tab', `Paged copy ${i}`, 'workspace', 'https://paginated.test/'));
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 2; j++)
      nodes.push(
        node(
          `group-${i}-${j}`,
          'tab',
          `Group ${i} copy ${j}`,
          'workspace',
          `https://zz-group-${i}.test/`,
        ),
      );
  const imported = await command({ type: 'import', text: JSON.stringify({ version: 1, nodes }) });
  const find = (title) => imported.nodes.find((n) => n.title === title);
  const workspace = find('Cleanup project'),
    savedKeeper = find('Keeper saved'),
    savedExtra = find('Detailed saved copy'),
    otherCopy = find('Other project copy');
  const tabs = await worker.evaluate(async () => {
    const url = 'https://copies.test/page?account=one#section';
    const window = await chrome.windows.create({ url, focused: false });
    const pinned = await chrome.tabs.create({ url, pinned: true, active: false });
    const a = await chrome.tabs.create({ url, active: false });
    const b = await chrome.tabs.create({ url, active: false });
    const different = await chrome.tabs.create({
      url: url.replace('account=one', 'account=two'),
      active: false,
    });
    return {
      keeper: window.tabs[0].id,
      pinned: pinned.id,
      a: a.id,
      b: b.id,
      different: different.id,
    };
  });
  await page.waitForFunction(
    async (ids) =>
      (await Promise.all(ids.map((id) => chrome.tabs.get(id)))).every(
        (t) =>
          t.url?.startsWith('https://') &&
          !t.pendingUrl &&
          t.status === 'complete' &&
          t.title === 'Duplicate fixture',
      ),
    Object.values(tabs),
  );
  let s = await command({ type: 'reconcile' });
  const liveIds = Object.fromEntries(
    Object.entries(tabs).map(([key, id]) => [key, s.bindings.find((b) => b.tabId === id).nodeId]),
  );
  for (const id of Object.values(liveIds))
    await command({ type: 'move', id, parentId: workspace.id });
  await command({ type: 'reveal', id: workspace.id });
  // Duplicates live in the Auto grouping window, next to rules and AI grouping.
  await page.getByRole('button', { name: 'Auto group', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Duplicates', exact: true }).click();
  scanState = await command({ type: 'read' });
  await page.getByRole('button', { name: 'Scan duplicates', exact: true }).click();
  const manager = page.getByRole('region', { name: 'Duplicate manager', exact: true });
  const row = (id) => manager.locator(`[data-duplicate-id="${id}"]`);
  await row(liveIds.a).waitFor();
  assert.equal(
    (
      await page.getByRole('combobox', { name: 'Duplicate scope', exact: true }).textContent()
    ).trim(),
    'All workspaces',
  );
  assert.equal(await row(liveIds.keeper).getByRole('checkbox').isDisabled(), true);
  assert.equal(await row(liveIds.pinned).getByRole('checkbox').isDisabled(), true);
  assert.equal(await row(liveIds.different).count(), 0);
  // Plain extra copies are ticked right after the scan, open and saved alike.
  assert.equal(await row(liveIds.a).getByRole('checkbox').isChecked(), true);
  assert.equal(await row(liveIds.b).getByRole('checkbox').isChecked(), true);
  assert.equal(await row(otherCopy.id).count(), 1, 'All workspaces are scanned by default');
  await page.getByRole('button', { name: 'Untick all', exact: true }).click();
  assert.equal(await row(liveIds.a).getByRole('checkbox').isChecked(), false);
  // The whole copy is a click target, not only its checkbox.
  await row(liveIds.a).locator('p').first().click();
  assert.equal(await row(liveIds.a).getByRole('checkbox').isChecked(), true);
  await row(liveIds.b).getByRole('checkbox').check();
  assert.equal(
    (await command({ type: 'read' })).bindings.filter((b) =>
      Object.values(liveIds).includes(b.nodeId),
    ).length,
    5,
  );
  await page.getByRole('button', { name: 'Remove 2 copies…', exact: true }).click();
  await page.getByText('2 open tabs close.', { exact: false }).waitFor();
  assert.equal(
    (await command({ type: 'read' })).bindings.filter((b) =>
      Object.values(liveIds).includes(b.nodeId),
    ).length,
    5,
    'Review must not close native tabs',
  );
  await page.getByRole('button', { name: 'Confirm removal', exact: true }).click();
  await page.getByText('Closed: 2 · removed: 0', { exact: false }).waitFor();
  s = await command({ type: 'read' });
  for (const key of ['a', 'b']) {
    assert.equal(
      s.nodes.some((n) => n.id === liveIds[key]),
      false,
    );
    assert.ok(s.trash.some((t) => t.node.id === liveIds[key]));
  }
  for (const key of ['keeper', 'pinned', 'different'])
    assert.ok(s.bindings.some((b) => b.nodeId === liveIds[key]));
  console.log(
    'PASS exact-URL duplicate review across workspaces, active/pinned protection and close into Recently removed',
  );
  // Closing tabs keeps reporting Chrome changes for a moment; a review scanned before
  // they settle is correctly marked stale. Scan once two reconciles agree.
  for (let last = -1, settled = false; !settled; ) {
    const { revision } = await command({ type: 'reconcile' });
    settled = revision === last;
    last = revision;
    if (!settled) await page.waitForTimeout(300);
  }
  await page.getByRole('combobox', { name: 'Duplicate scope', exact: true }).click();
  await page.getByRole('option', { name: workspace.title, exact: true }).click();
  await page.getByRole('button', { name: 'Scan duplicates', exact: true }).click();
  await row(savedExtra.id).waitFor();
  assert.equal(await row(otherCopy.id).count(), 0, 'Other workspace is outside the chosen scope');
  await page.getByRole('button', { name: 'Untick all', exact: true }).click();
  // "Keep only this one" ticks the other copies; the last copy that stays cannot be ticked.
  await row(find('Group 0 copy 1').id)
    .getByRole('button', { name: 'Keep only this one', exact: true })
    .click();
  assert.equal(await row(find('Group 0 copy 0').id).getByRole('checkbox').isChecked(), true);
  assert.equal(await row(find('Group 0 copy 1').id).getByRole('checkbox').isDisabled(), true);
  await page.getByRole('button', { name: 'Untick all', exact: true }).click();
  const paged = manager.getByRole('region', {
    name: 'Duplicate address https://paginated.test/',
    exact: true,
  });
  assert.equal(await paged.locator('[data-duplicate-id]').count(), 20);
  await paged.getByRole('button', { name: 'Next copies', exact: true }).click();
  assert.equal(await paged.locator('[data-duplicate-id]').count(), 5);
  await paged.getByRole('checkbox').filter({ visible: true }).first().check();
  await paged.getByRole('button', { name: 'Previous copies', exact: true }).click();
  await page.getByRole('button', { name: 'Remove 1 copies…', exact: true }).click();
  assert.equal(
    await manager
      .getByRole('region', { name: 'Confirm duplicate cleanup', exact: true })
      .locator('p.font-medium')
      .count(),
    1,
  );
  await page.getByRole('button', { name: 'Back to selection', exact: true }).click();
  await page.getByRole('button', { name: 'Untick all', exact: true }).click();
  await page.getByRole('button', { name: 'Next groups', exact: true }).click();
  assert.ok((await manager.locator('[data-duplicate-id]').count()) > 0);
  await page.getByRole('button', { name: 'Previous groups', exact: true }).click();
  await row(savedExtra.id).getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Remove 1 copies…', exact: true }).click();
  await command({ type: 'edit', id: savedKeeper.id, notes: 'Changed after review' });
  await manager
    .getByRole('alert')
    .filter({ hasText: 'Duplicates changed since this review' })
    .waitFor();
  assert.equal(
    await page.getByRole('button', { name: 'Confirm removal', exact: true }).isDisabled(),
    true,
  );
  await page.getByRole('button', { name: 'Scan duplicates', exact: true }).click();
  await page.getByRole('button', { name: 'Untick all', exact: true }).click();
  await row(savedExtra.id).getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Remove 1 copies…', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm removal', exact: true }).click();
  await page.getByText('Closed: 0 · removed: 1', { exact: false }).waitFor();
  s = await command({ type: 'read' });
  assert.equal(
    s.nodes.some((n) => n.id === savedExtra.id),
    false,
  );
  assert.ok(s.nodes.some((n) => n.id === savedKeeper.id));
  assert.ok(s.nodes.some((n) => n.id === otherCopy.id));
  assert.equal(s.trash[0].node.notes, 'Preserve these notes');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  await page.getByRole('button', { name: 'Data', exact: true }).click();
  await page.getByRole('button', { name: 'Snapshots and recovery', exact: true }).click();
  // The newest entry is the saved copy; the closed tabs are listed after it.
  await page.getByRole('button', { name: 'Restore', exact: true }).first().click();
  await page.waitForFunction(
    async (id) =>
      (
        await chrome.runtime.sendMessage({ channel: 'nested-tabs', command: { type: 'read' } })
      ).value.nodes.some((n) => n.id === id),
    savedExtra.id,
  );
  s = await command({ type: 'read' });
  const restored = s.nodes.find((n) => n.id === savedExtra.id);
  assert.equal(restored.home.url, savedURL);
  assert.equal(restored.home.at, 123);
  assert.equal(restored.url, 'https://saved.copies.test/away');
  assert.equal(restored.notes, 'Preserve these notes');
  assert.equal(restored.icon, '⭐');
  assert.equal(restored.favorite, true);
  console.log(
    'PASS scoped saved cleanup, paginated review, stale-review protection and full metadata/home restoration from UI trash',
  );
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  await page.getByRole('button', { name: 'Appearance', exact: true }).click();
  await page.getByRole('combobox', { name: 'Language', exact: true }).click();
  await page.getByRole('option', { name: 'Українська', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Закрити', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Автогрупування', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Дублікати', exact: true }).click();
  await page.getByRole('button', { name: 'Шукати дублікати', exact: true }).click();
  await page
    .getByRole('region', { name: 'Менеджер дублікатів', exact: true })
    .getByRole('region', { name: `Повторна адреса ${savedURL}`, exact: true })
    .waitFor();
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, 'screenshots/duplicates-uk.png'),
    animations: 'disabled',
  });
  assert.deepEqual(errors, []);
  console.log('PASS Ukrainian duplicate manager and narrow layouts without runtime errors');
} catch (error) {
  const page = context.pages().find((p) => p.url().includes('/sidepanel.html'));
  if (page) {
    const latest = await page.evaluate(
      async () =>
        (await chrome.runtime.sendMessage({ channel: 'nested-tabs', command: { type: 'read' } }))
          .value,
    );
    if (scanState)
      for (const kind of ['nodes', 'bindings']) {
        const changed = scanState[kind].flatMap((before) => {
          const after = latest[kind].find((n) =>
            kind === 'nodes' ? n.id === before.id : n.nodeId === before.nodeId,
          );
          return JSON.stringify(before) === JSON.stringify(after) ? [] : [{ before, after }];
        });
        console.error('Changed fixture ' + kind, JSON.stringify(changed.slice(0, 8)));
      }
    console.error(await page.locator('body').innerText());
    console.error(
      await page.evaluate(async () => {
        const result = await chrome.runtime.sendMessage({
          channel: 'nested-tabs',
          command: { type: 'read' },
        });
        return { report: result.value?.lastDuplicateReport, error: result.value?.error };
      }),
    );
  }
  throw error;
} finally {
  await context.close();
}
