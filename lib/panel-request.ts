import { type PanelState } from '../core/model';
import type { Command } from '../core/engine';
import { BUILD_VERSION, PROTOCOL_VERSION } from '../shared/protocol';

let connection: Promise<void> | undefined;
/** Waits for one handshake answer; a cold service worker can take seconds to wake. */
export const HANDSHAKE_TIMEOUTS_MS = [3000, 4000, 5000];
type Handshake = { ok?: boolean; value?: { version?: string; protocol?: number } } | undefined;
async function handshake(timeoutMs: number): Promise<Handshake> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    chrome.runtime
      .sendMessage({ channel: 'nested-tabs', command: { type: 'handshake' } })
      .catch(() => undefined) as Promise<Handshake>,
    new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), timeoutMs);
    }),
  ]).finally(() => clearTimeout(timer));
}
async function verifyBackground(): Promise<void> {
  let result: Handshake;
  // Retry before concluding the worker is stale: a slow wake looks like silence too.
  for (const timeoutMs of HANDSHAKE_TIMEOUTS_MS) {
    result = await handshake(timeoutMs);
    if (result?.ok) break;
  }
  if (
    result?.ok &&
    result.value?.version === BUILD_VERSION &&
    result.value?.protocol === PROTOCOL_VERSION
  )
    return;
  const stored = await chrome.storage.local.get('backgroundUpgrade');
  const prior = stored.backgroundUpgrade as { version?: string; time?: number } | undefined;
  if (prior?.version !== BUILD_VERSION || Date.now() - (prior.time ?? 0) > 60000) {
    await chrome.storage.local.set({
      backgroundUpgrade: { version: BUILD_VERSION, time: Date.now() },
    });
    chrome.runtime.reload();
    throw new Error('Updating the background service. Reopen Side Buddy Manager from its toolbar icon.');
  }
  throw new Error(
    'The panel and background versions do not match. Reload Side Buddy Manager in chrome://extensions, then reopen the panel.',
  );
}

export async function request(command: Command): Promise<PanelState | string> {
  connection ??= verifyBackground().catch((error) => {
    connection = undefined;
    throw error;
  });
  await connection;
  const response = await chrome.runtime.sendMessage({ channel: 'nested-tabs', command });
  if (!response?.ok)
    throw new Error(
      response?.error || 'Background service unavailable. Reload the extension and try again.',
    );
  return response.value;
}
