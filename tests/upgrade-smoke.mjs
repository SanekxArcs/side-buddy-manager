// Reproduce a new panel talking to a worker left running from an older build.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeTempDir } from './temp-dir.mjs';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const temp = await makeTempDir('nested-upgrade-');
const extension = path.join(temp, 'extension');
const source = path.join(project, '.output/chrome-mv3');
const buildVersion = JSON.parse(await readFile(path.join(project, 'package.json'), 'utf8')).version;
// The reloaded worker must speak the protocol of the build under test, whatever its number is.
const protocolSource = await readFile(path.join(project, 'shared/protocol.ts'), 'utf8');
const buildProtocol = Number(/export const PROTOCOL_VERSION = (\d+);/.exec(protocolSource)?.[1]);
assert.ok(Number.isInteger(buildProtocol), 'PROTOCOL_VERSION not found in shared/protocol.ts');
await cp(source, extension, { recursive: true });
await writeFile(
  path.join(extension, 'background.js'),
  process.argv.includes('--stalled')
    ? `chrome.runtime.onMessage.addListener(()=>true);`
    : process.argv.includes('--previous-build')
      ? `chrome.runtime.onMessage.addListener((message,sender,respond)=>{if(message.channel==='nested-tabs')respond(message.command.type==='handshake'?{ok:true,value:{version:${JSON.stringify(buildVersion)},protocol:26}}:{ok:false,error:'Invalid command: action: Invalid enum value'});});`
      : `chrome.runtime.onMessage.addListener((message,sender,respond)=>{if(message.channel==='nested-tabs')respond({ok:true,value:{version:1,nodes:[],bindings:[],mappings:[]}});});`,
);
// Match a real unpacked installation: Chrome requires Developer mode on reload.
await mkdir(path.join(temp, 'profile', 'Default'), { recursive: true });
await writeFile(
  path.join(temp, 'profile', 'Default', 'Preferences'),
  JSON.stringify({ extensions: { ui: { developer_mode: true } } }),
);
const context = await chromium.launchPersistentContext(path.join(temp, 'profile'), {
  channel: 'chromium',
  headless: true,
  timeout: 30000,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});
try {
  context.setDefaultTimeout(20000);
  const management = await context.newPage();
  await management.goto('chrome://extensions/');
  const developerToggle = management.locator('#devMode');
  await developerToggle.waitFor();
  if (!(await developerToggle.evaluate((element) => element.checked)))
    await developerToggle.click();
  await management.close();
  const oldWorker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(oldWorker.url()).host;
  await oldWorker.evaluate(() => {
    globalThis.oldWorkerLoaded = true;
  });
  // Replacing unpacked files leaves that worker running its old code.
  await writeFile(
    path.join(extension, 'background.js'),
    await readFile(path.join(source, 'background.js')),
  );
  const stopped = new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Old background did not stop after version mismatch')),
      20000,
    );
    oldWorker.once('close', () => {
      clearTimeout(timer);
      resolve();
    });
  });
  const initial = await context.newPage();
  await initial.goto(`chrome-extension://${id}/sidepanel.html`).catch(() => {});
  await stopped;
  const page = await context.newPage();
  // Chrome briefly unregisters the extension between stopping and reloading it.
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      await page.goto(`chrome-extension://${id}/sidepanel.html`);
      break;
    } catch (error) {
      if (attempt === 7 || !String(error).includes('ERR_BLOCKED_BY_CLIENT')) throw error;
      await new Promise((resolve) => setTimeout(resolve, Math.min(100 * 2 ** attempt, 1000)));
    }
  }
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const command = async (command) => {
    const result = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    assert.equal(result.ok, true, result.error);
    return result.value;
  };
  const hello = await command({ type: 'handshake' });
  assert.equal(hello.protocol, buildProtocol);
  const gridState = await command({
    type: 'pinGrid',
    id: 'inbox',
    columns: 4,
    rows: 2,
    keepAspect: false,
  });
  assert.equal(gridState.nodes.find((n) => n.id === 'inbox').pinGrid.keepAspect, false);
  assert.equal(
    hello.version,
    JSON.parse(await readFile(path.join(project, 'package.json'), 'utf8')).version,
  );
  assert.ok(
    await page.evaluate(
      async () => !!(await chrome.storage.local.get('backgroundUpgrade')).backgroundUpgrade,
    ),
    'Upgrade handshake must detect the stale worker',
  );
  const folders = await command({ type: 'create', kind: 'folder', title: 'Upgrade delete check' });
  const folder = folders.nodes.find((n) => n.title === 'Upgrade delete check');
  const deleted = await command({ type: 'bulk', ids: [folder.id], action: 'deleteFolders' });
  assert.equal(
    deleted.nodes.some((n) => n.id === folder.id),
    false,
  );
  const tab = await page.evaluate(() =>
    chrome.tabs.create({ url: 'https://example.com/?upgrade-smoke=1', active: false }),
  );
  const state = await command({ type: 'reconcile' });
  const nodeId = state.bindings.find((b) => b.tabId === tab.id).nodeId;
  await page.locator(`[data-node-id="${nodeId}"] .row-title`).click({ button: 'right' });
  await page.getByRole('button', { name: 'Pin', exact: true }).click();
  await page.locator(`[data-pinned-node-id="${nodeId}"]`).waitFor();
  assert.equal(await page.evaluate(async (id) => (await chrome.tabs.get(id)).pinned, tab.id), true);
  await page.getByRole('button', { name: 'Close item details', exact: true }).click();
  await page
    .locator(`[data-pinned-node-id="${nodeId}"] button[data-drag-surface]`)
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Save & close', exact: true }).click();
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return (
      r.value.nodes.find((n) => n.id === id)?.home?.pinned &&
      !r.value.bindings.some((b) => b.nodeId === id)
    );
  }, nodeId);
  await page
    .getByRole('button', { name: 'Close item details', exact: true })
    .waitFor({ state: 'hidden' });
  await page
    .locator(`[data-pinned-node-id="${nodeId}"] button[data-drag-surface]`)
    .click({ button: 'right' });
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.waitForFunction(async (id) => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'read' },
    });
    return !r.value.nodes.some((n) => n.id === id);
  }, nodeId);
  assert.equal(
    await page.evaluate(async (id) => {
      try {
        await chrome.tabs.get(id);
        return true;
      } catch {
        return false;
      }
    }, tab.id),
    false,
  );
  console.log(
    'PASS: reproduced stale background/new panel, detected mismatch, automatically reloaded, then verified real Pin and close/remove actions.',
  );
} finally {
  await context.close();
  console.log(`Upgrade test profile: ${temp}`);
}
