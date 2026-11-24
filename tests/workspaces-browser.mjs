import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3'),
  profile = await makeTempDir('nested-workspaces-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 860 },
});
try {
  context.setDefaultTimeout(15000);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')),
    id = new URL(worker.url()).host;
  const page = await context.newPage(),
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
  const picker = () => page.locator('[aria-label="Workspace"]').textContent();
  const settings = page.getByRole('dialog');
  const open = async () => {
    await page.getByRole('button', { name: 'General settings', exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Settings sections' })
      .getByRole('button', { name: 'Workspaces', exact: true })
      .click();
  };
  await open();
  const list = settings.getByRole('list', { name: 'Workspaces' });
  // Add two workspaces from settings.
  for (const name of ['Work', 'Side']) {
    await settings.getByLabel('Workspace name').first().fill(name);
    await settings.getByRole('button', { name: 'Add workspace' }).click();
    await list.getByText(name, { exact: true }).waitFor();
  }
  let s = await cmd({ type: 'read' });
  const work = s.nodes.find((n) => n.title === 'Work');
  await cmd({ type: 'create', kind: 'folder', title: 'Project', parentId: work.id });
  // Reorder: Side moves above Work.
  await settings.getByRole('button', { name: 'Move workspace Side up' }).click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-workspace-row]')]
      .map((r) => r.textContent)
      .join('|')
      .match(/Side.*Work/),
  );
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 860 });
    assert.ok(
      await settings.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      `no sideways scroll at ${width}px`,
    );
  }
  await page.setViewportSize({ width: 320, height: 860 });
  // Start workspace: the panel always opens in Work.
  await settings.getByLabel('Open the panel in').click();
  await page.getByRole('option', { name: 'Work', exact: true }).click();
  await page.waitForFunction(async () => {
    const r = await chrome.runtime.sendMessage({ channel: 'nested-tabs', command: { type: 'read' } });
    return !!r.value.startWorkspace;
  });
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({ path: path.join(root, 'screenshots/workspace-settings.png') });
  await page.keyboard.press('Escape');
  await page.reload();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  await page.waitForFunction(
    () => document.querySelector('[aria-label="Workspace"]')?.textContent.includes('Work'),
  );
  // Back to "last used": switch to Side, reopen, still Side.
  await cmd({ type: 'preferences', startWorkspace: '' });
  const side = (await cmd({ type: 'read' })).nodes.find((n) => n.title === 'Side');
  await open();
  await settings.getByRole('button', { name: 'Show workspace Side in the panel' }).click();
  await page.waitForFunction(
    () => document.querySelector('[aria-label="Workspace"]')?.textContent.includes('Side'),
  );
  await page.waitForFunction(
    async (id) =>
      (await chrome.runtime.sendMessage({ channel: 'nested-tabs', command: { type: 'read' } }))
        .value.activeWorkspace === id,
    side.id,
  );
  await page.reload();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  await page.waitForTimeout(600);
  assert.match(await picker(), /Side/);
  // Delete Work by merging it into Side.
  await open();
  await settings.getByRole('button', { name: 'Delete or merge workspace Work' }).click();
  await settings.getByLabel('Move its folders and tabs to').click();
  await page.getByRole('option', { name: 'Merge into Side' }).click();
  await settings.getByRole('button', { name: 'Merge and delete' }).click();
  await list.getByText('Work', { exact: true }).waitFor({ state: 'detached' });
  s = await cmd({ type: 'read' });
  assert.equal(s.nodes.find((n) => n.title === 'Project').parentId, side.id);
  // Keep a single workspace: everything merges into Inbox.
  await settings.getByRole('button', { name: /^Merge all into/ }).click();
  await settings.getByRole('button', { name: 'Merge 1 workspaces' }).click();
  await list.getByText('Side', { exact: true }).waitFor({ state: 'detached' });
  s = await cmd({ type: 'read' });
  assert.deepEqual(
    s.nodes.filter((n) => n.type === 'workspace').map((n) => n.id),
    ['inbox'],
  );
  assert.equal(s.nodes.find((n) => n.title === 'Project').parentId, 'inbox');
  await page.keyboard.press('Escape');
  assert.match(await picker(), /Inbox/);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: Workspaces settings add, reorder, start workspace, last used kept on reopen, merge one, merge all into Inbox, 240–380px.',
  );
} finally {
  await context.close();
}
