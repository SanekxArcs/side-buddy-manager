// End to end: a tab playing sound shows its speaker and media buttons in the panel, the
// buttons really drive the page (Chrome's executeScript, media-key handlers, volume), the
// background keeps a paused player listed, and Settings turns the buttons on and off.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
// Chrome cannot show the site-access prompt here, so a copy of the build has it granted.
const extension = await mkdtemp(path.join(tmpdir(), 'nested-media-ext-'));
await cp(path.join(root, '.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
manifest.host_permissions = ['http://*/*', 'https://*/*'];
await writeFile(path.join(extension, 'manifest.json'), JSON.stringify(manifest));
const profile = await mkdtemp(path.join(tmpdir(), 'nested-media-'));
const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: true,
  args: [
    `--disable-extensions-except=${extension}`,
    `--load-extension=${extension}`,
    '--autoplay-policy=no-user-gesture-required',
  ],
  viewport: { width: 320, height: 850 },
});
try {
  context.setDefaultTimeout(15000);
  await context.route('https://music.test/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      // A YouTube Music–like page: the player API and media-key handlers, no next button.
      body: `<title>Song video</title><div id="movie_player"></div>
        <script>
          const p = document.getElementById('movie_player');
          window.player = { state: 1, volume: 100 };
          Object.assign(p, {
            getPlayerState: () => player.state,
            playVideo: () => (player.state = 1),
            pauseVideo: () => (player.state = 2),
            getVolume: () => player.volume,
            setVolume: (v) => (player.volume = v),
            unMute: () => {},
            isMuted: () => false,
          });
          navigator.mediaSession.setActionHandler('nexttrack', () => (player.key = 'next'));
          navigator.mediaSession.setActionHandler('previoustrack', () => (player.key = 'previous'));
        </script>`,
    }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const music = await context.newPage();
  await music.goto('https://music.test/watch');
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/sidepanel.html`);
  await page.getByLabel('Workspace folders and tabs').waitFor();

  // Headless Chromium never reports sound, so the worker marks the music tab audible and
  // records it the way the tracker does on Chrome's audible update.
  const tabId = await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ url: 'https://music.test/*' });
    const query = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = async (q) =>
      (await query(q)).map((t) => (t.id === tab.id ? { ...t, audible: true } : t));
    await chrome.storage.session.set({ mediaTabs: { [tab.id]: 'music.test' } });
    return tab.id;
  });
  await page.evaluate(() =>
    chrome.runtime.sendMessage({ channel: 'nested-tabs', command: { type: 'reconcile' } }),
  );
  const speaker = page.getByRole('button', { name: 'Playing sound · switch to Song video' });
  await speaker.waitFor();
  await page.getByRole('button', { name: 'Show tabs playing sound' }).waitFor();
  const tracked = await worker.evaluate(() => chrome.storage.session.get('mediaTabs'));
  assert.equal(tracked.mediaTabs?.[tabId], 'music.test', 'background remembers the player');

  // Hover shows mute, and a hint while Media controls is off.
  await speaker.hover();
  await page.getByRole('button', { name: 'Mute tab' }).click();
  assert.equal(
    await worker.evaluate((id) => chrome.tabs.get(id).then((t) => t.mutedInfo.muted), tabId),
    true,
  );
  await page.getByText('Turn on Media controls in Settings for a volume bar.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Pause' }).count(), 0, 'off by default');

  await page.keyboard.press('Escape');
  const behaviour = async () => {
    await page.getByRole('button', { name: 'General settings', exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Settings sections' })
      .getByRole('button', { name: 'Behaviour', exact: true })
      .click();
  };
  await behaviour();
  await page.getByRole('switch', { name: 'Media controls' }).click();
  await page.keyboard.press('Escape');
  // The page-start hook is registered; a reload lets it catch the media-key handlers.
  await worker.evaluate(async () => {
    for (;;) {
      const s = await chrome.scripting.getRegisteredContentScripts();
      if (s.length) return;
      await new Promise((r) => setTimeout(r, 50));
    }
  });
  await music.reload();
  const tree = page.getByLabel('Workspace folders and tabs');
  await tree.getByRole('button', { name: 'Pause' }).waitFor();
  // Previous/next slide open on the left of play/pause, which must not move under the pointer.
  const rowPause = tree.getByRole('button', { name: 'Pause' });
  assert.equal(await tree.getByRole('button', { name: 'Next' }).count(), 0);
  await page.mouse.move(5, 845);
  await page.waitForTimeout(300);
  const before = await rowPause.boundingBox();
  await rowPause.hover();
  await tree.getByRole('button', { name: 'Previous' }).waitFor();
  await tree.getByRole('button', { name: 'Next' }).waitFor();
  await page.waitForTimeout(300);
  const after = await rowPause.boundingBox();
  assert.equal(Math.round(after.x), Math.round(before.x), 'pause stays in place on hover');
  const next = await tree.getByRole('button', { name: 'Next' }).boundingBox();
  assert.ok(next.x < after.x, 'next sits left of pause');
  // The buttons drive the page itself: next calls the media-key handler, pause the player.
  await tree.getByRole('button', { name: 'Next' }).click();
  await music.waitForFunction(() => window.player.key === 'next');
  await rowPause.hover();
  await tree.getByRole('button', { name: 'Previous' }).click();
  await music.waitForFunction(() => window.player.key === 'previous');
  await rowPause.click();
  await music.waitForFunction(() => window.player.state === 2);
  await tree.getByRole('button', { name: 'Play', exact: true }).click();
  await music.waitForFunction(() => window.player.state === 1);
  // Hovering the speaker gives a working volume bar.
  await speaker.hover();
  const volume = page.getByRole('slider', { name: 'Volume for Song video' });
  await volume.waitFor();
  await volume.fill('30');
  await music.waitForFunction(() => window.player.volume === 30);
  // Keyboard: focus inside the popover keeps it open when the pointer leaves, and Tab past
  // either end closes it back onto the speaker instead of leaving the panel.
  const active = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  await speaker.focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Unmute tab');
  await page.mouse.move(5, 845);
  await page.waitForTimeout(400);
  assert.equal(await active(), 'Unmute tab', 'pointer leaving keeps the focused popover open');
  await page.keyboard.press('Tab');
  assert.equal(await active(), 'Volume for Song video', 'Tab moves between mute and volume');
  await page.keyboard.press('Tab');
  await volume.waitFor({ state: 'detached' });
  assert.equal(await active(), 'Playing sound · switch to Song video', 'Tab past the end returns to the speaker');
  await page.waitForTimeout(100);
  assert.equal(await volume.count(), 0, 'the returned focus does not reopen the popover');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Unmute tab');
  await page.keyboard.press('Shift+Tab');
  await volume.waitFor({ state: 'detached' });
  assert.equal(await active(), 'Playing sound · switch to Song video', 'Shift+Tab from mute returns to the speaker');
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(5, 845);
  // The header carries the same controls next to its speaker.
  const header = page.locator('.media-host');
  await header.getByRole('button', { name: 'Pause' }).waitFor();
  assert.equal(await header.getByRole('button', { name: 'Next' }).count(), 0);
  await header.hover();
  await header.getByRole('button', { name: 'Next' }).waitFor();
  if (process.env.MEDIA_SHOT) {
    await page.screenshot({
      path: process.env.MEDIA_SHOT + '/header.png',
      clip: { x: 0, y: 0, width: 320, height: 240 },
    });
    await rowPause.hover();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: process.env.MEDIA_SHOT + '/row-hover.png',
      clip: { x: 0, y: 0, width: 320, height: 240 },
    });
  }

  // The sound list exposes the page volume directly and stays open while adjusting it.
  await page.getByRole('button', { name: 'Show tabs playing sound' }).click();
  const soundList = page
    .getByRole('dialog')
    .filter({ has: page.getByText('Playing sound', { exact: true }) });
  const listVolume = soundList.getByRole('slider', { name: 'Volume for Song video' });
  await listVolume.waitFor();
  assert.equal(await listVolume.inputValue(), '30');
  await listVolume.fill('65');
  await music.waitForFunction(() => window.player.volume === 65);
  assert.equal(await soundList.isVisible(), true, 'adjusting volume keeps the sound list open');
  await listVolume.focus();
  await page.keyboard.press('ArrowLeft');
  await music.waitForFunction(() => window.player.volume === 64);
  if (process.env.MEDIA_SHOT)
    await page.screenshot({ path: process.env.MEDIA_SHOT + '/sound-list.png' });
  await page.keyboard.press('Escape');

  // Settings → Always show the sound panel: the list stays open under the header, with a
  // mute switch that mutes the Chrome tab itself, and the header speaker steps aside.
  await behaviour();
  await page.getByRole('switch', { name: 'Always show the sound panel' }).click();
  await page.keyboard.press('Escape');
  const soundPanel = page.getByRole('region', { name: 'Playing sound' });
  await soundPanel.getByRole('slider', { name: 'Volume for Song video' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Show tabs playing sound' }).count(), 0);
  const mutedNow = async () =>
    (await worker.evaluate((id) => chrome.tabs.get(id), tabId)).mutedInfo?.muted;
  const until = async (want, message) => {
    for (let i = 0; i < 50 && (await mutedNow()) !== want; i++) await page.waitForTimeout(50);
    assert.equal(await mutedNow(), want, message);
  };
  // The speaker popover muted the tab earlier; the panel picks that up from Chrome.
  const unmute = soundPanel.getByRole('button', { name: 'Unmute Song video', exact: true });
  const mute = soundPanel.getByRole('button', { name: 'Mute Song video', exact: true });
  await unmute.waitFor();
  assert.equal(await unmute.getAttribute('aria-pressed'), 'true');
  await unmute.click();
  await until(false, 'unmuting from the panel');
  await mute.click();
  await until(true, 'the panel mutes the Chrome tab');
  await unmute.waitFor();
  if (process.env.MEDIA_SHOT)
    await page.screenshot({
      path: process.env.MEDIA_SHOT + '/sound-panel.png',
      clip: { x: 0, y: 0, width: 320, height: 260 },
    });
  await unmute.click();
  await until(false, 'unmuting from the panel');
  await behaviour();
  await page.getByRole('switch', { name: 'Always show the sound panel' }).click();
  await page.keyboard.press('Escape');
  await soundPanel.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Show tabs playing sound' }).waitFor();

  // Pinned: the tile carries a speaker badge and its right-click menu opens with controls.
  const reconcile = () =>
    page.evaluate(() =>
      chrome.runtime.sendMessage({ channel: 'nested-tabs', command: { type: 'reconcile' } }),
    );
  await worker.evaluate((id) => chrome.tabs.update(id, { pinned: true }), tabId);
  await reconcile();
  const tile = page.getByRole('button', { name: 'Switch to pinned Song video' });
  await tile.getByLabel('Playing sound').waitFor();
  await tile.click({ button: 'right' });
  const controls = page.getByRole('group', { name: 'Media controls for Song video' });
  await controls.waitFor();
  await music.evaluate(() => (window.player.key = ''));
  await controls.getByRole('button', { name: 'Next' }).click();
  await music.waitForFunction(() => window.player.key === 'next');
  await controls.getByRole('button', { name: 'Pause' }).click();
  await music.waitForFunction(() => window.player.state === 2);
  await controls.getByRole('button', { name: 'Play', exact: true }).click();
  await music.waitForFunction(() => window.player.state === 1);
  await controls.getByRole('slider', { name: 'Volume for Song video' }).fill('55');
  await music.waitForFunction(() => window.player.volume === 55);
  if (process.env.MEDIA_SHOT)
    await page.screenshot({
      path: process.env.MEDIA_SHOT + '/pinned.png',
      clip: { x: 0, y: 0, width: 320, height: 420 },
    });
  await page.keyboard.press('Escape');
  await worker.evaluate((id) => chrome.tabs.update(id, { pinned: false }), tabId);
  await reconcile();
  await speaker.waitFor();

  // A paused player (no longer audible) keeps a Play button while the tab stays on its site.
  await worker.evaluate(() => {
    globalThis.silent = true;
    const query = chrome.tabs.query;
    chrome.tabs.query = async (q) => (await query(q)).map((t) => ({ ...t, audible: false }));
  });
  await page.evaluate(() =>
    chrome.runtime.sendMessage({ channel: 'nested-tabs', command: { type: 'reconcile' } }),
  );
  await tree.getByRole('button', { name: 'Play', exact: true }).waitFor();
  assert.equal(await speaker.count(), 0, 'no speaker once the tab is silent');
  // Leaving the site drops the player.
  await context.route('https://other.test/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<title>Other</title>' }),
  );
  await music.goto('https://other.test/');
  await page.waitForFunction(async (id) => {
    const v = await chrome.storage.session.get('mediaTabs');
    return !(id in (v.mediaTabs ?? {}));
  }, tabId);

  // Turning the setting off removes the buttons.
  await behaviour();
  await page.getByRole('switch', { name: 'Media controls' }).click();
  await page.keyboard.press('Escape');
  assert.equal(await tree.getByRole('button', { name: /^(Play|Pause)$/ }).count(), 0);
  console.log('Media panel: speaker, mute, tracking and the Media controls switch work.');
} finally {
  await context.close();
}
