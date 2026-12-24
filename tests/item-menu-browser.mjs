import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';

// The item menu (sticky title and closing bar, toggle buttons, one-step Remove) and
// dragging between the tree and the pinned grid.
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3'),
  profile = await makeTempDir('nested-item-menu-');
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 360, height: 520 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Menu fixture</title>' }),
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
  const read = () => cmd({ type: 'read' });
  const until = async (check, message) => {
    for (let i = 0; i < 80; i++) {
      if (check(await read())) return;
      await page.waitForTimeout(100);
    }
    assert.fail(message);
  };

  // One open pinned tab, one open tab in the tree, and saved links to drag around.
  await worker.evaluate(async () => {
    await chrome.tabs.create({ url: 'https://pinned.test/', active: false, pinned: true });
    await chrome.tabs.create({ url: 'https://open.test/', active: false });
  });
  let s;
  for (;;) {
    s = await cmd({ type: 'reconcile' });
    if (
      ['https://pinned.test/', 'https://open.test/'].every((url) =>
        s.nodes.some((n) => n.url === url && s.bindings.some((b) => b.nodeId === n.id)),
      )
    )
      break;
    await page.waitForTimeout(100);
  }
  const byUrl = (state, url) => state.nodes.find((n) => n.url === url);
  const pinnedId = byUrl(s, 'https://pinned.test/').id;
  for (const name of ['Saved one', 'Saved two'])
    await cmd({
      type: 'create',
      kind: 'tab',
      title: name,
      url: `https://${name.toLowerCase().replace(' ', '-')}.test/`,
    });
  s = await cmd({ type: 'create', kind: 'folder', title: 'Target' });
  const savedOne = s.nodes.find((n) => n.title === 'Saved one').id,
    savedTwo = s.nodes.find((n) => n.title === 'Saved two').id,
    folder = s.nodes.find((n) => n.title === 'Target').id;
  await cmd({ type: 'pin', id: savedTwo, pinned: true });

  const tile = (nodeId) => page.locator(`[data-pinned-node-id="${nodeId}"]`);
  const row = (nodeId) => page.locator(`[data-node-id="${nodeId}"]`);
  const menu = page.getByRole('region', { name: 'Selected item', exact: true });
  await tile(pinnedId).waitFor();

  // ---- The menu of an open pinned tab ----
  await tile(pinnedId).locator('button[data-drag-surface]').click({ button: 'right' });
  await menu.waitFor();
  for (const name of ['Unpin', 'Duplicate'])
    await menu.getByRole('button', { name, exact: true }).waitFor();
  // At its saved address the section says so instead of offering a no-op.
  await menu.getByText('At saved address', { exact: true }).waitFor();
  assert.equal(await menu.getByRole('button', { name: 'Go to saved address' }).count(), 0);
  assert.equal(await menu.getByRole('button', { name: 'Update saved address' }).count(), 0);
  await menu.getByRole('button', { name: 'Forget saved address', exact: true }).waitFor();
  // Editing is one action in the same column; the field opens in place and Cancel folds it back.
  const editHome = menu.getByRole('button', { name: 'Edit saved address', exact: true });
  const homeField = menu.getByLabel('Address', { exact: true });
  const focusedName = () => page.evaluate(() => document.activeElement?.textContent ?? '');
  await editHome.click();
  await homeField.waitFor();
  // While editing, only the field and its Cancel / Save show.
  assert.equal(await menu.getByRole('button', { name: 'Forget saved address' }).count(), 0);
  await menu.getByRole('button', { name: 'Cancel', exact: true }).click();
  await editHome.waitFor();
  assert.equal(await focusedName(), 'Edit saved address', 'Cancel returns focus to Edit');
  // Esc in the field closes the editor, not the menu.
  await editHome.click();
  await homeField.press('Escape');
  await editHome.waitFor();
  await menu.waitFor();
  assert.equal(await focusedName(), 'Edit saved address', 'Esc returns focus to Edit');
  // The note hides while editing; Save stays off until the address changes; Enter saves.
  await editHome.click();
  assert.equal(await menu.getByText('At saved address', { exact: true }).count(), 0);
  assert.ok(await menu.getByRole('button', { name: 'Save', exact: true }).isDisabled());
  for (const url of ['https://pinned.test/elsewhere', 'https://pinned.test/']) {
    if (!(await homeField.count())) await editHome.click();
    await homeField.fill(url);
    await homeField.press('Enter');
    await editHome.waitFor();
    await until(
      (state) => state.nodes.find((n) => n.id === pinnedId).home?.url === url,
      `Saved ${url}`,
    );
    assert.equal(await focusedName(), 'Edit saved address', 'Save returns focus to Edit');
  }
  for (const name of ['Keep open', 'Never sleep'])
    await menu.getByRole('switch', { name, exact: true }).waitFor();
  // Rules skip a tab with a saved address, so its menu has no switch for them.
  assert.equal(await menu.getByRole('switch', { name: 'Follow rules', exact: true }).count(), 0);
  const star = menu.getByRole('switch', { name: 'Favorite', exact: true });
  await star.click();
  await until((state) => byUrl(state, 'https://pinned.test/').favorite === true, 'Star favorites');

  // The title bar and the closing bar stay in view however far the menu is scrolled.
  const scroller = menu.locator('xpath=..');
  const inView = async () => {
    const box = await scroller.boundingBox();
    for (const name of ['Close item details', 'Save & close', 'Remove']) {
      const b = await menu.getByRole('button', { name, exact: true }).boundingBox();
      assert.ok(
        b && b.y >= box.y - 1 && b.y + b.height <= box.y + box.height + 1,
        `${name} stays inside the menu`,
      );
    }
  };
  assert.ok(
    await scroller.evaluate((el) => el.scrollHeight > el.clientHeight + 20),
    'The menu is taller than its popover in this viewport',
  );
  await inView();
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({ path: path.join(root, 'screenshots/item-menu-top.png') });
  await scroller.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await inView();
  await page.screenshot({ path: path.join(root, 'screenshots/item-menu-bottom.png') });

  // Kept open: the closing actions stay where they are, switched off.
  await menu.getByRole('switch', { name: 'Keep open', exact: true }).click();
  await menu.getByText('Kept open. Turn off Keep open to close it.').waitFor();
  assert.equal(await menu.getByRole('button', { name: 'Remove', exact: true }).isDisabled(), true);
  await menu.getByRole('switch', { name: 'Keep open', exact: true }).click();
  await until((state) => !byUrl(state, 'https://pinned.test/').keepOpen, 'Keep open turns off');

  // Remove closes the open pinned tab and deletes its entry in one step.
  await menu.getByRole('button', { name: 'Remove', exact: true }).click();
  await until((state) => !state.nodes.some((n) => n.id === pinnedId), 'Remove deletes the entry');
  assert.equal(
    await worker.evaluate(() =>
      chrome.tabs.query({ url: 'https://pinned.test/' }).then((t) => t.length),
    ),
    0,
    'Remove closed the Chrome tab too',
  );

  // A saved link has nothing to close, but Remove is still there.
  await row(savedOne).getByRole('button', { name: 'Saved one', exact: true }).click({
    button: 'right',
  });
  await menu.waitFor();
  assert.equal(
    await menu.getByRole('button', { name: 'Save & close', exact: true }).isDisabled(),
    true,
  );
  assert.equal(await menu.getByRole('button', { name: 'Remove', exact: true }).isEnabled(), true);
  await menu.getByRole('button', { name: 'Close item details', exact: true }).click();

  // A folder keeps Archive and Delete in the closing bar.
  await row(folder).getByRole('button', { name: 'Target', exact: true }).click({ button: 'right' });
  await menu.waitFor();
  await menu.getByRole('button', { name: 'Archive folder', exact: true }).waitFor();
  await menu.getByRole('button', { name: 'Delete', exact: true }).waitFor();
  await page.screenshot({ path: path.join(root, 'screenshots/item-menu-folder.png') });
  await menu.getByRole('button', { name: 'Close item details', exact: true }).click();

  // ---- Dragging between the tree and the pinned grid ----
  const drag = async (from, to) => {
    const a = await from.boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 10, a.y + a.height / 2, { steps: 3 });
    // The grid shows its spare rows while something is dragged, which moves the tree:
    // follow the target the way a hand would, until it stops moving.
    let b = await to.boundingBox();
    for (let i = 0; i < 20; i++) {
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 });
      await page.waitForTimeout(150);
      const next = await to.boundingBox();
      if (Math.abs(next.y - b.y) < 0.5 && i > 1) break;
      b = next;
    }
    await page.mouse.move(b.x + b.width / 2 + 1, b.y + b.height / 2);
    await page.waitForTimeout(200);
    await page.mouse.up();
  };
  // A row dropped on a grid cell is pinned into that cell.
  await drag(
    row(savedOne).getByRole('button', { name: 'Saved one', exact: true }),
    page.locator('[data-pin-cell="3:0"]'),
  );
  await until((state) => {
    const n = state.nodes.find((a) => a.id === savedOne);
    return n.home?.pinned === true && n.pinTile?.x === 3 && n.pinTile?.y === 0;
  }, 'A row dropped on the grid is pinned where it landed');
  await tile(savedOne).waitFor();

  // A tile dropped on a folder row is unpinned and moved into the folder.
  await drag(
    tile(savedTwo).locator('button[data-drag-surface]'),
    row(folder).getByRole('button', { name: 'Target', exact: true }),
  );
  await until((state) => {
    const n = state.nodes.find((a) => a.id === savedTwo);
    return n.home?.pinned === false && n.parentId === folder;
  }, 'A tile dropped into the tree is unpinned and moved there');
  await tile(savedTwo).waitFor({ state: 'detached' });

  assert.deepEqual(errors, []);
  console.log(
    'PASS: item menu sticky bars, toggle buttons, favorite star, one-step Remove, and dragging rows into the pinned grid and tiles back into the tree.',
  );
} finally {
  await context.close();
}
