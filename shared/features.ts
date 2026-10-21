import { BUILD_VERSION, PROTOCOL_VERSION } from './protocol';
export async function featureRequest<T>(command: Record<string, unknown>): Promise<T> {
  const hello = await chrome.runtime.sendMessage({
    channel: 'nested-tabs',
    command: { type: 'handshake' },
  });
  if (hello?.value?.version !== BUILD_VERSION || hello?.value?.protocol !== PROTOCOL_VERSION)
    throw Error('Reload Nested Tabs in chrome://extensions to update the background service.');
  const r = await chrome.runtime.sendMessage({ channel: 'nested-tabs', command });
  if (!r?.ok) throw Error(r?.error || 'Background service unavailable.');
  return r.value as T;
}
