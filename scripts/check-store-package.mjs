/**
 * Checks the built extension against the Chrome Web Store material in docs/chrome-web-store.
 * Run it after a build; `npm run store:zip` does both before it makes the ZIP.
 */
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const build = path.join(root, '.output/chrome-mv3');
const store = path.join(root, 'docs/chrome-web-store');
const problems = [];
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));

const manifest = await json(path.join(build, 'manifest.json')).catch(() => {
  console.error('No build in .output/chrome-mv3. Run npm run build:check first.');
  process.exit(1);
});
const pkg = await json(path.join(root, 'package.json'));
const fields = await json(path.join(store, 'fields.json'));
const justified = await json(path.join(store, 'permissions.json'));

if (manifest.version !== pkg.version)
  problems.push(`The build is ${manifest.version}, package.json is ${pkg.version}: build again.`);

// Every permission needs a justification of the right kind, and none may be left over.
const wanted = new Map([
  ...(manifest.permissions ?? []).map((p) => [p, 'required']),
  ...(manifest.host_permissions ?? []).map((p) => [p, 'required_host']),
  ...(manifest.optional_permissions ?? []).map((p) => [p, 'optional']),
  ...(manifest.optional_host_permissions ?? []).map((p) => [p, 'optional_host']),
]);
const listed = new Map(justified.map((entry) => [entry.permission, entry]));
for (const [permission, kind] of wanted) {
  const entry = listed.get(permission);
  if (!entry?.justification) problems.push(`permissions.json has no justification for ${permission}.`);
  else if (entry.kind !== kind)
    problems.push(`permissions.json lists ${permission} as ${entry.kind}, the manifest as ${kind}.`);
}
for (const permission of listed.keys())
  if (!wanted.has(permission)) problems.push(`permissions.json lists ${permission}, which the build does not ask for.`);

// The dashboard takes at most 1000 characters per justification.
const limit = (name, text, max) => {
  if (text.length > max) problems.push(`${name} has ${text.length} characters, the limit is ${max}.`);
};
for (const entry of justified) limit(`The justification for ${entry.permission}`, entry.justification ?? '', 1000);
limit('singlePurpose in fields.json', fields.singlePurpose, 1000);
limit('combinedHostJustification in fields.json', fields.combinedHostJustification, 1000);

const pngSize = async (file) => {
  const data = await readFile(file);
  return `${data.readUInt32BE(16)}x${data.readUInt32BE(20)}`;
};
const images = async (folder, list) => {
  for (const [name, size] of list) {
    const actual = await pngSize(path.join(store, 'assets', folder, name)).catch(() => 'missing');
    if (actual !== size) problems.push(`assets/${path.posix.join(folder, name)} is ${actual}, expected ${size}.`);
  }
};
await images('', [['store-icon-128.png', '128x128']]);
for (const locale of fields.locales) {
  for (const [name, max] of [['summary', 132], ['listing', 16000]]) {
    const file = `${name}-${locale}.txt`;
    const text = (await readFile(path.join(store, file), 'utf8').catch(() => '')).trim();
    if (text) limit(file, text, max);
    else problems.push(`${file} is missing or empty.`);
  }
  await images(locale, [
    ['screenshot-01-workspace.png', '1280x800'],
    ['screenshot-02-save-and-resume.png', '1280x800'],
    ['screenshot-03-bookmarks.png', '1280x800'],
    ['screenshot-04-activity.png', '1280x800'],
    ['screenshot-05-make-it-yours.png', '1280x800'],
    ['promo-small-440x280.png', '440x280'],
    ['promo-marquee-1400x560.png', '1400x560'],
  ]);
  const messages = `_locales/${locale}/messages.json`;
  await access(path.join(build, messages)).catch(() => problems.push(`The build has no ${messages}.`));
}

if (problems.length) {
  console.error(`The store package is not ready:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`Store package OK: version ${manifest.version}, ${wanted.size} permissions, ${fields.locales.length} languages.`);
