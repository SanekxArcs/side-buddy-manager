// Checks the in-page media script on real pages: plain audio, labelled player buttons,
// a carousel that must not be pressed, and a YouTube-style player API.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { control } from '../lib/media-script.ts';

/** One second of a quiet 440 Hz tone as a WAV file. */
function tone() {
  const rate = 8000,
    samples = rate;
  const data = Buffer.alloc(44 + samples * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++)
    data.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 2000), 44 + i * 2);
  return data;
}

const pages = {
  '/plain': `<audio id="a" src="/tone.wav" loop></audio>
    <button aria-label="Next">carousel</button>
    <script>document.querySelector('button').onclick = () => (window.carousel = true)</script>`,
  '/labelled': `<audio id="a" src="/tone.wav" loop></audio>
    <button aria-label="Next track" onclick="window.next = true">⏭</button>
    <button aria-label="Previous track" onclick="window.prev = true">⏮</button>`,
  '/youtube': `<div id="movie_player"></div>
    <button class="ytp-prev-button" style="display:none"></button>
    <button class="ytp-next-button" onclick="window.next = true">next</button>
    <script>
      const p = document.getElementById('movie_player');
      let state = 2, volume = 100, muted = false;
      Object.assign(p, {
        getPlayerState: () => state,
        playVideo: () => (state = 1),
        pauseVideo: () => (state = 2),
        getVolume: () => volume,
        setVolume: (v) => (volume = v),
        unMute: () => (muted = false),
        isMuted: () => muted,
      });
    </script>`,
};

const browser = await chromium.launch({
  channel: 'chromium',
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'],
});
try {
  const context = await browser.newContext();
  await context.route('https://media.test/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/tone.wav') return route.fulfill({ contentType: 'audio/wav', body: tone() });
    return route.fulfill({ contentType: 'text/html', body: pages[path] ?? '' });
  });
  const page = await context.newPage();
  // Rebuild the function in the page, as chrome.scripting does with its source.
  const call = (action, value) =>
    page.evaluate(
      ([source, action, value]) => new Function(`return (${source})`)()(action, value),
      [control.toString(), action, value],
    );

  await page.goto('https://media.test/plain');
  await page.waitForFunction(() => document.getElementById('a').readyState >= 1);
  assert.deepEqual(await call('probe'), { found: true, paused: true, volume: 1, done: true });
  await call('toggle');
  await page.waitForFunction(() => !document.getElementById('a').paused);
  assert.equal((await call('probe')).paused, false);
  assert.equal((await call('volume', 0.3)).volume.toFixed(2), '0.30');
  assert.equal((await call('next')).done, false, 'a plain audio element has no next');
  assert.equal(await page.evaluate(() => window.carousel), undefined, 'carousel left alone');
  await page.evaluate(() => (document.getElementById('a').currentTime = 0.6));
  assert.equal((await call('previous')).done, true);
  assert.ok((await page.evaluate(() => document.getElementById('a').currentTime)) < 0.3);
  await call('toggle');
  assert.equal((await call('probe')).paused, true);

  await page.goto('https://media.test/labelled');
  assert.equal((await call('next')).done, true);
  assert.equal((await call('previous')).done, true);
  assert.deepEqual(await page.evaluate(() => [window.next, window.prev]), [true, true]);

  await page.goto('https://media.test/youtube');
  assert.equal((await call('probe')).paused, true);
  assert.equal((await call('toggle')).paused, false);
  assert.equal((await call('volume', 0.25)).volume, 0.25);
  assert.equal((await call('next')).done, true);
  assert.equal(await page.evaluate(() => window.next), true);
  assert.equal((await call('previous')).done, false, 'hidden previous button is not pressed');

  // Media-key handlers: a tab opened before the hook still gets caught on its next
  // registration (players re-register on every track), then next/previous call them.
  await page.goto('https://media.test/plain');
  await call('probe', null);
  await page.evaluate(() => {
    navigator.mediaSession.setActionHandler('nexttrack', () => (window.key = 'next'));
    navigator.mediaSession.setActionHandler('previoustrack', () => (window.key = 'previous'));
  });
  assert.equal((await call('next', null)).done, true);
  assert.equal(await page.evaluate(() => window.key), 'next');
  assert.equal(await page.evaluate(() => window.carousel), undefined, 'carousel still left alone');
  await call('previous', null);
  assert.equal(await page.evaluate(() => window.key), 'previous');

  await page.goto('https://media.test/nothing');
  assert.equal((await call('probe')).found, false);
  console.log('Media controls script: plain, labelled, carousel and YouTube-style players pass.');
} finally {
  await browser.close();
}
