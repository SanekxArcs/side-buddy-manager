import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'),
  extension = path.join(root, '.output/chrome-mv3');
const profile = await mkdtemp(path.join(tmpdir(), 'nested-folder-reorder-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  viewport: { width: 300, height: 850 },
});
try {
  context.setDefaultTimeout(12000);
  await context.route('https://**/*', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Pinned project</title>' }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host,
    page = await context.newPage(),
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
  const folders = [];
  for (const title of ['Alpha', 'Bravo', 'Charlie', 'Delta']) {
    const s = await cmd({ type: 'create', kind: 'folder', title });
    folders.push(s.nodes.find((n) => n.title === title));
  }
  const [a, b, c, d] = folders;
  const row = (id) => page.locator(`[data-node-id="${id}"][data-tree-view="main"] .tree-row`);
  // New and moved rows ease into place; measure once nothing in the tree is moving.
  const settled = () =>
    page.waitForFunction(
      () =>
        new Promise((done) => {
          const tree = document.querySelector('[role="tree"]');
          const box = () =>
            JSON.stringify(
              [...tree.querySelectorAll('.tree-row')].map((r) => r.getBoundingClientRect().y),
            );
          const before = box();
          setTimeout(() => done(box() === before && !tree.querySelector('[data-exiting]')), 100);
        }),
    );
  const drag = async (from, to, zone) => {
    await page.bringToFront();
    await settled();
    const src = await row(from).boundingBox(),
      dst = await row(to).boundingBox();
    assert.ok(src && dst);
    const x = dst.x + dst.width / 2,
      y =
        zone === 'before'
          ? dst.y + 3
          : zone === 'after'
            ? dst.y + dst.height - 3
            : dst.y + dst.height / 2;
    await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
    await page.mouse.down();
    await page.mouse.move(src.x + src.width / 2 + 10, src.y + src.height / 2, { steps: 3 });
    await page.mouse.move(x, y, { steps: 20 });
    if (zone !== 'inside')
      await page.locator(`[data-node-id="${to}"] [data-drop-indicator="${zone}"]`).waitFor();
    await page.mouse.up();
    await page.waitForTimeout(80);
  };
  const waitOrder = async (parentId, expected) =>
    page.waitForFunction(
      async ({ parentId, expected }) => {
        const r = await chrome.runtime.sendMessage({
          channel: 'nested-tabs',
          command: { type: 'read' },
        });
        return (
          JSON.stringify(
            r.value.nodes
              .filter((n) => n.type === 'folder' && n.parentId === parentId)
              .sort((a, b) => a.position - b.position)
              .map((n) => n.id),
          ) === JSON.stringify(expected)
        );
      },
      { parentId, expected },
    );
  await drag(d.id, b.id, 'before');
  await waitOrder('inbox', [a.id, d.id, b.id, c.id]);
  await drag(a.id, b.id, 'after');
  await waitOrder('inbox', [d.id, b.id, a.id, c.id]);
  await drag(c.id, d.id, 'before');
  await waitOrder('inbox', [c.id, d.id, b.id, a.id]);
  await drag(c.id, a.id, 'after');
  await waitOrder('inbox', [d.id, b.id, a.id, c.id]);
  // Middle of a folder still nests; reorder the nested folder back between siblings.
  await drag(c.id, b.id, 'inside');
  await waitOrder(b.id, [c.id]);
  await drag(c.id, a.id, 'before');
  await waitOrder('inbox', [d.id, b.id, c.id, a.id]);
  // Reorder nested folders without needing a URL row as a separator.
  const nested = [];
  for (const title of ['One', 'Two', 'Three']) {
    const s = await cmd({ type: 'create', kind: 'folder', title, parentId: b.id });
    nested.push(s.nodes.find((n) => n.title === title));
  }
  await drag(nested[2].id, nested[1].id, 'before');
  await waitOrder(b.id, [nested[0].id, nested[2].id, nested[1].id]);
  await drag(nested[0].id, nested[1].id, 'after');
  await waitOrder(b.id, [nested[2].id, nested[1].id, nested[0].id]);
  await page.reload();
  await row(a.id).waitFor();
  await waitOrder('inbox', [d.id, b.id, c.id, a.id]);
  await waitOrder(b.id, [nested[2].id, nested[1].id, nested[0].id]);
  await mkdir(path.join(root, 'screenshots'), { recursive: true });
  await page.screenshot({
    path: path.join(root, 'screenshots/folder-reorder.png'),
    animations: 'disabled',
  });
  assert.deepEqual(errors, []);
  console.log(
    'PASS: real pointer reorder between adjacent folder-only rows, before/after in both directions, first/last positions, center nesting, move out of nested folder, nested sibling reorder, visible insertion lines and reload persistence.',
  );
} finally {
  await context.close();
}
