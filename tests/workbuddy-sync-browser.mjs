// Built worker + sidepanel, isolated Chrome profile. Cloud replies are fixtures.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, cp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const live = process.env.WORK_BUDDY_LIVE_TEST === '1';
const liveEnv = live
  ? Object.fromEntries(
      (await readFile(new URL('../.env.workbuddy-sync', import.meta.url), 'utf8'))
        .split(/\r?\n/)
        .flatMap((line) => {
          const m = /^([A-Z_]+)=(.*)$/.exec(line);
          return m ? [[m[1], m[2].trim()]] : [];
        }),
    )
  : {};
const site = live ? liveEnv.WORK_BUDDY_SITE_URL : 'https://test.convex.site',
  deviceId = live ? 'verification-' + randomUUID() : 'test-pc',
  writeKey = live ? liveEnv.WORK_BUDDY_WRITE_KEY : 'w'.repeat(32);
const root = path.resolve(import.meta.dirname, '..'),
  tmp = await mkdtemp(path.join(tmpdir(), 'nested-workbuddy-')),
  extension = path.join(tmp, 'extension');
await cp(path.join(root, '.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
manifest.host_permissions = manifest.optional_host_permissions;
delete manifest.optional_host_permissions;
await writeFile(path.join(extension, 'manifest.json'), JSON.stringify(manifest));
const context = await chromium.launchPersistentContext(path.join(tmp, 'profile'), {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 360, height: 900 },
});
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')),
    id = new URL(worker.url()).host;
  const page = await context.newPage(),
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
  const bodies = [];
  if (!live)
    await context.route('https://test.convex.site/work-buddy/activity', async (route) => {
      const data = route.request().postDataJSON();
      bodies.push(data);
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ sourceId: data.sourceId, day: data.day, syncedAt: Date.now() }),
      });
    });
  let catalog = [],
    links = [];
  if (!live) {
    await context.route('https://test.convex.site/work-buddy/projects*', async (route) => {
      if (route.request().method() === 'PUT') {
        catalog = route.request().postDataJSON().projects;
        return route.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
      }
      const status = await command({ type: 'workBuddyStatus' });
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          deviceId,
          workProjects: [{ id: 'work', name: 'Work Buddy Project', archived: false }],
          browserProjects: catalog.map((p) => ({ ...p, sourceId: status.sourceId })),
          links,
          updatedAt: Date.now(),
        }),
      });
    });
    await context.route('https://test.convex.site/work-buddy/project-link', async (route) => {
      const body = route.request().postDataJSON();
      links = [
        {
          browserSourceId: body.browserSourceId,
          browserProjectId: body.browserProjectId,
          projectId: body.projectId,
          revision: body.expectedRevision + 1,
        },
      ];
      return route.fulfill({ contentType: 'application/json', body: '{"conflict":false}' });
    });
  }
  let library = await command({ type: 'create', kind: 'workspace', title: 'Sync verification' });
  const workspace = library.nodes.find((n) => n.title === 'Sync verification');
  library = await command({
    type: 'create',
    kind: 'folder',
    title: 'Research link test',
    parentId: workspace.id,
  });
  const folder = library.nodes.find((n) => n.title === 'Research link test');
  assert.equal((await command({ type: 'workBuddyStatus' })).enabled, false);
  await page
    .getByRole('navigation', { name: 'Panel views' })
    .getByRole('button', { name: 'Tracker', exact: true })
    .click();
  await page.getByRole('region', { name: 'Activity tracker' }).waitFor();
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  // Tracker options link to the separate Work Buddy settings section.
  await page.getByRole('button', { name: 'Work Buddy', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('heading', { name: 'Work Buddy', exact: true })
    .waitFor();
  await page.getByRole('region', { name: 'Work Buddy connection' }).waitFor();
  await page.getByRole('region', { name: 'Work Buddy on this PC' }).waitFor();
  await page.getByRole('region', { name: 'Cloud sync' }).waitFor();
  const connection = Buffer.from(
    'WORK_BUDDY_SITE_URL=' +
      site +
      '\nWORK_BUDDY_SOURCE_ID=' +
      deviceId +
      '\nWORK_BUDDY_WRITE_KEY=' +
      writeKey,
  );
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import Work Buddy connection', exact: true }).click();
  await (
    await chooser
  ).setFiles({ name: '.env.workbuddy-sync', mimeType: 'text/plain', buffer: connection });
  await page.getByRole('button', { name: 'Connect and allow server access', exact: true }).click();
  await page.getByText(deviceId, { exact: false }).waitFor();
  const status = await command({ type: 'workBuddyStatus' });
  assert.equal(status.enabled, true);
  assert.ok(!JSON.stringify(status).includes('w'.repeat(32)));
  if (live) {
    const response = await fetch(site + '/work-buddy/projects', {
      method: 'PUT',
      headers: { Authorization: 'Bearer ' + writeKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId,
        sourceId: 'verification-work-' + deviceId,
        kind: 'desktop',
        capturedAt: Date.now(),
        projects: [{ id: 'work', name: 'Work Buddy Project', archived: false }],
      }),
    });
    assert.equal(response.status, 200);
  }
  await page.getByText('Shared project links', { exact: true }).click();
  await page.getByRole('button', { name: 'Refresh projects', exact: true }).click();
  await page.getByRole('combobox', { name: 'Work Buddy project', exact: true }).first().click();
  await page.getByRole('option', { name: 'Work Buddy Project', exact: true }).click();
  await page.waitForFunction(async () => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'workBuddyProjects', refresh: false },
    });
    return r.value.links.some((l) => l.projectId === 'work');
  });
  const shared = await command({ type: 'workBuddyProjects' });
  assert.equal(shared.links[0].browserProjectId, folder.id);
  const day = await page.evaluate(async () => {
    const d = new Date(),
      day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('nested-tabs-activity-v1');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('intervals', 'readwrite');
      tx.objectStore('intervals').put({
        id: '7e8c0022-b616-4594-ae70-23e1a47da248:' + day,
        visitId: 'sync-test',
        day,
        start: Date.now() - 5000,
        end: Date.now() - 2000,
        timezone: 'Europe/Warsaw',
        tabId: 1,
        url: 'https://docs.test/client?token=remove#private',
        domain: 'docs.test',
        title: 'Client docs',
        workspace: 'Client',
        folder: 'Research',
        project: 'Work Buddy',
        projectId: 'project',
      });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return day;
  });
  const syncResult = await command({ type: 'workBuddySync' });
  assert.equal(syncResult.error, null, syncResult.error);
  if (live) {
    const response = await fetch(`${site}/work-buddy/activity?deviceId=${deviceId}&day=${day}`, {
      headers: { Authorization: `Bearer ${liveEnv.WORK_BUDDY_READ_KEY}` },
    });
    assert.equal(response.status, 200);
    const data = await response.json();
    bodies.push(data.sources.find((source) => source.data.sourceId === status.sourceId).data);
  }
  assert.ok(bodies.length > 0);
  const sent = bodies.at(-1);
  assert.equal(sent.deviceId, deviceId);
  assert.equal(sent.records[0].url, 'https://docs.test/client');
  assert.equal(sent.records[0].projectName, 'Work Buddy');
  await command({ type: 'trackerDeleteDay', day });
  if (live) {
    const response = await fetch(`${site}/work-buddy/activity?deviceId=${deviceId}&day=${day}`, {
      headers: { Authorization: `Bearer ${liveEnv.WORK_BUDDY_READ_KEY}` },
    });
    const data = await response.json();
    assert.deepEqual(
      data.sources.find((source) => source.data.sourceId === status.sourceId).data.records,
      [],
    );
  } else {
    const last = bodies.at(-1);
    assert.deepEqual(last.records, []);
  }
  await command({
    type: 'workBuddyProjectLink',
    link: {
      browserProjectId: folder.id,
      projectId: null,
      expectedRevision: shared.links[0].revision,
    },
  });
  if (live)
    for (const [sourceId, kind] of [
      ['verification-work-' + deviceId, 'desktop'],
      [status.sourceId, 'browser'],
    ])
      await fetch(site + '/work-buddy/projects', {
        method: 'PUT',
        headers: { Authorization: 'Bearer ' + writeKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, sourceId, kind, capturedAt: Date.now(), projects: [] }),
      });
  const region = page.getByRole('region', { name: 'Work Buddy connection' });
  await region.scrollIntoViewIfNeeded();
  await mkdir(path.join(root, '.artifacts', 'workbuddy'), { recursive: true });
  await page.screenshot({ path: path.join(root, '.artifacts', 'workbuddy', 'connection-360.png') });
  assert.equal(await region.evaluate((el) => el.scrollWidth > el.clientWidth), false);
  assert.deepEqual(errors, []);
  console.log(
    'Work Buddy browser sync UI, connection import, clean upload, and deletion passed (isolated profile; ' +
      (live ? 'LIVE Convex' : 'cloud fixture') +
      ').',
  );
} finally {
  await context.close();
}
