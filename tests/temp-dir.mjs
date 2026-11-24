// Temp folders for the browser checks. Each run copies the extension and makes a Chrome
// profile (a few hundred MB together), so they are deleted when the process exits, and
// leftovers from killed runs are swept the next time a check starts.
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PREFIX = 'nested-';
const STALE_MS = 6 * 60 * 60 * 1000;
const created = new Set();

function remove(dir) {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    // Chrome can still hold a file for a moment on Windows; the next sweep gets it.
  }
}

for (const name of readdirSync(tmpdir())) {
  if (!name.startsWith(PREFIX)) continue;
  const dir = path.join(tmpdir(), name);
  try {
    if (Date.now() - statSync(dir).mtimeMs > STALE_MS) remove(dir);
  } catch {
    // Gone already or not readable.
  }
}

process.on('exit', () => created.forEach(remove));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(130));

export function makeTempDir(prefix) {
  const dir = mkdtempSync(path.join(tmpdir(), prefix));
  created.add(dir);
  return dir;
}
