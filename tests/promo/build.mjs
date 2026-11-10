// Builds the finished promo videos for one or more languages. Run after npm run build:
//   node tests/promo/build.mjs [--lang en|uk|pl ...] [--skip-capture] [--formats 16x9,9x16]
// For each language: capture.mjs → prepare.mjs → render.mjs per format → audio.py → mux.
// Output: .artifacts/promo/out/<lang>/side-buddy-promo-<lang>-<format>.mp4
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { LANGS } from '../store-i18n.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const args = process.argv.slice(2);
const langs = args.flatMap((a, i) => (args[i - 1] === '--lang' ? [a] : []));
const fi = args.indexOf('--formats');
const formats = fi >= 0 ? args[fi + 1].split(',') : ['16x9', '9x16'];
const skipCapture = args.includes('--skip-capture');

const run = (cmd, argv) => {
  console.log(`> ${cmd} ${argv.join(' ')}`);
  const r = spawnSync(cmd, argv, { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`${cmd} exited with ${r.status ?? r.error}`);
};
const python = process.platform === 'win32' ? 'python' : 'python3';

for (const lang of langs.length ? langs : LANGS) {
  const out = path.join('.artifacts/promo/out', lang);
  if (!skipCapture) run(process.execPath, ['tests/promo/capture.mjs', '--lang', lang]);
  run(process.execPath, ['tests/promo/prepare.mjs', '--lang', lang]);
  for (const format of formats) {
    run(process.execPath, ['tests/promo/render.mjs', format, '--lang', lang]);
    const wav = path.join(out, `${format}-audio.wav`);
    run(python, ['tests/promo/audio.py', path.join(out, `cues-${format}.json`), wav]);
    run('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-i', path.join(out, `${format}-video.mp4`), '-i', wav,
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart',
      path.join(out, `side-buddy-promo-${lang}-${format}.mp4`),
    ]);
  }
}
