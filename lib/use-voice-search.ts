import { useEffect, useRef, useState } from 'react';
import { hearQuery } from '../core/voice-search';
import { VOICE_LANGUAGE } from '../core/task-service';
import { currentLanguage } from './i18n';
import { askForMic, micAccess, record, voiceSettings, type Recording } from './voice';
import { askForMicWindow, MIC_NEEDED, remoteRecord } from './voice-remote';

export type VoicePhase = 'idle' | 'starting' | 'access' | 'listening' | 'thinking';
/** A search phrase is short: the recording ends by itself after this long. */
export const VOICE_SEARCH_LIMIT_MS = 15000;
/** Speech is louder than this; a pause this long after speech ends the recording. */
const LOUD = 0.12;
const PAUSE_MS = 1400;
const NO_MIC = 'The microphone is not allowed. Allow it and try again.';

/**
 * Searching by voice: records a phrase, stops on a pause, and hands the words Gemini heard
 * to `onQuery`. Inside the on-page overlay the recording runs in the extension's offscreen
 * page, because a frame in a web page would ask for the microphone in that site's name.
 */
export function useVoiceSearch(onQuery: (query: string) => void, onError: (error: string) => void) {
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [level, setLevel] = useState(0);
  const recording = useRef<Recording | undefined>(undefined);
  const attempt = useRef(0);
  const abort = useRef<AbortController | undefined>(undefined);
  const limit = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const spoke = useRef(false);
  const quiet = useRef<number | undefined>(undefined);
  const handlers = useRef({ onQuery, onError });
  handlers.current = { onQuery, onError };

  const fail = (e: unknown) => {
    setPhase('idle');
    const message = e instanceof Error ? e.message : String(e);
    handlers.current.onError(
      e instanceof DOMException || message === MIC_NEEDED ? NO_MIC : message,
    );
  };
  const finish = async () => {
    const current = recording.current;
    recording.current = undefined;
    clearTimeout(limit.current);
    if (!current) return;
    const run = attempt.current;
    setPhase('thinking');
    try {
      const audio = await current.stop();
      if (!audio) throw Error('Nothing was heard. Try again a little louder.');
      const stored = (await chrome.storage.local.get(VOICE_LANGUAGE))[VOICE_LANGUAGE];
      const language =
        stored === 'en' || stored === 'uk' || stored === 'pl' ? stored : currentLanguage();
      const query = await hearQuery(await voiceSettings(), audio, language);
      if (run !== attempt.current) return;
      setPhase('idle');
      handlers.current.onQuery(query);
    } catch (e) {
      if (run === attempt.current) fail(e);
    }
  };
  const onLevel = (value: number) => {
    setLevel(value);
    if (value >= LOUD) {
      spoke.current = true;
      quiet.current = undefined;
    } else if (spoke.current) {
      quiet.current ??= Date.now();
      if (Date.now() - quiet.current > PAUSE_MS) void finish();
    }
  };
  const cancel = () => {
    attempt.current++;
    abort.current?.abort();
    clearTimeout(limit.current);
    recording.current?.cancel();
    recording.current = undefined;
    setPhase('idle');
  };
  const start = async () => {
    const run = ++attempt.current;
    abort.current?.abort();
    const control = (abort.current = new AbortController());
    spoke.current = false;
    quiet.current = undefined;
    setLevel(0);
    setPhase('starting');
    try {
      // Checked first, so a missing key is said before the microphone is asked for.
      await voiceSettings();
      let started: Recording;
      if (window.parent !== window) {
        try {
          started = await remoteRecord({ onLevel });
        } catch (e) {
          if (!(e instanceof Error) || e.message !== MIC_NEEDED) throw e;
          if (run !== attempt.current) return;
          setPhase('access');
          await askForMicWindow(control.signal);
          if (run !== attempt.current) return;
          started = await remoteRecord({ onLevel });
        }
      } else {
        if ((await micAccess()) !== 'granted') {
          setPhase('access');
          if (!(await askForMic(control.signal))) throw Error(NO_MIC);
        }
        if (run !== attempt.current) return;
        started = await record({ language: 'en', onLevel });
      }
      if (run !== attempt.current) {
        started.cancel();
        return;
      }
      recording.current = started;
      limit.current = setTimeout(() => void finish(), VOICE_SEARCH_LIMIT_MS);
      setPhase('listening');
    } catch (e) {
      if (run === attempt.current) fail(e);
    }
  };
  useEffect(() => cancel, []);
  return {
    phase,
    level,
    /** Starts listening; pressed again while listening, searches for what was said so far. */
    toggle: () => {
      if (phase === 'idle') void start();
      else if (phase === 'listening') void finish();
      else if (phase !== 'thinking') cancel();
    },
    cancel,
  };
}
