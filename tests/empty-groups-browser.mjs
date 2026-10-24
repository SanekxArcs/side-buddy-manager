import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const extension = path.resolve('.output/chrome-mv3');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-empty-groups-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 360, height: 900 },
});
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  const cmd = async (command) => {
    const result = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(result.ok, true, result.error);
    return result.value;
  };
  await page.getByLabel('Workspace folders and tabs').waitFor();
  let batch = await cmd({ type: 'create', kind: 'folder', title: 'Claude batch 1' });
  const first = batch.nodes.find((n) => n.title === 'Claude batch 1');
  batch = await cmd({ type: 'create', kind: 'folder', title: 'Claude batch 2' });
  const second = batch.nodes.find((n) => n.title === 'Claude batch 2');
  await page
    .locator(`[data-node-id="${first.id}"]`)
    .getByRole('button', { name: first.title, exact: true })
    .click({ modifiers: ['Control'] });
  await page.getByRole('checkbox', { name: `Select ${second.title}`, exact: true }).check();
  await page.getByRole('button', { name: 'Delete selected', exact: true }).waitFor();
  await page.screenshot({
    path: 'screenshots/delete-selected-folders.png',
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Delete selected', exact: true }).click();
  await page.locator(`[data-node-id="${first.id}"]`).waitFor({ state: 'detached' });
  await page.locator(`[data-node-id="${second.id}"]`).waitFor({ state: 'detached' });
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Delete selected', exact: true }).count(), 0);
  let s = await cmd({ type: 'create', kind: 'folder', title: 'Empty folder' });
  const empty = s.nodes.find((n) => n.title === 'Empty folder');
  await page
    .locator(`[data-node-id="${empty.id}"]`)
    .getByRole('button', { name: 'Empty folder', exact: true })
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.locator(`[data-node-id="${empty.id}"]`).waitFor({ state: 'detached' });
  assert.equal(await page.getByRole('dialog').count(), 0);
  s = await cmd({ type: 'create', kind: 'folder', title: 'Saved folder' });
  const saved = s.nodes.find((n) => n.title === 'Saved folder');
  await cmd({
    type: 'create',
    kind: 'tab',
    title: 'Saved link',
    url: 'https://example.com',
    parentId: saved.id,
  });
  await page
    .locator(`[data-node-id="${saved.id}"]`)
    .getByRole('button', { name: 'Saved folder', exact: true })
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete & keep contents', exact: true }).waitFor();
  await page.screenshot({ path: 'screenshots/delete-populated-folder.png' });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  s = await cmd({ type: 'create', kind: 'folder', title: 'Empty with rule' });
  const ruled = s.nodes.find((n) => n.title === 'Empty with rule');
  const ruleId = await page.evaluate(() => crypto.randomUUID());
  await cmd({
    type: 'ruleUpsert',
    rule: {
      id: ruleId,
      folderId: ruled.id,
      kind: 'domain',
      pattern: 'unmatched.test',
      enabled: true,
      priority: 0,
    },
  });
  await page
    .locator(`[data-node-id="${ruled.id}"]`)
    .getByRole('button', { name: ruled.title, exact: true })
    .click({ modifiers: ['Control'] });
  assert.equal(
    await page.getByRole('button', { name: 'Delete selected', exact: true }).isEnabled(),
    true,
  );
  await page.getByRole('checkbox', { name: `Select ${saved.title}`, exact: true }).check();
  await page.getByRole('button', { name: 'Delete selected', exact: true }).click();
  await page.getByRole('heading', { name: 'Delete selected folders?', exact: true }).waitFor();
  await page.screenshot({
    path: 'screenshots/delete-selected-confirm.png',
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Delete & keep contents', exact: true }).click();
  await page.locator(`[data-node-id="${saved.id}"]`).waitFor({ state: 'detached' });
  await page.locator(`[data-node-id="${ruled.id}"]`).waitFor({ state: 'detached' });
  s = await cmd({ type: 'read' });
  assert.ok(s.nodes.some((n) => n.title === 'Saved link' && n.parentId === 'inbox' && n.home));
  assert.equal(
    s.rules.some((r) => r.id === ruleId),
    false,
  );
  await cmd({ type: 'edit', id: 'inbox', closePolicy: 'remove' });
  const tab = await worker.evaluate(async () => {
    const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
    const groupId = await chrome.tabs.group({ tabIds: [tab.id] });
    await chrome.tabGroups.update(groupId, { title: 'Claude' });
    return { id: tab.id, groupId };
  });
  s = await cmd({ type: 'reconcile' });
  const folder = s.mappings.find((m) => m.groupId === tab.groupId).folderId;
  await worker.evaluate((id) => chrome.tabs.remove(id), tab.id);
  s = await cmd({ type: 'reconcile' });
  assert.equal(
    s.nodes.some((n) => n.id === folder),
    false,
  );
  await page.locator(`[data-node-id="${folder}"]`).waitFor({ state: 'detached' });
  assert.ok(s.nodes.some((n) => n.title === 'Saved link'));
  console.log(
    'PASS: empty folder deletes in one click, populated folder confirms, closed native group cleans up.',
  );
} finally {
  await context.close();
}
