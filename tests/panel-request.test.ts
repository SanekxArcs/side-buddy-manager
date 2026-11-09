import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUILD_VERSION, PROTOCOL_VERSION } from '../shared/protocol';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

function stubChrome(answers: Array<unknown | 'silent'>) {
  const storage: Record<string, unknown> = {};
  const reload = vi.fn();
  const sendMessage = vi.fn(async (message: { command: { type: string } }) => {
    if (message.command.type !== 'handshake') return { ok: true, value: 'state' };
    const next = answers.shift();
    if (next === 'silent') return new Promise(() => {});
    return next;
  });
  vi.stubGlobal('chrome', {
    runtime: { sendMessage, reload },
    storage: {
      local: {
        get: async (key: string) => ({ [key]: storage[key] }),
        set: async (value: Record<string, unknown>) => Object.assign(storage, value),
      },
    },
  });
  return { sendMessage, reload, storage };
}
const matching = { ok: true, value: { version: BUILD_VERSION, protocol: PROTOCOL_VERSION } };

describe('panel handshake', () => {
  it('retries a silent service worker before giving up and does not reload on a slow wake', async () => {
    vi.useFakeTimers();
    try {
      const c = stubChrome(['silent', 'silent', matching]);
      const { request, HANDSHAKE_TIMEOUTS_MS } = await import('../lib/panel-request');
      const pending = request({ type: 'read' });
      // Two attempts time out, the third answers.
      await vi.advanceTimersByTimeAsync(HANDSHAKE_TIMEOUTS_MS[0]! + HANDSHAKE_TIMEOUTS_MS[1]! + 10);
      await expect(pending).resolves.toBe('state');
      expect(
        c.sendMessage.mock.calls.filter((c) => c[0].command.type === 'handshake'),
      ).toHaveLength(3);
      expect(c.reload).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
  it('reloads once when the background answers with another version, then asks for a manual reload', async () => {
    const c = stubChrome([
      { ok: true, value: { version: 'older', protocol: PROTOCOL_VERSION } },
      { ok: true, value: { version: 'older', protocol: PROTOCOL_VERSION } },
    ]);
    const { request } = await import('../lib/panel-request');
    await expect(request({ type: 'read' })).rejects.toThrow(/Updating the background service/);
    expect(c.reload).toHaveBeenCalledTimes(1);
    await expect(request({ type: 'read' })).rejects.toThrow(/do not match/);
    expect(c.reload).toHaveBeenCalledTimes(1);
  });
  it('reloads an old command schema even when the package version is unchanged', async () => {
    const c = stubChrome([{ ok: true, value: { version: BUILD_VERSION, protocol: 26 } }]);
    const { request } = await import('../lib/panel-request');
    await expect(
      request({ type: 'pinGrid', id: 'inbox', columns: 4, rows: 2, keepAspect: false }),
    ).rejects.toThrow(/Updating the background service/);
    expect(c.reload).toHaveBeenCalledTimes(1);
    expect(c.sendMessage.mock.calls.some((c) => c[0].command.type === 'pinGrid')).toBe(false);
  });
  it('answers immediately when the first handshake matches', async () => {
    const c = stubChrome([matching]);
    const { request } = await import('../lib/panel-request');
    await expect(request({ type: 'read' })).resolves.toBe('state');
    await expect(request({ type: 'read' })).resolves.toBe('state');
    expect(c.sendMessage.mock.calls.filter((c) => c[0].command.type === 'handshake')).toHaveLength(
      1,
    );
  });
});
