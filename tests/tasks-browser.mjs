// End to end: Tasks is off until switched on in Settings; then tasks can be added, given a
// deadline and completed, habits are ticked in their day grid, today's work shows above the
// pinned tabs, and a dictated task is understood (Gemini answered by a fixture), offered a
// new project and created.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';
import { makeTempDir } from './temp-dir.mjs';

const root = path.resolve(import.meta.dirname, '..');
const shots = process.env.TASK_SHOTS;
if (shots) await mkdir(shots, { recursive: true });
// Chrome cannot show the Gemini access prompt here, so a copy of the build has it granted.
const extension = await makeTempDir('nested-tasks-ext-');
await cp(path.join(root, '.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
manifest.host_permissions = ['https://generativelanguage.googleapis.com/*'];
// The reminder permission prompt cannot be answered here either.
manifest.permissions.push('notifications');
await writeFile(path.join(extension, 'manifest.json'), JSON.stringify(manifest));
const profile = await makeTempDir('nested-tasks-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [
    `--disable-extensions-except=${extension}`,
    `--load-extension=${extension}`,
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
  ],
  viewport: { width: 340, height: 850 },
});
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = dayKey(new Date());
const shot = async (page, name) => {
  if (!shots) return;
  // Let dialogs and menus finish their animation.
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(shots, name + '.png') });
};
try {
  context.setDefaultTimeout(15000);
  let asked;
  await context.route('https://generativelanguage.googleapis.com/**', async (route) => {
    asked = JSON.parse(route.request().postData());
    // A voice search asks only for the words to look for.
    const search = /spoken search query/.test(asked.contents[0].parts.at(-1).text);
    const answer = search
      ? { query: 'passport' }
      : {
          transcript: 'Project Accounting. Send the report. Today, remind me an hour before.',
          kind: 'task',
          project: 'Accounting',
          projectId: null,
          title: 'Send the report',
          due: today,
          time: '23:30',
          remindMinutes: 60,
          priority: 3,
          repeatUnit: null,
          repeatEvery: null,
          notes: null,
        };
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        candidates: [
          { finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(answer) }] } },
        ],
      }),
    });
  });
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();

  // Folders on three levels, to check how the project list is ordered and searched.
  const cmd = (command) =>
    page
      .evaluate(
        (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
        command,
      )
      .then((result) => result.value);
  const inbox = (await cmd({ type: 'read' })).nodes.find((n) => n.type === 'workspace').id;
  const folder = async (title, parentId) => {
    const next = await cmd({ type: 'create', kind: 'folder', parentId, title });
    return next.nodes.find((n) => n.type === 'folder' && n.title === title).id;
  };
  const zebra = await folder('Zebra', inbox);
  await folder('Bills 10', zebra);
  await folder('Bills 2', zebra);
  await folder('Apples', inbox);

  // Off by default: no Tasks button in the footer.
  assert.equal(await page.getByRole('button', { name: 'Tasks', exact: true }).count(), 0);
  await worker.evaluate(() =>
    chrome.storage.local.set({
      tasksEnabled: true,
      tasksInTree: 'before',
      nestedAI: { apiKey: 'fixture-key', model: 'gemini-test' },
    }),
  );
  await page.getByRole('button', { name: /^Tasks/ }).click();
  await page.locator('[data-tasks-view]').waitFor();
  // Hidden screen-reader text deep in the list must not make the whole panel scroll too.
  assert.equal(
    await page
      .locator('[data-tasks-view] .overflow-y-auto.flex-1')
      .evaluate((el) => getComputedStyle(el).position),
    'relative',
  );

  // A quick task, then one with a deadline today through the editor.
  await page.getByLabel('Add a task').fill('Buy milk');
  await page.getByLabel('Add a task').press('Enter');
  await page.locator('[data-task-id]', { hasText: 'Buy milk' }).waitFor();
  await page.getByRole('button', { name: 'New task' }).click();
  await page.getByLabel('Task name').fill('Pay the invoice');
  await page.getByLabel('Deadline', { exact: true }).fill(today);
  // The project list: workspace first, then folders level by level, each level by name.
  await page.getByRole('combobox', { name: 'Project', exact: true }).click();
  const options = page.getByRole('listbox', { name: 'Project' }).getByRole('option');
  assert.deepEqual(
    (await options.evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')))).slice(2),
    ['Inbox / Apples', 'Inbox / Zebra', 'Inbox / Zebra / Bills 2', 'Inbox / Zebra / Bills 10'],
  );
  await shot(page, 'project-list');
  // Typing the first letters narrows the list; Enter takes the first match.
  await page.keyboard.type('bil');
  assert.equal(await options.count(), 2);
  await shot(page, 'project-search');
  await page.keyboard.press('Enter');
  assert.match(
    await page.getByRole('combobox', { name: 'Project', exact: true }).textContent(),
    /Zebra \/ Bills 2$/,
  );
  // A reminder of its own: every day at a set time, apart from the deadline.
  await page.getByRole('combobox', { name: 'Reminder', exact: true }).click();
  await page.getByRole('option', { name: 'Custom…' }).click();
  const alarm = page.locator('[data-task-alarm]');
  await alarm.getByRole('button', { name: 'Every day', exact: true }).click();
  await alarm.getByLabel('Reminder time').fill('07:45');
  await shot(page, 'editor');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  const invoice = page.locator('[data-task-id]', { hasText: 'Pay the invoice' });
  await invoice.waitFor();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  assert.equal(await invoice.getAttribute('data-due'), 'today');
  assert.match(await invoice.locator('[data-task-alarm-label]').innerText(), /Every day · 07:45/);
  const invoiceTask = (
    await worker.evaluate(() => chrome.storage.local.get('sideBuddyTasks'))
  ).sideBuddyTasks.tasks.find((t) => t.title === 'Pay the invoice');
  assert.deepEqual(invoiceTask.alarm, { time: '07:45' });
  assert.equal(invoiceTask.remind, undefined);
  await shot(page, 'tasks');

  // Completing moves it to Completed.
  await page.getByRole('checkbox', { name: 'Complete Buy milk' }).click();
  await page.getByRole('button', { name: /^Completed/ }).waitFor();

  // A habit: ticked today, its square in the grid fills, the streak starts.
  await page.getByRole('tab', { name: /^Habits/ }).click();
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByLabel('Habit name').fill('Read 20 pages');
  // Keyboard focus shows the shared ring on the dialog's buttons too.
  await page.getByLabel('Habit name').press('Tab');
  const create = page.getByRole('button', { name: 'Create', exact: true });
  await create.focus();
  assert.equal(await create.evaluate((el) => getComputedStyle(el).outlineStyle), 'solid');
  await create.click();
  const habit = page.locator('[data-task-id]', { hasText: 'Read 20 pages' });
  await habit.waitFor();
  await habit.locator('[data-habit-check]').click();
  await page.waitForFunction(
    () => document.querySelector('[data-habit-check]')?.getAttribute('aria-pressed') === 'true',
  );
  const stored = await worker.evaluate(() => chrome.storage.local.get('sideBuddyTasks'));
  const saved = stored.sideBuddyTasks.tasks.find((t) => t.title === 'Read 20 pages');
  assert.deepEqual(saved.log, { [today]: 1 });
  // The period lives in the view options.
  for (const range of ['30', '365']) {
    await page.locator('[data-habit-options-button]').click();
    await page
      .locator('[data-habit-options]')
      .getByRole('button', { name: range, exact: true })
      .click();
    await page.keyboard.press('Escape');
    await page.locator('[data-habit-options]').waitFor({ state: 'detached' });
    await shot(page, 'habits-' + range);
    // A short range leaves room beside the grid; the habit's numbers fill it.
    assert.equal(await habit.locator('[data-habit-side]').count(), range === '30' ? 1 : 0);
    // Today's ring and a hovered square need room inside the scrolling box.
    const room = await habit.evaluate((li, today) => {
      const box = li.querySelector('[role=group]').getBoundingClientRect();
      const cell = li.querySelector(`[data-day="${today}"]`).getBoundingClientRect();
      return { right: box.right - cell.right, bottom: box.bottom - cell.bottom };
    }, today);
    assert.ok(room.right >= 3 && room.bottom >= 3, JSON.stringify(room));
  }
  // The year does not fit the panel: the grid scrolls sideways and opens at today.
  const scroll = await habit.evaluate((li) => {
    const box = li.querySelector('[role=group]');
    return { left: box.scrollLeft, max: box.scrollWidth - box.clientWidth };
  });
  assert.ok(scroll.max > 100 && scroll.left >= scroll.max - 2, JSON.stringify(scroll));

  // The habit editor: named steps as the goal, a category and a part of the day.
  await habit.locator('[data-habit-edit]').click();
  await page.getByRole('button', { name: 'Steps', exact: true }).click();
  await page.getByLabel('Step 1', { exact: true }).fill('Open the book');
  await page.getByLabel('Step 2', { exact: true }).fill('Read');
  await page.locator('[data-habit-category-choice]').getByRole('button', { name: /Study/ }).click();
  await page.getByRole('button', { name: 'Evening', exact: true }).click();
  await page.getByRole('button', { name: 'More options' }).click();
  await shot(page, 'habit-editor');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.waitForFunction(async () => {
    const { sideBuddyTasks } = await chrome.storage.local.get('sideBuddyTasks');
    const read = sideBuddyTasks.tasks.find((t) => t.title === 'Read 20 pages');
    return (
      read.steps?.join() === 'Open the book,Read' &&
      read.category === 'Study' &&
      read.timeOfDay?.join() === 'evening'
    );
  });
  // One of two steps done: today's tick is not full yet, and the category filter appears.
  await habit.locator('[data-habit-check][aria-pressed="false"]').waitFor();
  await page.locator('[data-habit-categories]').getByRole('button', { name: /Study/ }).waitFor();

  // View options: the grid layout, then search above the habits.
  await page.locator('[data-habit-options-button]').click();
  const viewOptions = page.locator('[data-habit-options]');
  await viewOptions.getByRole('button', { name: 'Grid', exact: true }).click();
  await page.locator('[data-habit-layout="grid"]').waitFor();
  await viewOptions.getByRole('switch', { name: 'Search', exact: true }).click();
  await shot(page, 'habit-options');
  await page.keyboard.press('Escape');
  await page.getByLabel('Search habits').fill('nothing like this');
  await page.getByText('No habits match.').waitFor();
  await page.getByLabel('Search habits').fill('');
  // The list layout, from the same options.
  await page.locator('[data-habit-options-button]').click();
  await viewOptions.getByRole('button', { name: 'List', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.locator('[data-habit-layout="list"]').waitFor();
  await shot(page, 'habits-list');
  const view = await worker.evaluate(() => chrome.storage.local.get('habitView'));
  assert.equal(view.habitView.layout, 'list');
  assert.equal(view.habitView.showSearch, true);
  await worker.evaluate(() => chrome.storage.local.remove('habitView'));
  await page.locator('[data-habit-layout="tile"]').waitFor();

  // Dictation: listens, Gemini's answer is shown for review, the unknown project is offered.
  // It listens in the language chosen for dictation, not the language of the interface.
  await worker.evaluate(() => chrome.storage.local.set({ taskVoiceLanguage: 'uk' }));
  await page.getByRole('tab', { name: /^Tasks/ }).click();
  await page.getByRole('button', { name: 'Dictate a task' }).click();
  await page.locator('[data-voice="listening"]').waitFor();
  assert.equal(await page.locator('[data-voice-language]').innerText(), 'Українська');
  await shot(page, 'voice-listening');
  await page.waitForTimeout(700);
  await page.locator('[data-voice="listening"]').getByRole('button', { name: 'Done' }).click();
  await page.locator('[data-voice="review"]').waitFor();
  assert.equal(asked.contents[0].parts[0].inlineData.mimeType, 'audio/wav');
  assert.match(asked.contents[0].parts[1].text, /Projects the entry can be filed under/);
  assert.match(asked.contents[0].parts[1].text, /most likely speaks "uk"/);
  assert.equal(await page.getByLabel('Task name').inputValue(), 'Send the report');
  await page.locator('[data-voice-missing]').waitFor();
  await shot(page, 'voice-review');
  await page.getByRole('button', { name: 'Create project', exact: true }).click();
  await page.locator('[data-voice-missing]').waitFor({ state: 'detached' });
  await shot(page, 'voice-project');
  await page
    .locator('[data-voice="review"]')
    .getByRole('button', { name: 'Create', exact: true })
    .click();
  const report = page.locator('[data-task-id]', { hasText: 'Send the report' });
  await report.waitFor();
  assert.match(await report.innerText(), /Accounting/);
  const after = await worker.evaluate(() => chrome.storage.local.get('sideBuddyTasks'));
  const dictated = after.sideBuddyTasks.tasks.find((t) => t.title === 'Send the report');
  assert.equal(dictated.due, today);
  assert.equal(dictated.dueTime, '23:30');
  assert.equal(dictated.remind, 60);
  assert.equal(dictated.priority, 3);
  assert.ok(dictated.nodeId);
  await shot(page, 'tasks-after-voice');

  // Today's work is listed above the pinned tabs, and the new folder carries a badge.
  await page.getByRole('button', { name: 'Tabs', exact: true }).click();
  const strip = page.locator('[data-task-strip]');
  await strip.waitFor();
  assert.match(await strip.innerText(), /Pay the invoice/);
  // Each task names its project, and the heading adds one by hand or by voice.
  const reportRow = strip.locator('[data-strip-task]', { hasText: 'Send the report' });
  assert.match(await reportRow.locator('[data-strip-project]').innerText(), /Accounting/);
  await strip.getByRole('button', { name: 'Dictate a task', exact: true }).waitFor();
  await strip.getByRole('button', { name: 'New task', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.locator('[data-task-badge]').first().waitFor();
  // Four views share the bottom bar, so Auto group is an icon.
  const auto = await page.getByRole('button', { name: 'Auto group', exact: true }).boundingBox();
  assert.ok(auto.width <= 30, 'Auto group is an icon button');
  await shot(page, 'tabs-strip');

  // The strip also lists what is not due yet, each task with its date.
  const later = new Date();
  later.setDate(later.getDate() + 10);
  await cmd({ type: 'taskCreate', task: { title: 'Renew the passport', due: dayKey(later) } });
  const upcoming = strip.locator('[data-strip-task="later"]', { hasText: 'Renew the passport' });
  await upcoming.waitFor();
  assert.ok((await upcoming.locator('[data-due]').innerText()).trim().length > 0);
  await shot(page, 'tabs-strip-dates');

  // A click anywhere on the row ticks the task; a second one takes it back.
  const doneAt = async () =>
    (
      await worker.evaluate(() => chrome.storage.local.get('sideBuddyTasks'))
    ).sideBuddyTasks.tasks.find((t) => t.title === 'Renew the passport').doneAt;
  const until = async (want) => {
    for (let i = 0; i < 40 && !!(await doneAt()) !== want; i++) await page.waitForTimeout(50);
    assert.equal(!!(await doneAt()), want);
  };
  await upcoming.getByText('Renew the passport').click();
  await until(true);
  // The ring around the box runs out while the task waits to leave.
  const ring = upcoming.locator('.countdown-ring');
  const spent = () => ring.evaluate((el) => -parseFloat(getComputedStyle(el).strokeDashoffset));
  await page.waitForTimeout(700);
  const early = await spent();
  assert.ok(early > 0.05 && early < 0.7, `the ring has started: ${early}`);
  // Shown again after a switch of lists, it goes on instead of starting over.
  await strip.locator('[data-strip-tab="habits"]').click();
  await strip.locator('[data-strip-tab="tasks"]').click();
  assert.ok((await spent()) >= early, 'the ring goes on');
  await shot(page, 'tabs-strip-ticked');
  await upcoming.getByText('Renew the passport').click();
  await until(false);
  await upcoming.locator('[data-countdown]').waitFor({ state: 'detached' });
  // Left alone, a ticked task goes away by itself.
  for (const title of ['Renew the visa', 'Book the hotel'])
    await cmd({ type: 'taskCreate', task: { title, due: dayKey(later) } });
  const hotel = strip.locator('[data-strip-task]', { hasText: 'Book the hotel' });
  await hotel.click();
  await hotel.waitFor({ state: 'detached', timeout: 8000 });

  // Habits have their own list; a click on the row marks one.
  await strip.locator('[data-strip-tab="habits"]').click();
  const habitRow = strip.locator('[data-strip-habit]').first();
  await habitRow.waitFor();
  const tick = habitRow.getByRole('button');
  const tickName = await tick.getAttribute('aria-label');
  const count = await habitRow.innerText();
  await shot(page, 'tabs-strip-habits');
  await habitRow.click();
  for (
    let i = 0;
    i < 40 &&
    (await tick.getAttribute('aria-label')) === tickName &&
    (await habitRow.innerText()) === count;
    i++
  )
    await page.waitForTimeout(50);
  assert.ok(
    (await tick.getAttribute('aria-label')) !== tickName || (await habitRow.innerText()) !== count,
    'the habit row marks the habit',
  );
  // A habit done for today counts down and leaves like a task; a click before that undoes it.
  await cmd({ type: 'taskCreate', task: { kind: 'habit', title: 'Drink water' } });
  const water = strip.locator('[data-strip-habit]', { hasText: 'Drink water' });
  const waterDone = async () =>
    ((
      await worker.evaluate(() => chrome.storage.local.get('sideBuddyTasks'))
    ).sideBuddyTasks.tasks.find((t) => t.title === 'Drink water').log?.[today] ?? 0) > 0;
  const untilWater = async (want) => {
    for (let i = 0; i < 40 && (await waterDone()) !== want; i++) await page.waitForTimeout(50);
    assert.equal(await waterDone(), want);
  };
  await water.click();
  await water.locator('[data-countdown]').waitFor();
  await untilWater(true);
  await page.waitForTimeout(1200);
  await shot(page, 'tabs-strip-habit-ticked');
  await water.click();
  await water.locator('[data-countdown]').waitFor({ state: 'detached' });
  await untilWater(false);
  await water.click();
  await water.waitFor({ state: 'detached', timeout: 8000 });
  await untilWater(true);
  await strip.getByRole('button', { name: 'Open all habits', exact: true }).click();
  await page
    .locator('[data-tasks-view]')
    .getByRole('tab', { name: /^Habits/, selected: true })
    .waitFor();
  await page.getByRole('button', { name: 'Tabs', exact: true }).click();

  // The card folds to its heading and stays folded; picking a list opens it again.
  await strip.locator('[data-strip-fold]').click();
  await strip.locator('[data-strip-list]').waitFor({ state: 'detached' });
  await shot(page, 'tabs-strip-folded');
  await page.reload();
  await strip.waitFor();
  assert.equal(await strip.locator('[data-strip-list]').count(), 0, 'stays folded');
  await strip.locator('[data-strip-tab="tasks"]').click();
  await strip.locator('[data-strip-list]').waitFor();

  // With a row limit the list shows that many rows and scrolls inside for the rest.
  const list = strip.locator('[data-strip-list]');
  const rowCount = await list.locator(':scope > li').count();
  assert.ok(rowCount > 3, `the fixture lists more than 3 rows (${rowCount})`);
  await worker.evaluate(() => chrome.storage.local.set({ tasksInTreeRows: 3 }));
  await page.waitForFunction(
    () => document.querySelector('[data-strip-list]')?.style.maxHeight === '4.5rem',
  );
  const box = await list.evaluate((el) => ({ client: el.clientHeight, scroll: el.scrollHeight }));
  const rowHeight = await list
    .locator(':scope > li')
    .first()
    .evaluate((el) => el.offsetHeight);
  assert.equal(box.client, rowHeight * 3, 'exactly three rows are visible');
  assert.ok(box.scroll > box.client, 'the rest scrolls inside the list');
  await shot(page, 'tabs-strip-rows');
  await worker.evaluate(() => chrome.storage.local.remove('tasksInTreeRows'));

  // The search opened by the shortcut: tasks and habits have their own lists there.
  const palette = await context.newPage();
  await palette.setViewportSize({ width: 560, height: 450 });
  await palette.goto(`chrome-extension://${id}/palette.html`);
  const find = palette.getByLabel('Find a workspace, folder or tab', { exact: true });
  await find.waitFor();
  await palette.locator('[data-search-filter="tasks"]').click();
  await palette.getByRole('option', { name: /Renew the passport/ }).waitFor();
  await shot(palette, 'palette-tasks');
  // Typing a new name offers to add it; Ctrl+Enter adds it without leaving the keyboard.
  await find.fill('Water the plants');
  await palette.locator('[data-add="task"]').waitFor();
  await shot(palette, 'palette-add');
  await find.press('Control+Enter');
  assert.match(await palette.locator('[data-search-note]').innerText(), /Water the plants/);
  await palette.getByRole('option', { name: /Water the plants/ }).waitFor();
  // The last rows offer what is typed as a task or as a habit.
  await palette.locator('[data-search-filter="all"]').click();
  await find.fill('Stretch');
  await palette.locator('[data-add="habit"]').click();
  await palette.locator('[role="option"]:not([data-add])', { hasText: 'Stretch' }).waitFor();
  await palette.locator('[data-search-filter="habits"][aria-pressed="true"]').waitFor();
  await shot(palette, 'palette-habits');
  // Ticking a habit right in the list.
  await palette.getByRole('button', { name: 'Complete Stretch' }).click();
  await palette.getByRole('button', { name: 'Mark Stretch not done' }).waitFor();
  const made = (await worker.evaluate(() => chrome.storage.local.get('sideBuddyTasks')))
    .sideBuddyTasks.tasks;
  assert.equal(made.find((t) => t.title === 'Water the plants').kind, 'task');
  assert.equal(made.find((t) => t.title === 'Stretch').kind, 'habit');
  // Searching by voice: the phrase is recorded, Gemini returns the words, the list follows.
  await palette.locator('[data-search-filter="all"]').click();
  await find.fill('');
  await palette.getByRole('button', { name: 'Search by voice' }).click();
  await palette.locator('[data-voice-search="listening"]').waitFor();
  await shot(palette, 'palette-listening');
  // A recording shorter than a third of a second counts as a stray click.
  await palette.waitForTimeout(800);
  await palette.getByRole('button', { name: 'Stop and search' }).click();
  await palette.waitForFunction(
    () => document.querySelector('[role=combobox]')?.value === 'passport',
  );
  assert.match(asked.contents[0].parts[1].text, /spoken search query/);
  assert.equal(asked.contents[0].parts[0].inlineData.mimeType, 'audio/wav');
  const found = palette.getByRole('option').first();
  assert.match(await found.getAttribute('id'), /^search-task:/);
  await shot(palette, 'palette-voice-result');
  // Enter on a task opens it in the panel's editor.
  await find.press('Enter');
  const shown = page.getByRole('dialog').getByLabel('Task name');
  await shown.waitFor();
  assert.equal(await shown.inputValue(), 'Renew the passport');
  await page.keyboard.press('Escape');
  await palette.close().catch(() => {});

  // Inside a web page the overlay cannot use the microphone itself: the extension's
  // offscreen page records for it.
  await context.route('https://voice.test/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>Voice</title><h1>Page</h1>' }),
  );
  const site = await context.newPage();
  await site.goto('https://voice.test/');
  const paletteUrl = await worker.evaluate(() => chrome.runtime.getURL('/palette.html'));
  const js = ts
    .transpile(await readFile(path.join(root, 'core/page-palette.ts'), 'utf8'), {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
    })
    .replace('export function', 'function');
  await site.evaluate(
    ({ js, url, origin }) => {
      new Function(js + ';mountPalette(arguments[0], arguments[1]);')(url, origin);
    },
    { js, url: paletteUrl, origin: `chrome-extension://${id}` },
  );
  let frame;
  for (let i = 0; i < 100 && !frame; i++) {
    frame = site.frames().find((f) => f.url().endsWith('/palette.html'));
    if (!frame) await site.waitForTimeout(100);
  }
  assert.ok(frame, 'the overlay opened');
  asked = undefined;
  await frame.getByRole('button', { name: 'Search by voice' }).click();
  await frame.locator('[data-voice-search="listening"]').waitFor();
  assert.ok(await worker.evaluate(() => chrome.offscreen.hasDocument()), 'the recorder is open');
  await site.waitForTimeout(800);
  await frame
    .getByRole('button', { name: 'Stop and search' })
    .click()
    .catch(() => {});
  await frame.waitForFunction(
    () => document.querySelector('[role=combobox]')?.value === 'passport',
  );
  assert.equal(asked.contents[0].parts[0].inlineData.mimeType, 'audio/wav');
  await shot(site, 'overlay-voice-result');
  await site.close();

  // Switching the feature off hides it everywhere and keeps the tasks.
  await worker.evaluate(() => chrome.storage.local.set({ tasksEnabled: false }));
  await strip.waitFor({ state: 'detached' });
  assert.equal(await page.getByRole('button', { name: /^Tasks/ }).count(), 0);
  const kept = await worker.evaluate(() => chrome.storage.local.get('sideBuddyTasks'));
  assert.equal(kept.sideBuddyTasks.tasks.length, 10);
  console.log('Tasks browser check passed');
} finally {
  await context.close();
}
