import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
// Pinned grid: a tile dropped on another trades places with it (the rest of the grid stays),
// edit mode shows the cells, resize and unpin handles and an inline columns/rows toolbar.
// With tests/fixtures/local/full-backup.json present (a personal full backup, gitignored),
// the scenario runs on that real layout; otherwise it seeds its own pins.
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3'),
  fixture =
    process.env.PINNED_GRID_FIXTURE ?? path.join(root, 'tests/fixtures/local/full-backup.json'),
  shots = path.join(root, '.artifacts/pinned-grid'),
  profile = await mkdtemp(path.join(tmpdir(), 'nested-pinned-grid-'));
await mkdir(shots, { recursive: true });
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 400, height: 900 },
});
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
try {
  context.setDefaultTimeout(15000);
  await context.route('http*://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Grid fixture</title>' }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker')),
    id = new URL(worker.url()).host;
  const page = await context.newPage(),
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
  const usingFixture = existsSync(fixture);
  if (usingFixture) {
    await page.getByRole('button', { name: 'General settings', exact: true }).click();
    await page.getByRole('button', { name: 'Data', exact: true }).click();
    const controls = page.getByLabel('Full backup', { exact: true });
    await controls.getByLabel('Full backup file', { exact: true }).setInputFiles({
      name: 'full.json',
      mimeType: 'application/json',
      buffer: await readFile(fixture),
    });
    await controls
      .getByRole('checkbox', {
        name: 'I reviewed this backup and want to replace my extension data.',
        exact: true,
      })
      .check();
    await controls.getByRole('button', { name: 'Confirm full restore', exact: true }).click();
    await controls
      .getByRole('button', { name: 'Reload panel', exact: true })
      .click({ timeout: 60000 });
    await page.getByLabel('Workspace folders and tabs').waitFor();
  } else {
    for (let i = 0; i < 8; i++)
      await cmd({
        type: 'create',
        kind: 'tab',
        parentId: 'inbox',
        title: `Pin ${i}`,
        url: `https://grid.test/${i}`,
      });
    const s = await cmd({ type: 'read' });
    for (const n of s.nodes.filter((n) => n.title?.startsWith('Pin ')))
      await cmd({ type: 'pin', id: n.id, pinned: true });
    await page.reload();
    await page.getByLabel('Workspace folders and tabs').waitFor();
  }
  // Tiles as drawn: read from the grid, so the test checks what the user sees.
  const tiles = () =>
    page.$$eval('[data-pin-grid] > [data-pinned-node-id]', (els) =>
      Object.fromEntries(
        els.map((el) => {
          const [cx, , cw] = el.style.gridColumn.split(/[\s/]+/).filter(Boolean);
          const [ry, , rh] = el.style.gridRow.split(/[\s/]+/).filter(Boolean);
          return [
            el.dataset.pinnedNodeId,
            { x: Number(cx) - 1, y: Number(ry) - 1, w: Number(cw), h: Number(rh) },
          ];
        }),
      ),
    );
  const settle = async (check, label) => {
    for (let i = 0; i < 40; i++) {
      if (check(await tiles())) return;
      await page.waitForTimeout(100);
    }
    await page.screenshot({ path: path.join(shots, `fail-${label}.png`) });
    assert.fail(`${label}: ${JSON.stringify(await tiles())}`);
  };
  const noOverlap = (all) => {
    const list = Object.values(all);
    return list.every((a, i) => list.slice(i + 1).every((b) => !overlaps(a, b)));
  };
  await page.locator('[data-pin-grid] [data-pinned-node-id]').first().waitFor();
  const before = await tiles();
  assert.ok(Object.keys(before).length >= 4, 'needs at least four pinned tiles');
  assert.ok(noOverlap(before));
  await page.screenshot({ path: path.join(shots, '1-start.png') });

  const drag = async (fromId, to) => {
    // Wait for the grid to stop moving (edit mode toggles slide the toolbar and an extra row).
    const tile = page.locator(`[data-pin-grid] > [data-pinned-node-id="${fromId}"]`);
    let box = await tile.boundingBox();
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(80);
      const next = await tile.boundingBox();
      if (next.x === box.x && next.y === box.y && next.height === box.height) break;
      box = next;
    }
    const cell = await page.locator(`[data-pin-cell="${to.x}:${to.y}"]`).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 10, { steps: 4 });
    await page.mouse.move(cell.x + cell.width / 2, cell.y + cell.height / 2, { steps: 12 });
    return async () => {
      await page.mouse.up();
    };
  };
  // Two same-sized tiles: one dropped on the other swaps them, nothing else moves.
  const ones = Object.entries(before).filter(([, t]) => t.w === 1 && t.h === 1);
  assert.ok(ones.length >= 2, 'needs two 1×1 tiles');
  const [[a, ta], [b, tb]] = [ones[0], ones.at(-1)];

  // Edit mode: cells, toolbar and handles appear.
  await page.getByRole('button', { name: 'Edit pinned layout', exact: true }).click();
  await page.getByRole('toolbar', { name: 'Pinned grid layout' }).waitFor();
  await page.waitForTimeout(600); // the toolbar slides open and moves the grid down
  assert.ok((await page.locator('[data-pin-resize]').count()) >= Object.keys(before).length);
  await page.screenshot({ path: path.join(shots, '2-edit-mode.png') });

  const drop = await drag(a, tb);
  // While dragging, the tile it lands on already shows in the spot being left.
  await settle((t) => t[b].x === ta.x && t[b].y === ta.y, 'live swap preview');
  await page.screenshot({ path: path.join(shots, '3-dragging.png') });
  const previewed = await tiles();
  await drop();
  // Right after release the grid keeps the previewed layout: no jump back while saving.
  assert.deepEqual(await tiles(), previewed);
  await settle(
    (t) =>
      t[a].x === tb.x &&
      t[a].y === tb.y &&
      t[b].x === ta.x &&
      t[b].y === ta.y &&
      Object.entries(before).every(
        ([k, v]) => k === a || k === b || JSON.stringify(t[k]) === JSON.stringify(v),
      ),
    'swap',
  );
  // Clicking a tile in edit mode does not open it.
  const pagesBefore = context.pages().length;
  await page.locator(`[data-pin-grid] > [data-pinned-node-id="${a}"] [data-drag-surface]`).click();
  await page.waitForTimeout(300);
  assert.equal(context.pages().length, pagesBefore);

  // Resize by the corner handle: grow a 1×1 one column wider.
  const grown = await tiles();
  const target = Object.entries(grown).find(
    ([, t]) =>
      t.w === 1 &&
      t.h === 1 &&
      t.x < Object.values(grown).reduce((m, v) => Math.max(m, v.x + v.w), 0) - 1,
  );
  const [rid, rt] = target;
  const handle = page.locator(`[data-pin-grid] > [data-pinned-node-id="${rid}"] [data-pin-resize]`);
  const hb = await handle.boundingBox();
  const next = await page.locator(`[data-pin-cell="${rt.x + 1}:${rt.y}"]`).boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(next.x + next.width - 4, next.y + next.height - 4, { steps: 10 });
  await page.mouse.up();
  await settle((t) => t[rid].w === 2 && t[rid].h === 1 && noOverlap(t), 'resize');
  await page.screenshot({ path: path.join(shots, '4-resized.png') });
  // The handle works from the saved size, so wait for the save before the next step.
  for (let i = 0; i < 40; i++) {
    if ((await cmd({ type: 'read' })).nodes.find((n) => n.id === rid).pinTile?.w === 2) break;
    await page.waitForTimeout(100);
  }
  // Keyboard: arrow left on the handle shrinks it back.
  await handle.focus();
  await page.keyboard.press('ArrowLeft');
  await settle((t) => t[rid].w === 1 && noOverlap(t), 'keyboard resize');

  // Inline toolbar changes the grid without opening the settings popover.
  const columns = await page.getByRole('group', { name: 'Columns' }).locator('output').innerText();
  await page.getByRole('button', { name: 'Increase columns', exact: true }).click();
  await page.waitForFunction(
    (c) => document.querySelector('[role=toolbar] [role=group] output')?.textContent === String(c),
    Number(columns) + 1,
  );
  await page.getByRole('button', { name: 'Decrease columns', exact: true }).click();
  await page.waitForFunction(
    (c) => document.querySelector('[role=toolbar] [role=group] output')?.textContent === String(c),
    Number(columns),
  );

  // Esc leaves edit mode.
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: 'Edit pinned layout', exact: true })
    .waitFor({ state: 'attached' });
  assert.equal(await page.locator('[data-pin-resize]').count(), 0);
  await page.waitForTimeout(600); // the toolbar slides closed and moves the grid up

  // Outside edit mode a drop still swaps rather than reflowing the grid.
  const now = await tiles();
  const drop2 = await drag(b, now[a]);
  await drop2();
  await settle(
    (t) => t[b].x === now[a].x && t[b].y === now[a].y && t[a].x === now[b].x && t[a].y === now[b].y,
    'swap outside edit mode',
  );
  await page.screenshot({ path: path.join(shots, '5-done.png') });
  assert.deepEqual(errors, []);
  console.log(
    `Pinned grid edit: swap, live preview, resize handle, keyboard resize, toolbar and Esc passed (${usingFixture ? 'personal backup fixture' : 'seeded pins'}).`,
  );
} finally {
  await context.close();
}
