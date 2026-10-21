import { cp, lstat, mkdir, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(project, '.output', 'chrome-mv3');
// Stable sibling directory: Chrome keeps the same unpacked-extension identity.
const localConfig = JSON.parse(
  await readFile(path.join(project, '.nested-install.json'), 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return '{}';
    throw error;
  }),
);
const target = path.resolve(
  process.env.NESTED_TABS_INSTALL_DIR ||
    localConfig.unpackedDirectory ||
    path.resolve(project, '..', 'nested-tab-manager-chrome'),
);
const manifest = JSON.parse(await readFile(path.join(source, 'manifest.json'), 'utf8'));
if (manifest.name !== 'Nested Tab Manager' || manifest.manifest_version !== 3) {
  throw new Error('Unexpected extension build; refusing to copy.');
}
await mkdir(target, { recursive: true });
if ((await lstat(target)).isSymbolicLink())
  throw new Error('Build target must be a real directory.');
// Retain existing files; old hashed assets are harmless and no user files are deleted.
for (const entry of await readdir(source)) {
  if (entry === 'manifest.json') continue;
  const destination = path.join(target, entry);
  const existing = await lstat(destination).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (existing?.isSymbolicLink()) throw new Error(`Refusing linked build destination: ${entry}`);
  await cp(path.join(source, entry), destination, { recursive: true, force: true });
}
await cp(path.join(source, 'manifest.json'), path.join(target, 'manifest.json'), { force: true });
console.log(`Updated unpacked extension: ${target}`);
