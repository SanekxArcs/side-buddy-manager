import type { SoundKind } from '../core/workday';

/** The message that asks the offscreen page to play a reminder sound. */
export const WORKDAY_SOUND = 'workday-sound';
export type SoundMessage = { target: typeof WORKDAY_SOUND; kind: SoundKind; volume: number };

type Tone = { frequency: number; at: number; length: number; type: OscillatorType };
const tones: Record<Exclude<SoundKind, 'off'>, Tone[]> = {
  // C5, E5, G5 one after another.
  soft: [
    { frequency: 523.25, at: 0, length: 0.5, type: 'sine' },
    { frequency: 659.25, at: 0.16, length: 0.5, type: 'sine' },
    { frequency: 783.99, at: 0.32, length: 0.8, type: 'sine' },
  ],
  // G5 with D6 ringing over it.
  bell: [
    { frequency: 783.99, at: 0, length: 1.4, type: 'sine' },
    { frequency: 1174.66, at: 0.02, length: 1.1, type: 'sine' },
  ],
  // A4 then E5, short.
  pop: [
    { frequency: 440, at: 0, length: 0.14, type: 'triangle' },
    { frequency: 659.25, at: 0.11, length: 0.2, type: 'triangle' },
  ],
};

let context: AudioContext | undefined;

/**
 * Plays a reminder sound, made from oscillators so no audio file ships with the extension.
 * Resolves when it has finished. Needs a page: the background worker has no audio.
 */
export async function playWorkdaySound(kind: SoundKind, volume: number): Promise<void> {
  if (kind === 'off' || volume <= 0) return;
  context ??= new AudioContext();
  if (context.state === 'suspended') await context.resume();
  const start = context.currentTime + 0.02;
  let end = start;
  for (const tone of tones[kind]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.type;
    oscillator.frequency.value = tone.frequency;
    const from = start + tone.at;
    const peak = Math.min(1, Math.max(0, volume)) * 0.3;
    gain.gain.setValueAtTime(0.0001, from);
    gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), from + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, from + tone.length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(from);
    oscillator.stop(from + tone.length + 0.05);
    end = Math.max(end, from + tone.length + 0.05);
  }
  await new Promise((done) => setTimeout(done, (end - context!.currentTime) * 1000 + 50));
}
