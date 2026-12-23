// Opening many tabs asks first; nested folders survive a browser restart; repeated folders
// merge back; tabs without a folder clear in one go. All through the panel, in real Chrome.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';

const extension = path.resolve(import.meta.dirname, '../.output/chrome-mv3');
const url = (name) => `https://example.com/?${name}`;
const profile = await makeTempDir('nested-tidy-');

async function start(...extra) {
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, ...extra],
    viewport: { width: 360, height: 900 },
  });
  context.setDefaultTimeout(12000);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const page = await context.newPage();
  await page.goto(`chrome-extension://${new URL(worker.url()).host}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const cmd = async (command) => {
    const r = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(r.ok, true, r.error);
    return r.value;
  };
  const until = async (test, message) => {
    for (let i = 0; i < 80; i++) {
      const s = await cmd({ type: 'read' });
      if (test(s)) return s;
      await page.waitForTimeout(100);
    }
    assert.fail(message);
  };
  return { context, worker, page, cmd, until };
}
const step = (text) => console.log('  ' + text);
const titled = (s, title) => s.nodes.filter((n) => n.type === 'folder' && n.title === title);

let b = await start();
try {
  const create = async (kind, title, parentId, more = {}) => {
    const s = await b.cmd({ type: 'create', kind, title, parentId, ...more });
    return s.nodes.findLast((n) => n.type === kind && n.title === title).id;
  };
  const parent = await create('folder', 'Parent', 'inbox');
  const many = await create('folder', 'Many', parent);
  for (let i = 0; i < 11; i++)
    await create('tab', `m${i}`, many, { url: `https://example.org/?m${i}` });

  // 11 saved tabs: the first click only asks; Cancel opens nothing.
  const openFolder = () =>
    b.page.getByRole('button', { name: 'Open group Many', exact: true }).click();
  await b.page.getByText('Many', { exact: true }).hover();
  await openFolder();
  const ask = b.page.getByRole('dialog', { name: 'Open 11 tabs at once?' });
  await ask.getByRole('button', { name: 'Cancel' }).click();
  await ask.waitFor({ state: 'hidden' });
  let s = await b.cmd({ type: 'read' });
  assert.equal(s.nodes.filter((n) => /\?m\d/.test(n.url ?? '')).length, 11);
  assert.equal(
    s.bindings.filter((x) => s.nodes.find((n) => n.id === x.nodeId)?.parentId === many).length,
    0,
    'Cancel opens nothing',
  );
  await b.page.getByText('Many', { exact: true }).hover();
  await openFolder();
  await ask.getByRole('button', { name: 'Open 11 tabs' }).click();
  await b.until(
    (s) =>
      s.bindings.filter((x) => s.nodes.find((n) => n.id === x.nodeId)?.parentId === many).length ===
      11,
    'all 11 open after the confirmation',
  );
  step('more than 10 tabs ask first: ok');
  await b.cmd({ type: 'saveCloseTree', id: many });

  // Two nested folders with Chrome groups, then Chrome quits and restores the session.
  for (const title of ['Alpha', 'Beta']) {
    const id = await create('folder', title, parent);
    for (const n of [1, 2]) await create('tab', `${title}${n}`, id, { url: url(title + n) });
    await b.cmd({ type: 'native', id, enabled: true });
    await b.cmd({ type: 'openTree', id });
  }
  const before = await b.until((s) => s.mappings.length === 2, 'both folders have groups');
  await b.page.waitForTimeout(4000); // Chrome writes its session file a few seconds later.
  await b.context.close();
  b = await start('--restore-last-session');
  s = await b.until((s) => s.mappings.length === 2, 'groups restored');
  for (const title of ['Alpha', 'Beta']) {
    assert.equal(titled(s, title).length, 1, `${title} is not repeated`);
    assert.equal(titled(s, title)[0].parentId, parent, `${title} stays in its folder`);
    for (const n of [1, 2]) {
      const was = before.nodes.find((x) => x.url === url(title + n));
      const now = s.nodes.filter((x) => x.url === url(title + n));
      assert.deepEqual(
        now.map((x) => [x.id, x.parentId]),
        [[was.id, was.parentId]],
      );
    }
  }
  step('nested folders after a restart: ok');

  // A Chrome group named like a folder kept elsewhere: what the old restart bug left.
  await b.worker.evaluate(
    async (urls) => {
      const ids = [];
      for (const u of urls) ids.push((await chrome.tabs.create({ url: u, active: false })).id);
      const groupId = await chrome.tabs.group({ tabIds: ids });
      await chrome.tabGroups.update(groupId, { title: 'Many' });
    },
    ['https://example.net/?x1', 'https://example.net/?x2'],
  );
  await b.until((s) => titled(s, 'Many').length === 2, 'the repeated folder shows up');
  await b.worker.evaluate(
    (u) => chrome.tabs.create({ url: u, active: false }),
    'https://example.net/?loose',
  );
  s = await b.until((s) => s.nodes.some((n) => n.url?.endsWith('?loose')), 'a loose tab');
  await b.page.getByRole('button', { name: 'Auto group', exact: true }).click();
  await b.page.getByRole('button', { name: 'Duplicates', exact: true }).click();
  const copies = b.page.getByRole('region', { name: 'Repeated folders' });
  await copies.getByText('Parent / Many').waitFor();
  if (process.env.SHOTS) await b.page.screenshot({ path: `${process.env.SHOTS}/copies.png` });
  await copies.getByRole('button', { name: 'Put folders back: 1' }).click();
  s = await b.until((s) => titled(s, 'Many').length === 1, 'merged');
  assert.equal(
    s.nodes.filter((n) => n.parentId === many && /\?x\d/.test(n.url ?? '')).length,
    2,
    'its tabs are in the original',
  );
  step('repeated folders: ok');

  await b.page.getByRole('button', { name: /^Active rules/ }).click();
  const clear = b.page.getByRole('region', { name: 'Clear tabs without a folder' });
  await clear.getByRole('button', { name: /^Clear \d+…/ }).click();
  if (process.env.SHOTS) await b.page.screenshot({ path: `${process.env.SHOTS}/loose.png` });
  await clear.getByRole('button', { name: /^Clear \d+$/ }).click();
  s = await b.until((s) => !s.nodes.some((n) => n.url?.endsWith('?loose')), 'cleared');
  assert.equal(s.nodes.filter((n) => n.url?.startsWith('https://example.org/?m')).length, 11);
  assert.equal(titled(s, 'Alpha').length, 1, 'folders stay');
  assert.ok(await b.page.isVisible('body'), 'the panel page itself stays open');
  step('tabs without a folder: ok');
  console.log('PASS: many tabs, nested restart, repeated folders and loose tabs.');
} finally {
  await b.context.close().catch(() => {});
}
