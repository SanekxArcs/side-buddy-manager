import { featureRequest } from '../shared/features';
import type { Recording } from './voice';

/** Messages for the offscreen recorder page; see entrypoints/recorder. */
export const RECORDER = 'voice-recorder';
export interface RecorderMessage {
  target: typeof RECORDER;
  action: 'start' | 'stop' | 'cancel';
}
export interface RecorderAnswer {
  ok: boolean;
  /** 'mic' when the microphone is not allowed yet. */
  error?: string;
  audio?: { mimeType: string; data: string };
}
/** Thrown when the extension has no microphone access yet. */
export const MIC_NEEDED = 'mic';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function tell(action: RecorderMessage['action']): Promise<RecorderAnswer> {
  // The recorder page may still be loading: no listener means no answer yet.
  for (let attempt = 0; attempt < 10; attempt++) {
    const answer = (await chrome.runtime
      .sendMessage({ target: RECORDER, action } satisfies RecorderMessage)
      .catch(() => undefined)) as RecorderAnswer | undefined;
    if (answer) return answer;
    if (action !== 'start') break;
    await wait(150);
  }
  return { ok: false, error: 'The recorder did not start. Try again.' };
}

/**
 * Records through the extension's offscreen page, for places where the page itself cannot
 * use the microphone (the search overlay inside a web page). Same shape as `record()`.
 */
export async function remoteRecord(options: {
  onLevel?: (level: number) => void;
}): Promise<Recording> {
  await featureRequest({ type: 'voiceRecorder' });
  const started = await tell('start');
  if (!started.ok) throw Error(started.error || 'The recorder did not start. Try again.');
  const level = (message: { type?: string; level?: number }) => {
    if (message?.type === 'voiceLevel' && typeof message.level === 'number')
      options.onLevel?.(message.level);
  };
  chrome.runtime.onMessage.addListener(level);
  let ended = false;
  const end = () => {
    ended = true;
    chrome.runtime.onMessage.removeListener(level);
  };
  return {
    async stop() {
      if (ended) return undefined;
      end();
      return (await tell('stop')).audio;
    },
    cancel() {
      if (ended) return;
      end();
      void tell('cancel');
    },
  };
}

/** Opens the small window that asks for the microphone; resolves when it closes. */
export async function askForMicWindow(signal: AbortSignal): Promise<void> {
  const win = await chrome.windows.create({
    url: chrome.runtime.getURL('/mic.html'),
    type: 'popup',
    width: 440,
    height: 330,
    focused: true,
  });
  await new Promise<void>((resolve) => {
    const removed = (id: number) => {
      if (id !== win?.id) return;
      chrome.windows.onRemoved.removeListener(removed);
      // The permission needs a moment to settle after the window closes itself.
      setTimeout(resolve, 200);
    };
    chrome.windows.onRemoved.addListener(removed);
    signal.addEventListener('abort', () => {
      if (win?.id != null) void chrome.windows.remove(win.id).catch(() => {});
      chrome.windows.onRemoved.removeListener(removed);
      resolve();
    });
  });
}
