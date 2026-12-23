// End to end: a tab playing sound shows its speaker and media buttons in the panel, the
// buttons really drive the page (Chrome's executeScript, media-key handlers, volume), the
// background keeps a paused player listed, and Settings turns the buttons on and off.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { cp, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from './temp-dir.mjs';

const root = path.resolve(import.meta.dirname, '..');
// Chrome cannot show the site-access prompt here, so a copy of the build has it granted.
const extension = await makeTempDir('nested-media-ext-');
await cp(path.join(root, '.output/chrome-mv3'), extension, { recursive: true });
const manifest = JSON.parse(await readFile(path.join(extension, 'manifest.json'), 'utf8'));
manifest.host_permissions = ['http://*/*', 'https://*/*'];
await writeFile(path.join(extension, 'manifest.json'), JSON.stringify(manifest));
const profile = await makeTempDir('nested-media-');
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
    // Behaviour opens with its sections folded; the sound settings live in one of them.
    const media = page.getByRole('button', { name: /^Sound and media/ });
    if ((await media.getAttribute('aria-expanded')) !== 'true') await media.click();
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
  // The pointer is still where Settings was clicked; move it off the rows first.
  await page.mouse.move(5, 845);
  await page.waitForTimeout(300);
  assert.equal(await tree.getByRole('button', { name: 'Next' }).count(), 0);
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
  // The bar runs 0–1000 positions; linear, so 300 is 30 %.
  await volume.fill('300');
  await music.waitForFunction(() => window.player.volume === 30);
  // Keyboard: focus inside the popover keeps it open when the pointer leaves, and Tab past
  // either end closes it back onto the speaker instead of leaving the panel.
  const active = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  await speaker.focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('aria-label') === 'Unmute tab',
  );
  await page.mouse.move(5, 845);
  await page.waitForTimeout(400);
  assert.equal(await active(), 'Unmute tab', 'pointer leaving keeps the focused popover open');
  await page.keyboard.press('Tab');
  assert.equal(await active(), 'Volume for Song video', 'Tab moves between mute and volume');
  await page.keyboard.press('Tab');
  await volume.waitFor({ state: 'detached' });
  assert.equal(
    await active(),
    'Playing sound · switch to Song video',
    'Tab past the end returns to the speaker',
  );
  await page.waitForTimeout(100);
  assert.equal(await volume.count(), 0, 'the returned focus does not reopen the popover');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('aria-label') === 'Unmute tab',
  );
  await page.keyboard.press('Shift+Tab');
  await volume.waitFor({ state: 'detached' });
  assert.equal(
    await active(),
    'Playing sound · switch to Song video',
    'Shift+Tab from mute returns to the speaker',
  );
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
  assert.equal(await listVolume.inputValue(), '300');
  await listVolume.fill('650');
  await music.waitForFunction(() => window.player.volume === 65);
  assert.equal(await soundList.isVisible(), true, 'adjusting volume keeps the sound list open');
  await listVolume.focus();
  // Snapping is on by default: arrows move to the next 5 % mark.
  await page.keyboard.press('ArrowLeft');
  await music.waitForFunction(() => window.player.volume === 60);
  // Dragging the thumb slides a ruler out under the bar; letting go slides it back.
  const dragRuler = async (from, to, shot) => {
    const box = await listVolume.boundingBox();
    const y = box.y + box.height / 2;
    const ruler = soundList.locator('.volume-ruler[data-open]');
    assert.equal(await ruler.count(), 0, 'no ruler before dragging');
    await page.mouse.move(box.x + 8 + (box.width - 16) * from, y);
    await page.mouse.down();
    await ruler.waitFor();
    await page.mouse.move(box.x + 8 + (box.width - 16) * to, y, { steps: 5 });
    await page.waitForTimeout(250);
    if (process.env.MEDIA_SHOT)
      await soundList.screenshot({ path: process.env.MEDIA_SHOT + '/' + shot, scale: 'device' });
    const moved = (await listVolume.boundingBox()).y;
    assert.ok(Math.abs(moved - box.y) < 1, 'the ruler opens below without moving the bar');
    await page.mouse.up();
    await ruler.waitFor({ state: 'detached' });
  };
  await dragRuler(0.6, 0.5, 'ruler-linear.png');
  await music.waitForFunction(() => window.player.volume === 50);
  if (process.env.MEDIA_SHOT)
    await page.screenshot({ path: process.env.MEDIA_SHOT + '/sound-list.png' });
  await page.keyboard.press('Escape');

  // Snapping off and Custom mode: the left half covers 0–10 %, every percent counts.
  const settings = async (step) => {
    await behaviour();
    await step();
    await page.keyboard.press('Escape');
    await page
      .getByRole('navigation', { name: 'Settings sections' })
      .waitFor({ state: 'detached' });
  };
  const toggleSnap = () => page.getByRole('switch', { name: 'Snap volume to marks' }).click();
  const chooseMode = async (name) => {
    await page.getByRole('combobox', { name: 'Volume bar mode' }).click();
    await page.getByRole('option', { name, exact: true }).click();
    await page.getByRole('listbox').waitFor({ state: 'detached' });
  };
  const openList = async () => {
    await page.getByRole('button', { name: 'Show tabs playing sound' }).click();
    await listVolume.waitFor();
  };
  const shown = () => listVolume.getAttribute('aria-valuetext');
  await settings(async () => {
    await toggleSnap();
    await chooseMode('Custom');
  });
  await openList();
  await listVolume.fill('250');
  await music.waitForFunction(() => window.player.volume === 5);
  await listVolume.focus();
  await page.keyboard.press('ArrowRight');
  await music.waitForFunction(() => window.player.volume === 6);
  await listVolume.fill('760');
  await music.waitForFunction(() => window.player.volume === 57);
  await dragRuler(0.57, 0.25, 'ruler-fine.png');
  await music.waitForFunction(() => window.player.volume === 5);
  await page.keyboard.press('Escape');

  // Perceptual: switching keeps the page volume and shows the bar position instead.
  // 5 % gain is −26 dB, 63 % of the way from −70 dB to 0 dB.
  await settings(() => chooseMode('Perceptual'));
  await openList();
  assert.equal(await shown(), '63%', 'Perceptual shows the bar position');
  assert.equal(await listVolume.inputValue(), '628');
  await page.waitForTimeout(150);
  assert.equal(
    await music.evaluate(() => window.player.volume),
    5,
    'switching modes keeps the volume',
  );
  // 85.7 % of the bar is −10 dB: a gain of 0.316, so the player gets 32 %.
  await listVolume.fill('857');
  await music.waitForFunction(() => window.player.volume === 32);
  assert.equal(await shown(), '86%');
  await listVolume.fill('0');
  await music.waitForFunction(() => window.player.volume === 0);
  await listVolume.fill('857');
  await music.waitForFunction(() => window.player.volume === 32);
  await page.keyboard.press('Escape');
  await settings(() => chooseMode('Linear'));
  await openList();
  assert.equal(await shown(), '32%', 'back in Linear the same volume shows as gain');
  assert.equal(await music.evaluate(() => window.player.volume), 32);
  await page.keyboard.press('Escape');

  // 0.1 % steps: dragging and keys move by tenths; this player rounds to whole percents.
  const tenthsSwitch = page.getByRole('switch', { name: 'Change volume in 0.1 % steps' });
  const snapSwitch = page.getByRole('switch', { name: 'Snap volume to marks' });
  await settings(() => tenthsSwitch.click());
  await openList();
  await listVolume.fill('374');
  assert.equal(await shown(), '37.4%');
  await music.waitForFunction(() => window.player.volume === 37);
  await listVolume.focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await shown(), '37.5%');
  await music.waitForFunction(() => window.player.volume === 38);
  await page.keyboard.press('Escape');
  // Snapping and 0.1 % steps turn each other off.
  await settings(async () => {
    assert.equal(await tenthsSwitch.getAttribute('aria-checked'), 'true');
    await toggleSnap();
    await page.waitForFunction(
      () =>
        document.querySelector('#settings-volume-tenths')?.getAttribute('aria-checked') === 'false',
    );
    assert.equal(await snapSwitch.getAttribute('aria-checked'), 'true');
  });

  // Settings → Always show the sound panel: the list stays open under the header, with a
  // mute switch that mutes the Chrome tab itself, and the header speaker steps aside.
  await behaviour();
  await page.getByRole('switch', { name: 'Always show the sound panel' }).click();
  await page.keyboard.press('Escape');
  const soundPanel = page.getByRole('region', { name: 'Playing sound' });
  await soundPanel.getByRole('slider', { name: 'Volume for Song video' }).waitFor();
  // The heading folds the list; play/pause stays at hand.
  const foldSound = soundPanel.locator('[data-sound-toggle]');
  await foldSound.click();
  await soundPanel.getByRole('slider').waitFor({ state: 'detached' });
  await soundPanel.getByRole('button', { name: /^(Play|Pause)$/ }).waitFor();
  if (process.env.MEDIA_SHOT)
    await page.screenshot({
      path: process.env.MEDIA_SHOT + '/sound-folded.png',
      clip: { x: 0, y: 0, width: 320, height: 260 },
    });
  await foldSound.click();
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
  await controls.getByRole('slider', { name: 'Volume for Song video' }).fill('550');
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
