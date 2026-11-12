import { t } from '../../lib/i18n';

/**
 * Chrome does not show the microphone prompt inside the side panel. This small window asks
 * for it once; the answer is remembered for the whole extension and the window closes.
 */
const title = document.getElementById('title')!;
const text = document.getElementById('text')!;
const retry = document.getElementById('retry') as HTMLButtonElement;
document.title = `${t('Microphone')} · Side Buddy Manager`;
retry.textContent = t('Ask again');

async function ask() {
  retry.hidden = true;
  title.textContent = t('Allow the microphone');
  text.textContent = t(
    'Chrome is asking whether Side Buddy Manager may use the microphone. It is used only while you dictate a task.',
  );
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    title.textContent = t('Microphone allowed');
    text.textContent = t('Go back to the panel: it is listening now.');
    setTimeout(() => {
      window.close();
      // A window Chrome opened for the extension may refuse to close itself.
      void chrome.windows.getCurrent().then((win) => {
        if (win.id != null) void chrome.windows.remove(win.id);
      });
    }, 900);
  } catch {
    title.textContent = t('The microphone is blocked');
    text.textContent = t(
      'Click the icon at the left of the address bar of this window, allow the microphone, then ask again.',
    );
    retry.hidden = false;
  }
}
retry.addEventListener('click', () => void ask());
void ask();
