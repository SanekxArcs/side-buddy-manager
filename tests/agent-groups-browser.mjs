import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3');
const profile = await makeTempDir('nested-agent-groups-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 340, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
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
  // Two groups the way an agent leaves them, and one ordinary Chrome group.
  await worker.evaluate(async () => {
    const make = async (title, urls) => {
      const ids = [];
      for (const url of urls) ids.push((await chrome.tabs.create({ url, active: false })).id);
      const groupId = await chrome.tabs.group({ tabIds: ids });
      await chrome.tabGroups.update(groupId, { title });
    };
    await make('✅ Claude', ['https://example.com/?done=1', 'https://example.com/?done=2']);
    await make('⌛ Luma integration', ['https://example.com/?working']);
    await make('Research', ['https://example.com/?research']);
  });
  await cmd({ type: 'reconcile' });
  const tree = page.getByLabel('Workspace folders and tabs');
  const agents = page.getByRole('region', { name: 'Agent tab groups' });
  await agents.getByRole('button', { name: 'Toggle agent tab groups' }).waitFor();
  await tree.getByText('Research', { exact: true }).waitFor();
  assert.equal(await tree.getByText('✅ Claude', { exact: true }).count(), 0);
  assert.equal(await tree.getByText('⌛ Luma integration', { exact: true }).count(), 0);
  // Collapsed by default; the header counts the groups.
  assert.equal(await agents.getByText('✅ Claude', { exact: true }).count(), 0);
  assert.match(await agents.innerText(), /Agents\s*2/);
  await agents.getByRole('button', { name: 'Toggle agent tab groups' }).click();
  await agents.getByText('✅ Claude', { exact: true }).waitFor();
  await agents.getByText('⌛ Luma integration', { exact: true }).waitFor();
  if (process.env.SCREENSHOT) await page.screenshot({ path: process.env.SCREENSHOT });

  // The header × closes every agent tab; the ordinary group stays open.
  await agents.hover();
  await agents.getByRole('button', { name: 'Close agent tabs and clear the list' }).click();
  await agents.waitFor({ state: 'detached' });
  let s = await cmd({ type: 'read' });
  assert.equal(
    s.nodes.some((n) => /Claude|Luma/.test(n.title)),
    false,
  );
  // Chrome closes the tabs after the tree drops them, so give it a moment.
  let open = [];
  for (let i = 0; i < 50; i++) {
    open = await worker.evaluate(async () => (await chrome.tabs.query({})).map((t) => t.url));
    if (!open.some((url) => /done|working/.test(url))) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.equal(
    open.some((url) => /done|working/.test(url)),
    false,
  );
  assert.equal(
    open.some((url) => url.includes('research')),
    true,
  );
  assert.equal(s.trash.length, 3);

  // A group whose only tab the agent closes itself disappears without a click.
  const own = await worker.evaluate(async () => {
    const tab = await chrome.tabs.create({ url: 'https://example.com/?own', active: false });
    const groupId = await chrome.tabs.group({ tabIds: [tab.id] });
    await chrome.tabGroups.update(groupId, { title: '⌛ Own' });
    return tab.id;
  });
  await agents.getByText('⌛ Own', { exact: true }).waitFor();
  await worker.evaluate((id) => chrome.tabs.remove(id), own);
  await agents.waitFor({ state: 'detached' });

  // Removing the last saved link of a group takes the group away at once.
  const kept = await worker.evaluate(async () => {
    const tab = await chrome.tabs.create({ url: 'https://example.com/?kept', active: false });
    const groupId = await chrome.tabs.group({ tabIds: [tab.id] });
    await chrome.tabGroups.update(groupId, { title: '⌛ Kept' });
    return tab.id;
  });
  await agents.getByText('⌛ Kept', { exact: true }).waitFor();
  s = await cmd({ type: 'reconcile' });
  const keptId = s.bindings.find((b) => b.tabId === kept).nodeId;
  await cmd({ type: 'savePlace', id: keptId });
  await worker.evaluate((id) => chrome.tabs.remove(id), kept);
  await page.waitForTimeout(500);
  const row = page.locator(`[data-node-id="${keptId}"]`);
  await row.hover();
  await row.getByRole('button', { name: /^Remove/ }).click();
  await agents.waitFor({ state: 'detached' });

  // The timer setting is stored, and the sweep closes a group idle past it.
  await worker.evaluate(async () => {
    const tab = await chrome.tabs.create({ url: 'https://example.com/?late', active: false });
    const groupId = await chrome.tabs.group({ tabIds: [tab.id] });
    await chrome.tabGroups.update(groupId, { title: '✅ Late' });
  });
  await cmd({ type: 'reconcile' });
  await agents.waitFor();
  s = await cmd({ type: 'preferences', agentCloseAfterMinutes: 15 });
  assert.equal(s.agentCloseAfterMinutes, 15);
  assert.equal(
    s.nodes.some((n) => n.title === '✅ Late'),
    true,
  );
  assert.deepEqual(errors, []);
  console.log(
    'Agent groups: separate section, clear all, self-closing groups and timer setting passed.',
  );
} finally {
  await context.close();
}
