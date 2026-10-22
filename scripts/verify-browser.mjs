import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const files = (await readdir(new URL('../tests/', import.meta.url)))
  .filter(
    (name) =>
      name.endsWith('-browser.mjs') || ['browser-smoke.mjs', 'upgrade-smoke.mjs'].includes(name),
  )
  .sort();
for (const file of files) {
  console.log(`\nBrowser check: ${file}`);
  const result = spawnSync(
    process.execPath,
    [fileURLToPath(new URL(`../tests/${file}`, import.meta.url))],
    { stdio: 'inherit', timeout: 180000 },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const stalled = spawnSync(
  process.execPath,
  [fileURLToPath(new URL('../tests/upgrade-smoke.mjs', import.meta.url)), '--stalled'],
  { stdio: 'inherit', timeout: 180000 },
);
if (stalled.error) throw stalled.error;
process.exit(stalled.status ?? 1);
