#!/usr/bin/env node
// Installs the Side Buddy agent bridge for the current user:
//  1. copies the bridge into ~/.side-buddy/agent-bridge (stable path, independent of this repo)
//  2. registers the Chrome native messaging host com.sidebuddy.agent_bridge
//  3. registers the read-only MCP server "side-buddy-activity" with Claude Code and Codex
//
//   node agent-bridge/install.mjs [--extension-id <id>]... [--no-agents] [--uninstall]
//
// Without --extension-id it looks up the Side Buddy extension in every Chrome profile.
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOST_NAME } from './shared.mjs';

const MCP_NAME = 'side-buddy-activity';
const here = dirname(fileURLToPath(import.meta.url));
const home = homedir();
const win = platform() === 'win32';
const mac = platform() === 'darwin';
const BIN = join(home, '.side-buddy', 'agent-bridge');
const NODE = process.execPath;
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const ids = args.flatMap((a, i) => (args[i - 1] === '--extension-id' ? [a] : []));
const log = (...m) => console.log(...m);

const chromeRoot = win
  ? join(process.env.LOCALAPPDATA ?? join(home, 'AppData', 'Local'), 'Google', 'Chrome', 'User Data')
  : mac
    ? join(home, 'Library', 'Application Support', 'Google', 'Chrome')
    : join(home, '.config', 'google-chrome');
const manifestDir = win ? BIN : join(chromeRoot, 'NativeMessagingHosts');
const manifestPath = join(manifestDir, HOST_NAME + '.json');
const REG_KEY = `HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\${HOST_NAME}`;

/** Side Buddy installs found in Chrome profiles: unpacked builds of this repo, or by name. */
function detectIds() {
  const found = new Set();
  let profiles = [];
  try {
    profiles = readdirSync(chromeRoot).filter((p) => p === 'Default' || p.startsWith('Profile '));
  } catch {}
  for (const profile of profiles) {
    for (const file of ['Secure Preferences', 'Preferences']) {
      try {
        const prefs = JSON.parse(readFileSync(join(chromeRoot, profile, file), 'utf8'));
        for (const [id, value] of Object.entries(prefs.extensions?.settings ?? {})) {
          const path = String(value?.path ?? '').toLowerCase();
          const name = String(value?.manifest?.name ?? '').toLowerCase();
          if (path.includes('side-buddy') || name.includes('side buddy')) found.add(id);
        }
      } catch {}
    }
  }
  return [...found];
}

function run(command, commandArgs) {
  const result = spawnSync(command, commandArgs, { encoding: 'utf8' });
  return { ok: result.status === 0, out: (result.stdout ?? '') + (result.stderr ?? ''), missing: !!result.error };
}

function registerClaude(remove) {
  run('claude', ['mcp', 'remove', MCP_NAME, '--scope', 'user']);
  if (remove) return log('Claude Code: removed MCP server.');
  const result = run('claude', ['mcp', 'add', '--scope', 'user', MCP_NAME, '--', NODE, join(BIN, 'mcp.mjs')]);
  if (result.missing) log('Claude Code: `claude` not found on PATH, skipped.');
  else if (!result.ok) log('Claude Code: could not add the MCP server:\n' + result.out);
  else log(`Claude Code: added MCP server "${MCP_NAME}" (user scope).`);
}

/** Replaces our [mcp_servers.side-buddy-activity] block in ~/.codex/config.toml. */
function registerCodex(remove) {
  const dir = process.env.CODEX_HOME || join(home, '.codex');
  const path = join(dir, 'config.toml');
  if (!existsSync(dir)) return log('Codex: ~/.codex not found, skipped.');
  const text = existsSync(path) ? readFileSync(path, 'utf8') : '';
  const lines = text.split(/\r?\n/);
  const kept = [];
  let skipping = false;
  for (const line of lines) {
    const header = /^\s*\[([^\]]+)\]\s*$/.exec(line);
    if (header) skipping = header[1] === `mcp_servers.${MCP_NAME}` || header[1].startsWith(`mcp_servers.${MCP_NAME}.`);
    if (!skipping) kept.push(line);
  }
  while (kept.length && !kept.at(-1).trim()) kept.pop();
  if (!remove) {
    // TOML literal strings: backslashes in Windows paths stay as they are.
    kept.push('', `[mcp_servers.${MCP_NAME}]`, `command = '${NODE}'`, `args = ['${join(BIN, 'mcp.mjs')}']`);
  }
  writeFileSync(path, kept.join('\n') + '\n', 'utf8');
  log(remove ? 'Codex: removed MCP server.' : `Codex: added MCP server "${MCP_NAME}" to ${path}.`);
}

function uninstall() {
  if (win) run('reg', ['delete', REG_KEY, '/f']);
  rmSync(manifestPath, { force: true });
  if (!flag('--no-agents')) {
    registerClaude(true);
    registerCodex(true);
  }
  rmSync(BIN, { recursive: true, force: true });
  log(`Removed the bridge. Activity files stay in ${join(home, '.side-buddy', 'activity')}; delete that folder to remove them.`);
}

function install() {
  const extensionIds = ids.length ? ids : detectIds();
  if (!extensionIds.length) {
    console.error('Could not find Side Buddy in Chrome. Pass --extension-id <id> (shown in Side Buddy → Activity → Options → Share with AI agents).');
    process.exit(1);
  }
  mkdirSync(BIN, { recursive: true });
  for (const file of ['shared.mjs', 'host.mjs', 'mcp.mjs']) copyFileSync(join(here, file), join(BIN, file));
  writeFileSync(join(BIN, 'package.json'), '{ "type": "module" }\n');
  // Chrome starts the host itself, so it gets the absolute node path, not whatever is on PATH.
  let hostPath;
  if (win) {
    hostPath = join(BIN, 'host.cmd');
    writeFileSync(hostPath, `@echo off\r\n"${NODE}" "%~dp0host.mjs" %*\r\n`);
  } else {
    hostPath = join(BIN, 'host.sh');
    writeFileSync(hostPath, `#!/bin/sh\nexec "${NODE}" "$(dirname "$0")/host.mjs" "$@"\n`);
    chmodSync(hostPath, 0o755);
  }
  // Keep origins from an earlier install (e.g. a second Chrome profile with another id).
  let origins = [];
  try {
    origins = JSON.parse(readFileSync(manifestPath, 'utf8')).allowed_origins ?? [];
  } catch {}
  for (const id of extensionIds) origins.push(`chrome-extension://${id}/`);
  mkdirSync(manifestDir, { recursive: true });
  writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        name: HOST_NAME,
        description: 'Side Buddy agent bridge: mirrors activity history to local files for AI agents',
        path: hostPath,
        type: 'stdio',
        allowed_origins: [...new Set(origins)],
      },
      null,
      2,
    ),
  );
  if (win) {
    const reg = run('reg', ['add', REG_KEY, '/ve', '/t', 'REG_SZ', '/d', manifestPath, '/f']);
    if (!reg.ok) {
      console.error('Could not register the host in the registry:\n' + reg.out);
      process.exit(1);
    }
  }
  log(`Native host registered for ${extensionIds.join(', ')} (${manifestPath}).`);
  if (!flag('--no-agents')) {
    registerClaude(false);
    registerCodex(false);
  }
  log(`\nDone. In Side Buddy → Activity → Options turn on "Share with AI agents" (or click Sync now).`);
  log(`Files: ${join(home, '.side-buddy', 'activity')}. Check: node "${join(BIN, 'mcp.mjs')}" --print today`);
}

if (flag('--uninstall')) uninstall();
else install();
