// Side Buddy agent bridge: the Chrome native messaging host. Chrome starts it for each message
// from the extension; it writes one JSON file per day into DATA_DIR and answers with what it
// holds. Messages are a 4-byte little-endian length followed by UTF-8 JSON, both ways.
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { appendFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRIDGE_VERSION, DATA_DIR, DAY_FILE } from './shared.mjs';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function reply(message) {
  const body = Buffer.from(JSON.stringify(message), 'utf8');
  const head = Buffer.alloc(4);
  head.writeUInt32LE(body.length, 0);
  // Resolve once flushed: on Linux and macOS a pipe write is asynchronous.
  return new Promise((done) => process.stdout.write(Buffer.concat([head, body]), done));
}

async function held() {
  const days = {};
  let names = [];
  try {
    names = await readdir(DATA_DIR);
  } catch {
    return days;
  }
  for (const name of names) {
    const match = DAY_FILE.exec(name);
    if (!match) continue;
    try {
      const file = JSON.parse(await readFile(join(DATA_DIR, name), 'utf8'));
      if (typeof file.hash === 'string') days[match[1]] = file.hash;
    } catch {
      // A broken file is simply rewritten by the next sync.
    }
  }
  return days;
}

async function writeIndex() {
  const days = [];
  for (const name of (await readdir(DATA_DIR)).sort()) {
    const match = DAY_FILE.exec(name);
    if (!match) continue;
    try {
      const file = JSON.parse(await readFile(join(DATA_DIR, name), 'utf8'));
      days.push({
        day: match[1],
        totalMs: file.totalMs ?? 0,
        intervals: file.intervals?.length ?? 0,
        hasRecap: !!file.summary,
        syncedAt: file.syncedAt,
      });
    } catch {}
  }
  await atomic(
    join(DATA_DIR, 'index.json'),
    JSON.stringify({ updatedAt: new Date().toISOString(), days }, null, 2),
  );
}

async function atomic(path, text) {
  const temp = path + '.' + process.pid + '.tmp';
  await writeFile(temp, text, 'utf8');
  await rename(temp, path);
}

async function handle(message) {
  await mkdir(DATA_DIR, { recursive: true });
  if (message?.type === 'hello')
    return { ok: true, version: BRIDGE_VERSION, dir: DATA_DIR, days: await held() };
  if (message?.type === 'put') {
    const files = Array.isArray(message.files) ? message.files : [];
    for (const file of files) {
      if (!DAY.test(file?.day ?? '')) throw Error('Bad day: ' + file?.day);
      await atomic(join(DATA_DIR, file.day + '.json'), JSON.stringify(file, null, 1));
    }
    await writeIndex();
    return { ok: true, dir: DATA_DIR, written: files.length };
  }
  if (message?.type === 'keep') {
    const keep = new Set(Array.isArray(message.days) ? message.days : []);
    let removed = 0;
    for (const name of await readdir(DATA_DIR)) {
      const match = DAY_FILE.exec(name);
      if (match && !keep.has(match[1])) {
        await rm(join(DATA_DIR, name), { force: true });
        removed++;
      }
    }
    await writeIndex();
    return { ok: true, dir: DATA_DIR, removed };
  }
  throw Error('Unknown message type.');
}

// A short log next to the host, so a failing launch can be diagnosed without Chrome's console.
const LOG = join(dirname(fileURLToPath(import.meta.url)), 'host.log');
const note = (text) => {
  try {
    // Chrome starts the host every minute: keep the log small.
    if (statSync(LOG, { throwIfNoEntry: false })?.size > 256 * 1024) writeFileSync(LOG, '');
    appendFileSync(LOG, `${new Date().toISOString()} ${text}\n`);
  } catch {}
};
note(`start ${process.argv.slice(2).join(' ')}`);
process.on('uncaughtException', (e) => {
  note('crash ' + (e?.stack ?? e));
  process.exit(1);
});

// Chrome sends exactly one message per sendNativeMessage call; read it, answer, exit.
const chunks = [];
let need = -1;
let total = 0;
process.stdin.on('data', (chunk) => {
  chunks.push(chunk);
  total += chunk.length;
  const all = Buffer.concat(chunks, total);
  if (need < 0 && all.length >= 4) need = all.readUInt32LE(0);
  if (need >= 0 && all.length >= 4 + need) {
    process.stdin.pause();
    let message;
    try {
      message = JSON.parse(all.subarray(4, 4 + need).toString('utf8'));
    } catch (e) {
      void reply({ ok: false, error: 'Bad JSON: ' + e.message }).then(() => process.exit(0));
      return;
    }
    handle(message)
      .then(
        (answer) => (note(message?.type + ' ok'), reply(answer)),
        (e) => (note(message?.type + ' failed: ' + (e?.message ?? e)), reply({ ok: false, error: e instanceof Error ? e.message : String(e) })),
      )
      .then(() => process.exit(0));
  }
});
process.stdin.on('end', () => {
  if (need < 0) process.exit(0);
});
