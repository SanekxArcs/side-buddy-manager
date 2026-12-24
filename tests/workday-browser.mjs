// End to end: Work day is off until switched on; then the day is started from the Tracker
// view, a break is taken and finished, the day is ended, and the Work view shows the calendar
// with overtime that glows until the hours are taken back.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';

const root = path.resolve(import.meta.dirname, '..');
const shots = process.env.WORKDAY_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
// The reminder permission prompt cannot be answered here, so a copy of the build has it granted.
const extension = await makeTempDir('nested-workday-ext-');
await cp(path.join(root, '.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
manifest.permissions.push('notifications');
await writeFile(path.join(extension, 'manifest.json'), JSON.stringify(manifest));
const profile = await makeTempDir('nested-workday-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 340, height: 850 },
});
const shot = async (page, name) => {
  if (!shots) return;
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(shots, name + '.png') });
};
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
try {
  context.setDefaultTimeout(15000);
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/sidepanel.html#tracker`);

  // Off by default: no card, no menu chip, and the Work view offers to turn it on.
  await page.getByRole('button', { name: 'Work', exact: true }).click();
  await page.getByText('Work day is turned off.').waitFor();
  assert.equal(await page.locator('[data-workday]').count(), 0);
  assert.equal(await page.locator('[data-workday-chip]').count(), 0);
  await shot(page, '01-off');
  await page.getByRole('button', { name: 'Turn on Work day' }).click();
  const card = page.locator('[data-workday]').first();
  await card.waitFor();
  assert.equal(await card.getAttribute('data-workday'), 'idle');
  // The tracker shows the card itself, so the menu chip only appears in the other views.
  const chip = async (state) => {
    await page.getByRole('button', { name: 'Tabs', exact: true }).click();
    await page.locator(`[data-workday-chip="${state}"]`).waitFor();
    await page.getByRole('button', { name: 'Tracker', exact: true }).click();
    await page.getByRole('button', { name: 'Work', exact: true }).click();
    await card.waitFor();
    assert.equal(await page.locator('[data-workday-chip]').count(), 0);
  };
  await chip('idle');

  // Two finished days last week: one with an hour of overtime, one with two.
  await worker.evaluate(() => {
    const day = (offset) => {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      d.setHours(0, 0, 0, 0);
      return d;
    };
    const key = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const make = (offset, hours, projects) => {
      const start = day(offset).getTime() + 8 * 3600000;
      return {
        day: key(day(offset)),
        sessions: [{ start, end: start + hours * 3600000 }],
        rests: [],
        plan: { work: 480, lunch: 30, breaks: 45 },
        projects,
      };
    };
    const a = make(3, 9, { 'Client A': 5 * 3600000, 'Client B': 3 * 3600000, '': 3600000 });
    const b = make(2, 10, { 'Client A': 2 * 3600000, 'Client B': 8 * 3600000 });
    return chrome.storage.local.set({
      sideBuddyWorkday: {
        version: 1,
        days: { [a.day]: a, [b.day]: b },
        marks: { [key(day(1))]: 'vacation' },
      },
    });
  });
  await page.locator('[data-overtime]').nth(1).waitFor();
  assert.equal(await page.locator('[data-overtime]').count(), 2);
  assert.equal((await page.locator('[data-workday-balance]').textContent()).trim(), '3h 00m');
  assert.equal(await page.locator('[data-mark="vacation"]').count(), 1);
  await shot(page, '02-calendar');

  // Taking two hours back clears the older day and half of the newer one.
  await page.getByLabel('Hours to take back').fill('2');
  await page.getByRole('button', { name: 'Take back', exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector('[data-workday-balance]')?.textContent.trim() === '1h 00m',
  );
  assert.equal(await page.locator('[data-overtime]').count(), 1);

  // The day itself: start, break, back to work, end.
  await card.getByRole('button', { name: 'Start day' }).click();
  await page.locator('[data-workday="open"]').first().waitFor();
  await chip('open');
  await shot(page, '03-working');
  await card.getByRole('button', { name: 'Break', exact: true }).click();
  await page.locator('[data-workday="rest"]').first().waitFor();
  await chip('rest');
  await shot(page, '04-break');
  const alarms = await worker.evaluate(() => chrome.alarms.getAll());
  assert.ok(alarms.some((a) => a.name === 'workday-tick'));
  assert.ok(alarms.some((a) => a.name === 'workday-rest'));
  await card.getByRole('button', { name: 'Back to work' }).click();
  await page.locator('[data-workday="open"]').first().waitFor();

  // The menu chip opens the same card from any view.
  await page.getByRole('button', { name: 'Tabs', exact: true }).click();
  await page.locator('[data-workday-chip]').click();
  const popup = page.locator('[data-slot="popover-content"] [data-workday]');
  await popup.waitFor();
  await shot(page, '05-chip');
  await popup.getByRole('button', { name: 'End day' }).click();
  await page.locator('[data-slot="popover-content"] [data-workday="ended"]').waitFor();
  const stored = await worker.evaluate(() => chrome.storage.local.get('sideBuddyWorkday'));
  const today = stored.sideBuddyWorkday.days[dayKey(new Date())];
  assert.ok(today.sessions[0].end, 'the day is closed');
  assert.equal(today.rests.length, 1);
  assert.equal(today.rests[0].done, true);
  await page.keyboard.press('Escape');

  // Settings hold the schedule; turning the feature off hides it and keeps the history.
  await page.getByRole('button', { name: 'General settings' }).click();
  await page.getByRole('button', { name: 'Work day', exact: true }).click();
  await page.locator('#workday-start').waitFor();
  await shot(page, '06-settings');
  await page.locator('#workday-enabled').click();
  await page.locator('[data-workday-chip]').waitFor({ state: 'detached' });
  const kept = await worker.evaluate(() => chrome.storage.local.get('sideBuddyWorkday'));
  assert.equal(Object.keys(kept.sideBuddyWorkday.days).length, 3);
  assert.deepEqual(await worker.evaluate(() => chrome.alarms.get('workday-tick')), undefined);
  console.log('Work day browser check passed');
} finally {
  await context.close();
}
