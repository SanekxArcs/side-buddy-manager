import { transientTabs } from '../../core/transient-tabs';
import {
  SNAPSHOT_CAPTURE,
  SNAPSHOT_MIME,
  snapshotUrl,
  storeSnapshot,
  type SnapshotFormat,
  type SnapshotPage,
} from './snapshots';

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
function binary(data: string, type: string) {
  const decoded = atob(data);
  const bytes = new Uint8Array(decoded.length);
  for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
  return new Blob([bytes], { type });
}

/** A fresh background tab avoids changing the scroll, print styles or debugger of a live tab. */
export async function capturePage(page: SnapshotPage, format: SnapshotFormat) {
  const url = snapshotUrl(page.url);
  const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
  if (!tab.id) throw Error('Could not open the page.');
  const target = { tabId: tab.id };
  transientTabs.add(tab.id);
  let attached = false;
  const send = async <T = Record<string, unknown>>(
    method: string,
    params?: Record<string, unknown>,
  ): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return (await Promise.race([
        chrome.debugger.sendCommand(target, method, params),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(Error('Page capture timed out. Please try again.')),
            45_000,
          );
        }),
      ])) as T;
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    await chrome.debugger.attach(target, '1.3');
    attached = true;
    await send('Page.enable');
    await chrome.tabs.update(tab.id, { muted: true });
    const navigation = await send<{ errorText?: string }>('Page.navigate', { url });
    if (navigation.errorText) throw Error(navigation.errorText);
    const deadline = Date.now() + 45_000;
    while ((await chrome.tabs.get(tab.id)).status !== 'complete') {
      if (Date.now() > deadline)
        throw Error('Page loading timed out. Open the page to check it, then try again.');
      await pause(250);
    }
    const loaded = await chrome.tabs.get(tab.id);
    snapshotUrl(loaded.url ?? '');
    // Load lazy images by scrolling a bounded distance. Never click consent, login or page actions.
    await send('Runtime.evaluate', {
      expression: `(async () => {
      const limit = Date.now() + 12000;
      let y = 0;
      while (y < document.documentElement.scrollHeight && Date.now() < limit) {
        window.scrollTo(0, y); y += Math.max(600, innerHeight);
        await new Promise(r => setTimeout(r, 150));
      }
      window.scrollTo(0, 0);
      await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2000))]);
      await new Promise(r => setTimeout(r, 500));
    })()`,
      awaitPromise: true,
      timeout: 20_000,
    });
    const before = await send<{ frameTree: { frame: { loaderId: string; url: string } } }>(
      'Page.getFrameTree',
    );
    const capturedUrl = snapshotUrl(before.frameTree.frame.url);
    const shot = async (full: boolean) => {
      const metrics = await send<{ cssContentSize: { width: number; height: number } }>(
        'Page.getLayoutMetrics',
      );
      const { width, height } = metrics.cssContentSize;
      if (full && (width * height > 60_000_000 || height > 60_000 || width > 16_000))
        throw Error('The page is too large for one full-page image. Choose PDF or HTML archive.');
      const result = await send<{ data: string }>('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: full,
        ...(full ? { clip: { x: 0, y: 0, width, height, scale: 1 } } : {}),
      });
      return binary(result.data, 'image/png');
    };
    let content: Blob;
    if (format === 'png') content = await shot(true);
    else if (format === 'pdf') {
      const result = await send<{ data: string }>('Page.printToPDF', {
        printBackground: true,
        preferCSSPageSize: true,
      });
      content = binary(result.data, SNAPSHOT_MIME.pdf);
    } else {
      const result = await send<{ data: string }>('Page.captureSnapshot', { format: 'mhtml' });
      content = new Blob([result.data], { type: SNAPSHOT_MIME.mhtml });
    }
    const preview = format === 'png' ? content : await shot(false);
    const after = await send<{ frameTree: { frame: { loaderId: string; url: string } } }>(
      'Page.getFrameTree',
    );
    if (
      after.frameTree.frame.loaderId !== before.frameTree.frame.loaderId ||
      after.frameTree.frame.url !== capturedUrl
    )
      throw Error('The page navigated during capture. Please try again.');
    const id = crypto.randomUUID();
    await storeSnapshot(
      {
        id,
        bookmarkId: page.id,
        title: page.title || loaded.title || url,
        url,
        capturedUrl,
        createdAt: Date.now(),
        format,
        size: content.size,
      },
      content,
      preview,
    );
    return id;
  } finally {
    if (attached) await chrome.debugger.detach(target).catch(() => {});
    await chrome.tabs.remove(tab.id).catch(() => {});
    transientTabs.delete(tab.id);
  }
}

export function registerSnapshotCapture() {
  let busy = false;
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message?.type !== SNAPSHOT_CAPTURE) return;
    if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL('')))
      return;
    if (busy) {
      reply({ ok: false, error: 'A snapshot is already being captured. Please wait.' });
      return;
    }
    const page = message.page;
    if (
      !page ||
      typeof page.id !== 'string' ||
      typeof page.url !== 'string' ||
      typeof page.title !== 'string' ||
      !['png', 'pdf', 'mhtml'].includes(message.format)
    ) {
      reply({ ok: false, error: 'Invalid snapshot request.' });
      return;
    }
    busy = true;
    void capturePage(page, message.format)
      .then(
        (id) => reply({ ok: true, id }),
        (error) =>
          reply({ ok: false, error: error instanceof Error ? error.message : String(error) }),
      )
      .finally(() => {
        busy = false;
      });
    return true;
  });
}
