// Production worker/UI, isolated profile. Gemini and machine idle state are fixtures.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  tmp = await mkdtemp(path.join(tmpdir(), 'nested-activity-')),
  extension = path.join(tmp, 'extension');
await cp(path.join(root, '.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
assert.ok(manifest.permissions.includes('idle'));
manifest.host_permissions = manifest.optional_host_permissions;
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
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Client research</title>' }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')),
    id = new URL(worker.url()).host;
  const panel = await context.newPage(),
    errors = [];
  panel.on('pageerror', (e) => errors.push(e.message));
  await panel.goto(`chrome-extension://${id}/sidepanel.html`);
  await panel.getByLabel('Workspace folders and tabs').waitFor();
  const command = async (c) => {
    const r = await panel.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      c,
    );
    assert.equal(r.ok, true, r.error);
    return r.value;
  };
  await worker.evaluate(() => {
    globalThis.testIdle = 'active';
    chrome.idle.queryState = async () => globalThis.testIdle;
  });
  const localDay = await panel.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  assert.equal((await command({ type: 'trackerRead', day: localDay })).settings.enabled, false);
  await command({
    type: 'trackerSettings',
    settings: {
      enabled: true,
      idleSeconds: 60,
      urlMode: 'full',
      retentionDays: 0,
      privacyReviewed: true,
    },
  });
  // Once opted in, recording follows native tab events.
  const web = await context.newPage();
  await web.goto('https://tracker.test/client/a?complete=query#details');
  await web.bringToFront();
  await panel.waitForFunction(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('nested-tabs-activity-v1');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const state = await new Promise((resolve) => {
      const r = db.transaction('meta').objectStore('meta').get('state');
      r.onsuccess = () => resolve(r.result);
    });
    db.close();
    return state?.cursor?.page.url === 'https://tracker.test/client/a?complete=query#details';
  });
  await web.waitForTimeout(1100);
  await web.goto('https://tracker.test/client/b');
  await web.waitForTimeout(1100);
  let data = await command({ type: 'trackerRead', day: localDay });
  assert.ok(
    data.rows.some(
      (r) => r.url === 'https://tracker.test/client/a?complete=query#details' && r.end > r.start,
    ),
  );
  assert.ok(data.rows.some((r) => r.url === 'https://tracker.test/client/b'));
  const ids = await worker.evaluate(async () => {
    const background = await chrome.tabs.create({
      url: 'https://background.test/ignored',
      active: false,
    });
    return background.id;
  });
  await web.waitForTimeout(200);
  data = await command({ type: 'trackerRead', day: localDay });
  assert.ok(!data.rows.some((r) => r.url.includes('background.test')));
  const otherWindow = await worker.evaluate(async () => {
    const w = await chrome.windows.create({
      url: 'https://second-window.test/client',
      focused: true,
    });
    return w.id;
  });
  await panel.waitForFunction(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open('nested-tabs-activity-v1');
      r.onsuccess = () => resolve(r.result);
    });
    const state = await new Promise((resolve) => {
      const r = db.transaction('meta').objectStore('meta').get('state');
      r.onsuccess = () => resolve(r.result);
    });
    db.close();
    return state?.cursor?.page.domain === 'second-window.test';
  });
  await web.waitForTimeout(200);
  await worker.evaluate((id) => chrome.windows.remove(id), otherWindow);
  await web.bringToFront();
  await worker.evaluate(() => {
    globalThis.testIdle = 'idle';
  });
  await command({ type: 'trackerRead', day: localDay });
  const before = (await command({ type: 'trackerRead', day: localDay })).rows.reduce(
    (s, r) => s + r.end - r.start,
    0,
  );
  await web.waitForTimeout(300);
  const after = (await command({ type: 'trackerRead', day: localDay })).rows.reduce(
    (s, r) => s + r.end - r.start,
    0,
  );
  assert.equal(before, after);
  await worker.evaluate(() => {
    globalThis.testIdle = 'active';
  });
  await command({
    type: 'trackerSettings',
    settings: {
      enabled: false,
      idleSeconds: 60,
      urlMode: 'full',
      retentionDays: 0,
      privacyReviewed: true,
    },
  });
  await panel.bringToFront();
  await panel
    .getByRole('navigation', { name: 'Panel views' })
    .getByRole('button', { name: 'Tracker', exact: true })
    .click();
  await panel.getByRole('region', { name: 'Activity tracker' }).waitFor();
  await panel.locator('details summary').first().waitFor();
  assert.equal(await panel.locator('details[open]').count(), 0, 'Tracker groups start collapsed');
  await panel.locator('details summary').first().click();

  await panel
    .getByRole('link', {
      name: 'https://tracker.test/client/a?complete=query#details',
      exact: true,
    })
    .waitFor();
  // Seed older history to verify calendar selection, aggregation and long URLs without clock changes.
  const oldDay = '2026-09-01',
    longUrl = 'https://client.example.com/client/project?' + 'longUnbrokenQuery='.repeat(35);
  await panel.evaluate(
    async ({ oldDay, longUrl }) => {
      const db = await new Promise((resolve, reject) => {
        const r = indexedDB.open('nested-tabs-activity-v1');
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      await new Promise((resolve, reject) => {
        const tx = db.transaction('intervals', 'readwrite'),
          t = tx.objectStore('intervals'),
          base = new Date(oldDay + 'T10:00:00').getTime();
        t.put({
          id: 'older-a',
          visitId: 'older-a',
          day: oldDay,
          start: base,
          end: base + 3600000,
          tabId: 1,
          url: longUrl,
          title: 'A very long client project title '.repeat(30),
          domain: 'client.example.com',
          workspace: 'Acme',
          folder: 'Research',
          timezone: 'Europe/Warsaw',
        });
        t.put({
          id: 'older-b',
          visitId: 'older-b',
          day: oldDay,
          start: base + 3600000,
          end: base + 5400000,
          tabId: 2,
          url: 'https://docs.test/reference',
          title: 'Documentation',
          domain: 'docs.test',
          workspace: 'Acme',
          folder: 'Research',
          timezone: 'Europe/Warsaw',
        });
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    { oldDay, longUrl },
  );
  await panel.getByLabel('Activity day', { exact: true }).fill(oldDay);
  await panel.locator('details summary').filter({ hasText: 'client.example.com' }).waitFor();
  assert.equal(
    await panel.locator('details[open]').count(),
    0,
    'Changing day starts groups collapsed',
  );
  await panel.locator('details summary').filter({ hasText: 'client.example.com' }).click();

  await panel.getByRole('link', { name: longUrl, exact: true }).waitFor();
  assert.match(await panel.getByLabel('Total active time').innerText(), /1h 30m/);
  await panel.getByRole('button', { name: 'Rules', exact: true }).click();
  await panel.getByLabel('Time rule group name').fill('Client work');
  await panel.getByLabel('Time rule pattern').fill('client.example.com');
  await panel.getByRole('button', { name: 'Add time rule', exact: true }).click();
  await panel.getByRole('switch', { name: 'Enable time rule Client work', exact: true }).waitFor();
  await panel.getByRole('button', { name: 'Rules', exact: true }).click();
  await panel.getByRole('combobox', { name: 'Group activity by' }).click();
  await panel.getByRole('option', { name: 'Group by my rules', exact: true }).click();
  await panel.locator('summary').filter({ hasText: 'Client work' }).waitFor();
  assert.equal(await panel.locator('details[open]').count(), 0, 'Rule groups start collapsed');
  await panel.getByRole('combobox', { name: 'Group activity by' }).click();
  await panel.getByRole('option', { name: 'Group by folder', exact: true }).click();
  await panel.locator('summary').filter({ hasText: 'Acme / Research' }).waitFor();
  assert.equal(await panel.locator('details[open]').count(), 0, 'Project groups start collapsed');
  await panel.getByRole('button', { name: 'Timeline', exact: true }).click();
  await panel.getByRole('link', { name: longUrl, exact: true }).waitFor();
  for (const width of [240, 300, 380]) {
    await panel.setViewportSize({ width, height: 900 });
    await panel.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    assert.ok(await panel.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  // The Map: recorded paths become sites and moves; it fits a narrow panel.
  const paths = await command({ type: 'trackerRead', day: localDay });
  assert.ok(paths.hops?.length >= 2, 'Navigation between pages is recorded as paths');
  await panel.getByRole('button', { name: 'Map', exact: true }).click();
  const map = panel.getByRole('group', { name: /sites, \d+ moves/ });
  await map.waitFor();
  await panel.getByRole('region', { name: 'Paths' }).waitFor();
  for (const width of [240, 340]) {
    await panel.setViewportSize({ width, height: 900 });
    await panel.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    assert.ok(await panel.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await map.getByRole('button', { name: /: .* focused$/ }).first().click();
  await panel.getByText('Came from', { exact: true }).or(panel.getByText('Went to', { exact: true })).first().waitFor();
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await panel.screenshot({ path: path.join(root, 'screenshots/activity-map.png'), fullPage: true });
  // Once the map is open in its own tab, the same button closes that tab.
  const mapTab = context.waitForEvent('page');
  await panel.getByRole('button', { name: 'Open the map in a tab' }).click();
  const fullMap = await mapTab;
  await panel.bringToFront();
  await panel.getByRole('button', { name: 'Close the map tab' }).click();
  await fullMap.waitForEvent('close', { timeout: 10000 });
  await panel.getByRole('button', { name: 'Open the map in a tab' }).waitFor();
  await panel.getByRole('button', { name: 'Replay the day' }).click();
  await panel.getByRole('button', { name: 'Pause replay' }).waitFor();
  await panel.getByRole('button', { name: 'Pause replay' }).click();
  await panel.setViewportSize({ width: 320, height: 900 });
  await panel.getByRole('button', { name: 'Links', exact: true }).click();
  await worker.evaluate(async () => {
    await chrome.storage.local.set({
      nestedAI: { apiKey: 'fake-tracker-key', model: 'gemini-3.5-flash-lite' },
    });
    globalThis.summaryCalls = 0;
    globalThis.summaryBody = '';
    const original = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      if (String(input).includes('generativelanguage.googleapis.com')) {
        globalThis.summaryCalls++;
        globalThis.summaryBody = init.body;
        return new Response(
          JSON.stringify({
            candidates: [
              {
                finishReason: 'STOP',
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        summary: 'День роботи над клієнтським проєктом — 1 год 30 хв.',
                        highlights: ['Дослідження та документація'],
                        suggestions: ['Згрупуйте джерела дослідження'],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return original(input, init);
    };
  });
  assert.equal(await worker.evaluate(() => globalThis.summaryCalls), 0);
  await panel.getByRole('button', { name: 'Summarize day with AI', exact: true }).click();
  await panel.getByLabel('AI recap data preview').waitFor();
  assert.equal(
    await worker.evaluate(() => globalThis.summaryCalls),
    0,
    'Preview makes no paid request',
  );
  await panel.getByRole('button', { name: 'Send recap to Gemini', exact: true }).click();
  await panel
    .getByText('День роботи над клієнтським проєктом — 1 год 30 хв.', { exact: true })
    .waitFor();
  const prompt = await worker.evaluate(() => globalThis.summaryBody);
  assert.ok(
    prompt.includes('Client work') &&
      prompt.includes('5400000') &&
      prompt.includes('Acme') &&
      prompt.includes('2026-09-01'),
  );
  assert.equal(await worker.evaluate(() => globalThis.summaryCalls), 1);
  await panel.reload();
  await panel
    .getByRole('navigation', { name: 'Panel views' })
    .getByRole('button', { name: 'Tracker', exact: true })
    .click();
  await panel
    .getByText('День роботи над клієнтським проєктом — 1 год 30 хв.', { exact: true })
    .waitFor();
  await panel.getByRole('button', { name: 'Options', exact: true }).click();
  const downloaded = panel.waitForEvent('download');
  await panel.getByRole('button', { name: 'Export this day', exact: true }).click();
  const file = await downloaded;
  const backup = JSON.parse(await readFile(await file.path(), 'utf8'));
  assert.equal(backup.day, oldDay);
  assert.equal(backup.rows.length, 2);
  assert.ok(!JSON.stringify(backup).includes('fake-tracker-key'));
  await panel.getByRole('button', { name: 'Options', exact: true }).click();
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await panel.screenshot({
    path: path.join(root, 'screenshots/activity-day.png'),
    animations: 'disabled',
  });
  await panel.getByRole('button', { name: 'Options', exact: true }).click();
  await panel.getByRole('button', { name: 'Clear this day', exact: true }).click();
  await panel.getByRole('button', { name: 'Delete day', exact: true }).click();
  await panel.getByRole('button', { name: 'Options', exact: true }).click();
  await panel.getByText('No recorded activity for this day.', { exact: true }).waitFor();
  data = await command({ type: 'trackerRead', day: localDay });
  assert.ok(data.rows.length > 0, 'Deleting one day must preserve other days');
  await panel.getByRole('button', { name: 'Options', exact: true }).click();
  await panel.getByRole('combobox', { name: 'Recorded address detail', exact: true }).click();
  await panel.getByRole('option', { name: 'Domain only', exact: true }).click();
  await panel.getByRole('combobox', { name: 'Activity retention', exact: true }).click();
  await panel.getByRole('option', { name: '7 days', exact: true }).click();
  await panel
    .getByLabel('Excluded activity domains', { exact: true })
    .fill('bank.example\nPRIVATE.example');
  await panel.getByRole('button', { name: 'Save domain exclusions', exact: true }).click();
  await panel.waitForFunction(async () => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'trackerRead', day: '2026-10-21' },
    });
    return r.value.settings.excludedDomains.includes('private.example');
  });
  data = await command({ type: 'trackerRead', day: localDay });
  assert.equal(data.settings.urlMode, 'domain');
  assert.equal(data.settings.retentionDays, 7);
  for (const width of [240, 300, 380]) {
    await panel.setViewportSize({ width, height: 900 });
    assert.ok(await panel.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await panel.screenshot({
    path: path.join(root, 'screenshots/activity-privacy.png'),
    animations: 'disabled',
  });
  await panel.getByRole('button', { name: 'Clear all activity…', exact: true }).click();
  await panel.getByRole('button', { name: 'Delete all activity', exact: true }).click();
  await panel.waitForFunction(async () => {
    const r = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'trackerRead', day: '2026-10-21' },
    });
    return r.value.days.length === 0;
  });
  assert.deepEqual(errors, []);
  await worker.evaluate((id) => chrome.tabs.remove(id), ids);
  console.log(
    'PASS: automatic foreground/navigation tracking, full URLs, background/idle exclusion, pause, date history, rule/domain/project views, 240–380px layout, explicit mocked AI + persisted summary, export and isolated day deletion.',
  );
} finally {
  await context.close();
}
