import { record, type Recording } from '../../lib/voice';
import { RECORDER, type RecorderAnswer, type RecorderMessage } from '../../lib/voice-remote';
import { playWorkdaySound, WORKDAY_SOUND, type SoundMessage } from '../../lib/workday-sound';

/**
 * An offscreen page that records the microphone for the search overlay. The overlay is a
 * frame inside somebody's web page, where Chrome would ask for the microphone in the name
 * of that site; here the recording belongs to the extension and uses its own permission.
 * It also plays the work day's reminder sounds, which the background worker cannot.
 */
let current: Recording | undefined;
let sent = 0;
let playing = 0;
const close = () => setTimeout(() => !current && !playing && window.close(), 200);

chrome.runtime.onMessage.addListener((message: SoundMessage, sender, respond) => {
  if (sender.id !== chrome.runtime.id || message?.target !== WORKDAY_SOUND) return;
  playing++;
  void playWorkdaySound(message.kind, message.volume)
    .catch((e) => console.error('Work day sound:', e))
    .finally(() => {
      playing--;
      respond({ ok: true });
      close();
    });
  return true;
});

chrome.runtime.onMessage.addListener(
  (message: RecorderMessage, sender, respond: (answer: RecorderAnswer) => void) => {
    if (sender.id !== chrome.runtime.id || message?.target !== RECORDER) return;
    if (message.action === 'start') {
      current?.cancel();
      current = undefined;
      void record({
        language: 'en',
        onLevel: (level) => {
          // Ten times a second is enough for the pulsing button.
          if (++sent % 2) return;
          void chrome.runtime.sendMessage({ type: 'voiceLevel', level }).catch(() => {});
        },
      })
        .then((started) => {
          current = started;
          respond({ ok: true });
        })
        .catch((error) => {
          respond({
            ok: false,
            error:
              error instanceof DOMException &&
              (error.name === 'NotAllowedError' || error.name === 'SecurityError')
                ? 'mic'
                : error instanceof Error
                  ? error.message
                  : String(error),
          });
          close();
        });
      return true;
    }
    const recording = current;
    current = undefined;
    if (message.action === 'stop') {
      void (recording ? recording.stop() : Promise.resolve(undefined))
        .then((audio) => respond({ ok: true, audio }))
        .catch(() => respond({ ok: true }))
        .finally(close);
      return true;
    }
    recording?.cancel();
    respond({ ok: true });
    close();
    return;
  },
);
