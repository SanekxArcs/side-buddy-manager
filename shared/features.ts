import { BUILD_VERSION, PROTOCOL_VERSION } from './protocol';
const RELOAD_HINT = 'Reload Side Buddy Manager in chrome://extensions to update the background service.';
// One handshake per document: every feature call shares the verified result until a
// response suggests the background changed underneath us (reload/unsupported).
let handshake: Promise<void> | undefined;
function verified(): Promise<void> {
  handshake ??= (async () => {
    const hello = await chrome.runtime.sendMessage({
      channel: 'nested-tabs',
      command: { type: 'handshake' },
    });
    if (hello?.value?.version !== BUILD_VERSION || hello?.value?.protocol !== PROTOCOL_VERSION)
      throw Error(RELOAD_HINT);
  })().catch((error) => {
    handshake = undefined;
    throw error;
  });
  return handshake;
}
export async function featureRequest<T>(command: Record<string, unknown>): Promise<T> {
  await verified();
  let r: { ok?: boolean; value?: unknown; error?: string } | undefined;
  try {
    r = await chrome.runtime.sendMessage({ channel: 'nested-tabs', command });
  } catch (error) {
    handshake = undefined;
    throw error;
  }
  if (!r?.ok) {
    if (!r || /reload|unsupported/i.test(r.error ?? '')) handshake = undefined;
    throw Error(r?.error || 'Background service unavailable.');
  }
  return r.value as T;
}
