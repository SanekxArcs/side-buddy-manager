import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';
const root = path.resolve(import.meta.dirname, '..');
const extension = path.join(root, '.output/chrome-mv3');
const profile = await makeTempDir('nested-full-backup-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  acceptDownloads: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 320, height: 900 },
});
let restarted;
try {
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
  let state = await command({ type: 'create', kind: 'workspace', title: 'Full backup project' });
  const workspace = state.nodes.find((n) => n.title === 'Full backup project').id;
  state = await command({
    type: 'create',
    kind: 'folder',
    parentId: workspace,
    title: 'Backup folder',
  });
  const folder = state.nodes.find((n) => n.title === 'Backup folder').id;
  state = await command({
    type: 'create',
    kind: 'tab',
    parentId: folder,
    title: 'Saved fixture',
    url: 'https://example.com/backup?full=yes#part',
  });
  const saved = state.nodes.find((n) => n.title === 'Saved fixture').id;
  await command({ type: 'edit', id: saved, notes: 'Повні нотатки 🙂', icon: '⭐', favorite: true });
  await command({ type: 'snapshot', id: folder, title: 'Folder snapshot fixture' });
  state = await command({
    type: 'create',
    kind: 'tab',
    parentId: folder,
    title: 'Trash fixture',
    url: 'https://example.com/deleted',
  });
  await command({
    type: 'forgetPlace',
    id: state.nodes.find((n) => n.title === 'Trash fixture').id,
  });
  await command({ type: 'trackerRead', day: '2026-10-21' });
  await page.evaluate(
    async ({ workspace, folder }) => {
      localStorage.setItem('nested-theme', 'beige');
      localStorage.setItem('nested-workspace', workspace);
      localStorage.setItem('nested-tracker-day', '2026-10-21');
      localStorage.setItem('nested-archive-expanded', JSON.stringify({ [folder]: true }));
      await chrome.storage.local.set({
        nestedAI: { apiKey: 'test-only-key-never-real', model: 'fixture-model' },
        nestedAIModels: [{ id: 'fixture-model', name: 'Fixture model' }],
      });
      const db = await new Promise((resolve, reject) => {
        const r = indexedDB.open('nested-tabs-activity-v1');
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      const tx = db.transaction(['intervals', 'summaries', 'meta'], 'readwrite');
      tx.objectStore('intervals').put({
        id: 'fixture-interval',
        visitId: 'visit',
        tabId: 777,
        day: '2026-10-21',
        start: 1000,
        end: 3000,
        timezone: 'Europe/Warsaw',
        url: 'https://example.com/time?all=yes#part',
        title: 'Tracked fixture',
        domain: 'example.com',
        workspace: 'Full backup project',
        folder: 'Backup folder',
      });
      tx.objectStore('summaries').put({
        day: '2026-10-21',
        generatedAt: 4000,
        model: 'fixture-model',
        summary: 'Підсумок 🙂',
        highlights: ['Повно'],
        suggestions: ['Далі'],
      });
      tx.objectStore('meta').put({
        id: 'state',
        cursor: null,
        status: 'Paused',
        settings: {
          enabled: false,
          idleSeconds: 60,
          urlMode: 'full',
          retentionDays: 0,
          excludedDomains: ['private.example'],
          privacyReviewed: true,
        },
        rules: [
          {
            id: 'time-rule',
            name: 'Fixture time',
            kind: 'domain',
            pattern: 'example.com',
            enabled: true,
          },
        ],
      });
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    { workspace, folder },
  );
  await page.reload();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const currentNative = await page.evaluate(async () =>
    (await chrome.tabs.query({})).map((t) => t.id),
  );
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  await page.getByRole('button', { name: 'Data', exact: true }).click();
  const controls = page.getByLabel('Full backup', { exact: true });
  assert.equal(
    await controls
      .getByRole('checkbox', { name: 'Include Gemini API key', exact: true })
      .isChecked(),
    false,
  );
  await controls.getByRole('checkbox', { name: 'Include Gemini API key', exact: true }).check();
  const downloadPromise = page.waitForEvent('download');
  await controls.getByRole('button', { name: 'Export everything', exact: true }).click();
  const download = await downloadPromise,
    backupText = await readFile(await download.path(), 'utf8'),
    backup = JSON.parse(backupText);
  assert.match(download.suggestedFilename(), /^nested-tabs-full-/);
  assert.equal(backup.settings.ai.apiKey, 'test-only-key-never-real');
  assert.equal(backup.library.nodes.find((n) => n.id === saved).notes, 'Повні нотатки 🙂');
  assert.ok(backup.library.snapshots.some((s) => s.title === 'Folder snapshot fixture'));
  assert.ok(backup.library.trash.some((t) => t.node.title === 'Trash fixture'));
  assert.ok(backup.library.history.length > 0);
  assert.equal(backup.activity.intervals[0].id, 'fixture-interval');
  assert.equal(backup.activity.summaries[0].summary, 'Підсумок 🙂');
  assert.equal(backup.activity.rules[0].id, 'time-rule');
  assert.equal(backup.preferences.theme, 'beige');
  assert.equal(backup.preferences.darkTheme, 'dark');
  assert.equal(backup.preferences.lightTheme, 'beige');
  assert.equal(backup.preferences.workspace, workspace);
  assert.deepEqual(backup.preferences.archiveExpanded, { [folder]: true });
  const palette = await context.newPage();
  await palette.goto(`chrome-extension://${id}/palette.html`);
  const denied = await palette.evaluate(() =>
    chrome.runtime.sendMessage({ channel: 'nested-tabs', command: { type: 'fullBackupExport' } }),
  );
  assert.equal(denied.ok, false);
  await palette.close();
  await command({ type: 'edit', id: saved, notes: 'Changed after backup' });
  await page.evaluate(() =>
    chrome.storage.local.set({ nestedAI: { apiKey: 'changed', model: 'changed' } }),
  );
  const fileInput = controls.getByLabel('Full backup file', { exact: true });
  await fileInput.setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"kind":"nested-tabs-full-backup"}'),
  });
  await controls.getByRole('alert').waitFor();
  assert.equal(
    (await command({ type: 'read' })).nodes.find((n) => n.id === saved).notes,
    'Changed after backup',
  );
  await fileInput.setInputFiles({
    name: 'full.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backupText),
  });
  const confirm = controls.getByRole('button', { name: 'Confirm full restore', exact: true });
  await confirm.waitFor();
  assert.equal(await confirm.isDisabled(), true);
  assert.equal(
    (await command({ type: 'read' })).nodes.find((n) => n.id === saved).notes,
    'Changed after backup',
  );
  await controls
    .getByRole('checkbox', {
      name: 'I reviewed this backup and want to replace my extension data.',
      exact: true,
    })
    .check();
  await confirm.click();
  await controls.getByRole('button', { name: 'Reload panel', exact: true }).click();
  await page.getByLabel('Workspace folders and tabs').waitFor();
  const after = await command({ type: 'read' });
  assert.equal(after.nodes.find((n) => n.id === saved).notes, 'Повні нотатки 🙂');
  // Panels receive summaries; unit tests cover the full-copy round trip.
  assert.deepEqual(
    after.savedCopies.map((x) => [x.id, x.title, x.at]),
    backup.library.snapshots.map((x) => [x.id, x.title, x.at]),
  );
  assert.equal(after.historyCount, backup.library.history.length);
  assert.deepEqual(after.trash, backup.library.trash);
  const restored = await page.evaluate(async () => ({
    prefs: {
      theme: localStorage.getItem('nested-theme'),
      workspace: localStorage.getItem('nested-workspace'),
      archive: JSON.parse(localStorage.getItem('nested-archive-expanded')),
    },
    ai: (await chrome.storage.local.get('nestedAI')).nestedAI,
    tabs: (await chrome.tabs.query({})).map((t) => t.id),
  }));
  assert.equal(restored.ai.apiKey, 'test-only-key-never-real');
  assert.equal(restored.prefs.theme, 'beige');
  assert.equal(restored.prefs.workspace, workspace);
  assert.deepEqual(restored.prefs.archive, backup.preferences.archiveExpanded);
  assert.ok(currentNative.every((id) => restored.tabs.includes(id)));
  const tracker = await command({ type: 'trackerRead', day: '2026-10-21' });
  assert.equal(tracker.rows[0].id, 'fixture-interval');
  assert.equal(tracker.summary.summary, 'Підсумок 🙂');
  const artifact = path.join(root, 'screenshots');
  await mkdir(artifact, { recursive: true });
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  await page.getByRole('button', { name: 'Data', exact: true }).click();
  await page.screenshot({ path: path.join(artifact, 'full-backup.png') });
  await page.evaluate(() => localStorage.setItem('nested-language', 'uk'));
  await page.reload();
  await page.getByRole('button', { name: 'Загальні налаштування', exact: true }).click();
  await page.getByRole('button', { name: 'Дані', exact: true }).click();
  await page.getByRole('button', { name: 'Експортувати все', exact: true }).waitFor();
  for (const width of [240, 300, 380]) {
    await page.setViewportSize({ width, height: 900 });
    const cut = await page
      .getByRole('dialog')
      .evaluate((dialog) =>
        [...dialog.querySelectorAll('button, p:not(.sr-only), label')]
          .filter((el) => el.getBoundingClientRect().width && el.scrollWidth > el.clientWidth + 2)
          .map((el) => el.getAttribute('aria-label') ?? el.textContent),
      );
    assert.deepEqual(cut, [], `Full backup text must fit at ${width}px`);
    await page.screenshot({ path: path.join(artifact, `full-backup-uk-${width}.png`) });
  }
  assert.deepEqual(errors, []);
  // A real browser restart must recover a journal left by an interrupted restore.
  await page.evaluate(
    async ({ tree, backup }) => {
      const open = (name) =>
        new Promise((resolve, reject) => {
          const r = indexedDB.open(name);
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
      const transfer = await open('nested-tabs-transfers-v1');
      let tx = transfer.transaction('journal', 'readwrite');
      tx.objectStore('journal').put({
        id: 'restore',
        tree,
        activity: backup.activity,
        settings: { nestedAI: backup.settings.ai, nestedAIModels: backup.settings.models },
        preferences: { ...backup.preferences, language: 'uk' },
      });
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      transfer.close();
      await chrome.storage.local.set({
        nestedAI: { apiKey: 'interrupted-fixture-key', model: 'interrupted' },
      });
      const activity = await open('nested-tabs-activity-v1');
      tx = activity.transaction(['intervals', 'summaries'], 'readwrite');
      tx.objectStore('intervals').clear();
      tx.objectStore('summaries').clear();
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      activity.close();
    },
    { tree: after, backup },
  );
  await context.close();
  restarted = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    viewport: { width: 320, height: 900 },
  });
  const recoveredPage = await restarted.newPage();
  await recoveredPage.goto(`chrome-extension://${id}/sidepanel.html`);
  await recoveredPage.getByRole('button', { name: 'Загальні налаштування', exact: true }).waitFor();
  const recovered = await recoveredPage.evaluate(async () => {
    const result = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'trackerRead', day: '2026-10-21' },
    });
    return {
      result,
      ai: (await chrome.storage.local.get('nestedAI')).nestedAI,
      theme: localStorage.getItem('nested-theme'),
    };
  });
  assert.equal(recovered.result.ok, true);
  assert.equal(recovered.result.value.rows[0].id, 'fixture-interval');
  assert.equal(recovered.result.value.summary.summary, 'Підсумок 🙂');
  assert.equal(recovered.ai.apiKey, 'test-only-key-never-real');
  assert.equal(recovered.theme, 'beige');
  console.log(
    'Full backup: download, all stores, malformed-file refusal, preview/confirmation, restore/reload, credentials, preferences, tracker and current tabs passed.',
  );
} finally {
  await restarted?.close();
  await context.close();
}
