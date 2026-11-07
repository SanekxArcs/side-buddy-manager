// UI screenshot harness. Run after npm run build:
//   node tests/ui-screenshots.mjs [label]
// Restores a real full backup through Settings > Data, then captures the main panel
// states to .artifacts/ui/<label>/. Captures whose selectors fail are skipped, not fatal.
import { chromium } from 'playwright';
import { mkdtemp, mkdir, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const extension = path.join(root, '.output/chrome-mv3');
const label = process.argv[2] ?? 'run';
const out = path.join(root, '.artifacts/ui', label);
const backupFile =
  process.env.NESTED_BACKUP ??
  'C:/Users/Sanekx Arcs/.t3/userdata/attachments/1ce6f0e2-c374-48ac-aba1-248bbb33b02f-f7567828-676f-4950-9ea5-9b99b6dd92db-json.json';
const PANEL = { width: 340, height: 760 };
await mkdir(out, { recursive: true });

const profile = await mkdtemp(path.join(tmpdir(), 'nested-ui-shots-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: PANEL,
});
context.setDefaultTimeout(8000);
const produced = [];
const skipped = [];
const errors = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const tree = () => page.getByLabel('Workspace folders and tabs');
  const waitTree = async () => {
    await tree().waitFor();
    await sleep(300);
  };
  const command = async (command) => {
    const result = await page.evaluate(
      (command) => chrome.runtime.sendMessage({ channel: 'nested-tabs', command }),
      command,
    );
    if (!result?.ok) throw new Error(result?.error ?? 'command failed');
    return result.value;
  };
  const setTheme = async (theme) => {
    await page.evaluate((theme) => {
      localStorage.setItem('nested-theme', theme);
      localStorage.removeItem('nested-accent');
    }, theme);
    await page.reload();
    await waitTree();
    await sleep(600);
  };
  const shot = async (name) => {
    await sleep(250);
    await page.screenshot({ path: path.join(out, name), animations: 'disabled' });
    produced.push(name);
    console.log(`captured ${name}`);
  };
  const escape = async () => {
    await page.keyboard.press('Escape');
    await sleep(300);
  };
  /** Runs a capture; failures are logged and the panel is reset for the next one. */
  const capture = async (name, fn) => {
    try {
      await fn();
    } catch (error) {
      const reason = String(error.message ?? error).split('\n')[0];
      skipped.push({ name, reason });
      console.log(`skipped ${name}: ${reason}`);
      try {
        await page.keyboard.press('Escape');
        await page.keyboard.press('Escape');
        await sleep(200);
      } catch {}
    }
  };

  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await waitTree();

  // 1. Restore the real backup through Settings > Data.
  console.log('Restoring backup…');
  await page.getByRole('button', { name: 'General settings', exact: true }).click();
  await page.getByRole('button', { name: 'Data', exact: true }).click();
  const controls = page.getByLabel('Full backup', { exact: true });
  await controls.getByLabel('Full backup file', { exact: true }).setInputFiles(backupFile);
  const confirm = controls.getByRole('button', { name: 'Confirm full restore', exact: true });
  await confirm.waitFor({ timeout: 30000 });
  await controls
    .getByRole('checkbox', {
      name: 'I reviewed this backup and want to replace my extension data.',
      exact: true,
    })
    .check();
  await confirm.click();
  await controls
    .getByRole('button', { name: 'Reload panel', exact: true })
    .click({ timeout: 60000 });
  await waitTree();
  await page.reload();
  await waitTree();
  await setTheme('dark');

  // 2. Pick a rich workspace: most folders, then most tabs.
  let state = await command({ type: 'read' });
  const nodes = state.nodes;
  const childrenOf = (id) => nodes.filter((n) => n.parentId === id);
  const score = (ws) => {
    let folders = 0,
      tabs = 0;
    const walk = (id) => {
      for (const c of childrenOf(id)) {
        if (c.type === 'folder') {
          folders++;
          walk(c.id);
        } else tabs++;
      }
    };
    walk(ws.id);
    return folders * 10 + Math.min(tabs, 30);
  };
  const workspaces = nodes.filter((n) => n.type === 'workspace');
  const rich = workspaces.sort((a, b) => score(b) - score(a))[0];
  console.log(`Workspace: ${rich.title}`);
  if (rich.id !== (await page.evaluate(() => localStorage.getItem('nested-workspace')))) {
    await page.getByRole('combobox', { name: 'Workspace', exact: true }).click();
    await page.locator(`[role="option"][data-value="${rich.id}"]`).click();
    await sleep(300);
  }
  // Expand the first few collapsed folders so nesting is visible.
  const folders = nodes.filter((n) => n.type === 'folder' && n.parentId === rich.id);
  for (const folder of folders.slice(0, 3))
    if (!folder.expanded) await command({ type: 'edit', id: folder.id, expanded: true });
  await sleep(300);
  // Open a few saved links so some rows are live.
  const savedLinks = nodes.filter(
    (n) => n.type === 'tab' && n.url && /^https?:/.test(n.url) && !/youtube|music\./.test(n.url),
  );
  const inView = (n) => n.parentId === rich.id || folders.some((f) => f.id === n.parentId);
  let opened = 0;
  for (const link of savedLinks.filter(inView)) {
    if (opened >= 4) break;
    const row = page.locator(`[data-node-id="${link.id}"] button.row-title`);
    if (!(await row.count())) continue;
    try {
      await row.first().click({ timeout: 3000 });
      opened++;
      await sleep(400);
      await page.bringToFront();
    } catch (error) {
      console.log(`could not open ${link.title}: ${String(error.message).split('\n')[0]}`);
    }
  }
  console.log(`Opened ${opened} saved links as live tabs`);
  await page.bringToFront();
  await sleep(1500);
  state = await command({ type: 'read' });
  const live = new Set(state.bindings.map((b) => b.nodeId));
  const visibleRow = async (predicate) => {
    for (const n of state.nodes.filter(predicate)) {
      const row = page.locator(`[data-node-id="${n.id}"]`);
      if ((await row.count()) && (await row.first().isVisible())) return n;
    }
    throw new Error('no matching visible row');
  };
  const scrollTop = () => page.getByTestId('tab-list-scroll').evaluate((el) => (el.scrollTop = 0));

  // 3. Captures.
  await scrollTop();
  await capture('01-tree-dark.png', () => shot('01-tree-dark.png'));
  await capture('02-tree-light.png', async () => {
    await setTheme('light');
    await shot('02-tree-light.png');
  });
  await capture('03-tree-amoled.png', async () => {
    await setTheme('amoled');
    await shot('03-tree-amoled.png');
  });
  await setTheme('dark');
  await scrollTop();

  await capture('04-row-menu.png', async () => {
    const n = await visibleRow((n) => n.type === 'tab' && !live.has(n.id) && inView(n));
    await page.getByRole('button', { name: `Menu for ${n.title}`, exact: true }).click();
    await page.getByRole('dialog').waitFor();
    await shot('04-row-menu.png');
    await escape();
  });
  await capture('05-folder-menu.png', async () => {
    const n = await visibleRow((n) => n.type === 'folder');
    await page.getByRole('button', { name: `Menu for ${n.title}`, exact: true }).click();
    await page.getByRole('dialog').waitFor();
    await shot('05-folder-menu.png');
    await escape();
  });
  await capture('06-workspace-switcher.png', async () => {
    await page.getByRole('combobox', { name: 'Workspace', exact: true }).click();
    await page.getByRole('listbox').waitFor();
    await shot('06-workspace-switcher.png');
    await escape();
  });
  await capture('07-search.png', async () => {
    const sample = state.nodes.find((n) => n.type === 'tab' && /\w{4,}/.test(n.title));
    const query = sample.title.match(/[A-Za-z]{4,}/)?.[0] ?? sample.title.slice(0, 4);
    await page
      .getByRole('button', { name: 'Search everything · Alt+Shift+K', exact: true })
      .click();
    await page.getByLabel('Find a workspace, folder or tab').fill(query);
    await page.getByRole('option').first().waitFor();
    await sleep(400);
    await shot('07-search.png');
    await escape();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
  });
  for (const [file, section] of [
    ['08-settings-appearance.png', 'Appearance'],
    ['09-settings-behaviour.png', 'Behaviour'],
    ['10-settings-data.png', 'Data'],
    ['11-settings-about.png', 'About'],
  ])
    await capture(file, async () => {
      if (!(await page.getByRole('dialog').count()))
        await page.getByRole('button', { name: 'General settings', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await dialog.waitFor();
      await dialog
        .getByLabel('Settings sections')
        .getByRole('button', { name: section, exact: true })
        .click();
      await dialog.getByRole('heading', { name: section, exact: true }).waitFor();
      await sleep(400);
      await shot(file);
    });
  await escape();
  await page
    .getByRole('dialog')
    .waitFor({ state: 'hidden' })
    .catch(() => {});

  await capture('12-tracker.png', async () => {
    await page
      .getByRole('navigation', { name: 'Panel views' })
      .getByRole('button', { name: 'Tracker', exact: true })
      .click();
    await page.getByRole('region', { name: 'Activity tracker' }).waitFor();
    await sleep(500);
    await shot('12-tracker.png');
    await page
      .getByRole('navigation', { name: 'Panel views' })
      .getByRole('button', { name: 'Tabs', exact: true })
      .click();
    await waitTree();
  });
  await capture('13-multi-select.png', async () => {
    const rows = [];
    for (const n of state.nodes.filter((n) => n.type === 'tab' && inView(n))) {
      const row = page.locator(`[data-node-id="${n.id}"] button.row-title`);
      if ((await row.count()) && (await row.first().isVisible())) rows.push(row.first());
      if (rows.length === 2) break;
    }
    if (rows.length < 2) throw new Error('fewer than two visible tab rows');
    for (const row of rows) await row.click({ modifiers: ['Control'] });
    await page.getByRole('button', { name: 'Clear selection', exact: true }).waitFor();
    await sleep(400);
    await shot('13-multi-select.png');
    await page.getByRole('button', { name: 'Clear selection', exact: true }).click();
  });
  await capture('14-new-folder-dialog.png', async () => {
    await page.getByRole('button', { name: 'Folder', exact: true }).click();
    await page.getByRole('dialog').waitFor();
    await page.getByRole('textbox', { name: 'Name', exact: true }).waitFor();
    await shot('14-new-folder-dialog.png');
    await escape();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
  });
  await capture('15-wide-tree-dark.png', async () => {
    await page.setViewportSize({ width: 420, height: 760 });
    await sleep(400);
    await scrollTop();
    await shot('15-wide-tree-dark.png');
  });
  await capture('16-narrow-tree-dark.png', async () => {
    await page.setViewportSize({ width: 260, height: 760 });
    await sleep(400);
    await scrollTop();
    await shot('16-narrow-tree-dark.png');
  });
  await page.setViewportSize(PANEL);
  await capture('17-empty-workspace.png', async () => {
    await page.getByRole('button', { name: 'New workspace', exact: true }).click();
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Screenshot workspace');
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    const ws = (await command({ type: 'read' })).nodes.find(
      (n) => n.title === 'Screenshot workspace',
    );
    await page.getByRole('combobox', { name: 'Workspace', exact: true }).click();
    await page.locator(`[role="option"][data-value="${ws.id}"]`).click();
    await sleep(500);
    await shot('17-empty-workspace.png');
  });
} catch (error) {
  console.error('Fatal:', error);
  process.exitCode = 1;
} finally {
  await context.close();
}

// Contact sheet for humans.
const pngs = (await readdir(out)).filter((f) => f.endsWith('.png')).sort();
const html = `<!doctype html><meta charset="utf-8"><title>UI screenshots · ${label}</title>
<style>body{font:13px system-ui;background:#1c1c1e;color:#eee;margin:16px}
.grid{display:flex;flex-wrap:wrap;gap:16px}figure{margin:0}img{max-width:340px;border:1px solid #444;background:#000}
figcaption{margin-top:4px;color:#aaa}</style>
<h1>${label}</h1><div class="grid">${pngs
  .map((f) => `<figure><img src="${f}" alt="${f}"><figcaption>${f}</figcaption></figure>`)
  .join('')}</div>`;
await writeFile(path.join(out, 'contact-sheet.html'), html);

console.log(`\nOutput: ${out}`);
console.log(`Produced (${produced.length}): ${produced.join(', ')}`);
if (skipped.length) {
  console.log(`Skipped (${skipped.length}):`);
  for (const s of skipped) console.log(`  ${s.name}: ${s.reason}`);
} else console.log('Skipped: none');
if (errors.length) {
  console.log(`Page errors (${errors.length}):`);
  for (const e of errors) console.log(`  ${e}`);
} else console.log('Page errors: none');
