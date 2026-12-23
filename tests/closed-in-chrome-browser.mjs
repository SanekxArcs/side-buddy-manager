// Settings → Tabs closed in Chrome, in a real browser: single tabs, a whole window and a
// browser restart (with and without Chrome restoring the session), in both removal modes.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';

const extension = path.resolve(import.meta.dirname, '../.output/chrome-mv3');
// The back tabs get sites of their own: right after a start, a new tab on the site of a tab
// that did not come back is taken for that tab.
const HOSTS = { back1: 'example.org', back2: 'example.net' };
const url = (name) => `https://${HOSTS[name] ?? 'example.com'}/?${name}`;

async function start(profile, ...extra) {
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
  /** Waits for the background to notice on its own; nothing here asks it to reconcile. */
  const until = async (test, message) => {
    let s;
    for (let i = 0; i < 60; i++) {
      s = await cmd({ type: 'read' });
      if (test(s)) return s;
      await page.waitForTimeout(100);
    }
    assert.fail(message + ': ' + JSON.stringify(s.nodes.map((n) => n.url ?? n.title)));
  };
  return { context, worker, page, cmd, until };
}
const entry = (s, name) => s.nodes.find((n) => n.type === 'tab' && n.url === url(name));
const live = (s, name) => s.bindings.some((b) => b.nodeId === entry(s, name)?.id);

async function check(mode) {
  const profile = await makeTempDir(`nested-closed-${mode}-`);
  const step = (text) => console.log(`  [${mode}] ${text}`);
  let b = await start(profile);
  try {
    const open = async (...names) => {
      const ids = await b.worker.evaluate(async (urls) => {
        const out = [];
        for (const url of urls) out.push((await chrome.tabs.create({ url, active: false })).id);
        return out;
      }, names.map(url));
      await b.until((s) => names.every((n) => live(s, n)), 'tabs opened');
      return ids;
    };
    const close = (ids) => b.worker.evaluate((ids) => chrome.tabs.remove(ids), ids);

    // The setting is chosen the way a user does it.
    await b.page.getByRole('button', { name: 'General settings', exact: true }).click();
    await b.page
      .getByRole('navigation', { name: 'Settings sections' })
      .getByRole('button', { name: 'Behaviour', exact: true })
      .click();
    await b.page.getByRole('button', { name: /^Closing and cleanup/ }).click();
    await b.page.getByRole('combobox', { name: 'Tabs closed in Chrome' }).click();
    await b.page
      .getByRole('option', { name: mode === 'all' ? 'Remove always' : 'Remove, keep saved' })
      .click();
    await b.until((s) => s.closedInChrome === mode, 'setting stored');
    await b.page.keyboard.press('Escape');

    const [plain, saved, noted, pinned] = await open('plain', 'saved', 'noted', 'pinned');
    let s = await b.cmd({ type: 'read' });
    await b.cmd({ type: 'savePlace', id: entry(s, 'saved').id });
    await b.cmd({ type: 'edit', id: entry(s, 'noted').id, notes: 'Keep me' });
    await b.cmd({ type: 'pin', id: entry(s, 'pinned').id, pinned: true });
    await close([plain, saved, noted, pinned]);
    s = await b.until(
      (s) => !['plain', 'saved', 'noted', 'pinned'].some((n) => live(s, n)),
      'closed',
    );
    assert.equal(!!entry(s, 'plain'), false, 'a plain tab goes');
    assert.equal(!!entry(s, 'saved'), mode === 'unsaved', 'a saved link');
    assert.ok(entry(s, 'noted') && entry(s, 'pinned'), 'marked and pinned tabs stay');
    assert.ok(
      s.trash.some((x) => x.node.url === url('plain')),
      'it is in Recently removed',
    );
    step('single tabs: ok');

    // A whole window closed at once keeps its tabs as saved links.
    const windowId = await b.worker.evaluate(
      async (urls) => (await chrome.windows.create({ url: urls, focused: false })).id,
      [url('win1'), url('win2'), url('win3')],
    );
    await b.until((s) => ['win1', 'win2', 'win3'].every((n) => live(s, n)), 'window opened');
    await b.worker.evaluate((id) => chrome.windows.remove(id), windowId);
    s = await b.until((s) => !['win1', 'win2', 'win3'].some((n) => live(s, n)), 'window closed');
    for (const n of ['win1', 'win2', 'win3']) assert.ok(entry(s, n), `${n} stays`);
    step('whole window: ok');

    // Chrome quits and starts again without restoring: everything open becomes a saved link.
    s = await b.cmd({ type: 'create', kind: 'folder', title: 'Project' });
    const folder = s.nodes.find((n) => n.title === 'Project').id;
    await open('quit1', 'quit2', 'quit3');
    s = await b.cmd({ type: 'read' });
    await b.cmd({ type: 'move', id: entry(s, 'quit1').id, parentId: folder });
    await b.context.close();
    b = await start(profile);
    await b.page.waitForTimeout(1500);
    s = await b.cmd({ type: 'reconcile' });
    assert.equal(s.closedInChrome, mode, 'the setting survives');
    for (const n of ['quit1', 'quit2', 'quit3']) {
      assert.ok(entry(s, n), `${n} stays after a restart`);
      assert.equal(live(s, n), false, `${n} was not restored`);
    }
    assert.equal(entry(s, 'quit1').parentId, folder, 'in its folder');
    step('restart without session restore: ok');

    // The same with Chrome bringing the tabs back: they take their entries, no copies.
    await b.cmd({ type: 'open', id: entry(s, 'quit1').id });
    await open('back1', 'back2');
    // Chrome writes its session file a few seconds after a change.
    await b.page.waitForTimeout(4000);
    await b.context.close();
    b = await start(profile, '--restore-last-session');
    s = await b.until((s) => ['quit1', 'back1', 'back2'].every((n) => live(s, n)), 'restored');
    for (const n of ['quit1', 'back1', 'back2'])
      assert.equal(s.nodes.filter((x) => x.url === url(n)).length, 1, `one entry for ${n}`);
    assert.equal(entry(s, 'quit1').parentId, folder, 'restored into its folder');
    assert.ok(entry(s, 'quit2') && entry(s, 'win1'), 'saved links are still there');
    step('restart with session restore: ok');

    // After the restart the setting still works on a tab that lived through it.
    const tabId = s.bindings.find((x) => x.nodeId === entry(s, 'back1').id).tabId;
    await b.worker.evaluate((id) => chrome.tabs.remove(id), tabId);
    await b.until((s) => !entry(s, 'back1'), 'a tab closed after the restart goes');
    step('single tab after the restart: ok');
  } finally {
    await b.context.close().catch(() => {});
  }
}
const results = await Promise.allSettled(['unsaved', 'all'].map(check));
for (const r of results) if (r.status === 'rejected') console.error(r.reason);
if (results.some((r) => r.status === 'rejected')) process.exitCode = 1;
else console.log('PASS: Tabs closed in Chrome, both modes, window close and restarts.');
