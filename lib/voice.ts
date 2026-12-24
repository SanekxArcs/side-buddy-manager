import { AI_ORIGIN, DEFAULT_AI, type AISettings } from '../core/ai';
import type { Language } from './i18n-core';

/** Recording stops by itself after this long; a task is a sentence, not a speech. */
export const VOICE_LIMIT_MS = 60000;
const RATE = 16000;
const LOCALE: Record<Language, string> = { en: 'en-US', uk: 'uk-UA', pl: 'pl-PL' };

/** The saved Gemini key and model; throws the same messages the other AI features use. */
export async function voiceSettings(): Promise<AISettings> {
  const stored = (await chrome.storage.local.get('nestedAI')).nestedAI as
    | Partial<AISettings>
    | undefined;
  if (!stored?.apiKey?.trim()) throw Error('Add a Gemini API key in AI settings.');
  if (!(await chrome.permissions.contains({ origins: [AI_ORIGIN + '/*'] })))
    throw Error('Enable Gemini access in AI settings first.');
  return { apiKey: stored.apiKey, model: stored.model || DEFAULT_AI.model };
}

export type MicAccess = 'granted' | 'prompt' | 'denied';
export async function micAccess(): Promise<MicAccess> {
  try {
    return (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state;
  } catch {
    return 'prompt';
  }
}
/**
 * Chrome cannot show the microphone prompt inside the side panel, so a small window of the
 * extension asks instead. Resolves once access is granted there, or with false when the
 * window is closed or access is refused.
 */
export async function askForMic(signal: AbortSignal): Promise<boolean> {
  const status = await navigator.permissions
    .query({ name: 'microphone' as PermissionName })
    .catch(() => undefined);
  const win = await chrome.windows.create({
    url: chrome.runtime.getURL('/mic.html'),
    type: 'popup',
    width: 440,
    height: 330,
    focused: true,
  });
  return new Promise<boolean>((resolve) => {
    const finish = (value: boolean) => {
      chrome.windows.onRemoved.removeListener(removed);
      if (status) status.onchange = null;
      resolve(value);
    };
    const removed = (id: number) => {
      // The window closes itself after the answer; give the permission a moment to settle.
      if (id === win?.id)
        setTimeout(() => void micAccess().then((s) => finish(s === 'granted')), 150);
    };
    chrome.windows.onRemoved.addListener(removed);
    if (status)
      status.onchange = () => {
        if (status.state !== 'prompt') finish(status.state === 'granted');
      };
    signal.addEventListener('abort', () => {
      if (win?.id != null) void chrome.windows.remove(win.id).catch(() => {});
      finish(false);
    });
  });
}

function wav(samples: Float32Array) {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, value: string) =>
    [...value].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(view.buffer);
}
function base64(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
/** Whatever the recorder produced, as 16 kHz mono WAV: small, and a format Gemini documents. */
async function toWav(blob: Blob) {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const offline = new OfflineAudioContext(
      1,
      Math.max(1, Math.ceil(decoded.duration * RATE)),
      RATE,
    );
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    return wav((await offline.startRendering()).getChannelData(0));
  } finally {
    void context.close();
  }
}

export interface Recording {
  /** Ends the recording and returns it; undefined when nothing usable was captured. */
  stop(): Promise<{ mimeType: string; data: string } | undefined>;
  cancel(): void;
}
/**
 * Records the microphone. `onLevel` gets the loudness 0–1 about 20 times a second, `onText`
 * the words Chrome's own recognition hears meanwhile (a preview only; Gemini listens to the
 * recording itself), `onLimit` fires when the time limit ends the recording.
 */
export async function record(options: {
  language: Language;
  onLevel?: (level: number) => void;
  onText?: (text: string) => void;
  onLimit?: () => void;
}): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
  });
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  context.createMediaStreamSource(stream).connect(analyser);
  const wave = new Uint8Array(analyser.fftSize);
  const meter = setInterval(() => {
    analyser.getByteTimeDomainData(wave);
    let peak = 0;
    for (const value of wave) peak = Math.max(peak, Math.abs(value - 128) / 128);
    options.onLevel?.(peak);
  }, 50);

  // Live words are a courtesy: not every Chrome build or language has them.
  type Recognition = {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
    onerror: (() => void) | null;
    onend: (() => void) | null;
    start(): void;
    stop(): void;
  };
  const Speech = (window as unknown as { webkitSpeechRecognition?: new () => Recognition })
    .webkitSpeechRecognition;
  let speech: Recognition | undefined;
  if (Speech && options.onText) {
    try {
      speech = new Speech();
      speech.lang = LOCALE[options.language];
      speech.continuous = true;
      speech.interimResults = true;
      speech.onresult = (event) =>
        options.onText?.(
          Array.from(event.results, (result) => result[0]?.transcript ?? '')
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim(),
        );
      speech.onerror = () => {};
      speech.start();
    } catch {
      speech = undefined;
    }
  }
  let ended = false;
  const release = () => {
    ended = true;
    clearInterval(meter);
    clearTimeout(limit);
    try {
      speech?.stop();
    } catch {
      // Already stopped.
    }
    stream.getTracks().forEach((track) => track.stop());
    void context.close().catch(() => {});
  };
  const limit = setTimeout(() => options.onLimit?.(), VOICE_LIMIT_MS);
  recorder.start(250);
  return {
    async stop() {
      if (ended) return undefined;
      await new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
        recorder.stop();
      });
      release();
      if (!chunks.length) return undefined;
      const bytes = await toWav(new Blob(chunks, { type: recorder.mimeType })).catch(
        () => undefined,
      );
      // Under a third of a second is a click on the button, not a sentence.
      if (!bytes || bytes.length < 44 + RATE * 2 * 0.3) return undefined;
      return { mimeType: 'audio/wav', data: base64(bytes) };
    },
    cancel() {
      if (ended) return;
      try {
        recorder.stop();
      } catch {
        // Not started.
      }
      release();
    },
  };
}
