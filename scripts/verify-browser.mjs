import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Runs every browser check and reports all failures at the end.
// `--shard=2/4` runs one part of the list, so CI can split it across machines.
const shardArg = process.argv.find((arg) => arg.startsWith('--shard='));
const [shard, shards] = shardArg ? shardArg.slice('--shard='.length).split('/').map(Number) : [1, 1];
if (!(Number.isInteger(shard) && Number.isInteger(shards) && shard >= 1 && shard <= shards))
  throw new Error(`Invalid shard: ${shardArg}`);

const files = (await readdir(new URL('../tests/', import.meta.url)))
  .filter(
    (name) =>
      name.endsWith('-browser.mjs') || ['browser-smoke.mjs', 'upgrade-smoke.mjs'].includes(name),
  )
  .sort();
const checks = [...files.map((file) => [file]), ['upgrade-smoke.mjs', '--stalled']].filter(
  (_, index) => index % shards === shard - 1,
);

const failed = [];
for (const [file, ...args] of checks) {
  const name = [file, ...args].join(' ');
  console.log(`\nBrowser check: ${name}`);
  const result = spawnSync(
    process.execPath,
    [fileURLToPath(new URL(`../tests/${file}`, import.meta.url)), ...args],
    { stdio: 'inherit', timeout: 180000 },
  );
  if (result.error) console.error(result.error.message);
  if (result.error || result.status !== 0) failed.push(name);
}

console.log(`\n${checks.length - failed.length}/${checks.length} browser checks passed`);
if (failed.length) {
  console.error(`Failed: ${failed.join(', ')}`);
  process.exit(1);
}
