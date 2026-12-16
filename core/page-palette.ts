// Executed only after the user invokes the extension shortcut. The iframe keeps
// site CSS and scripts out of the extension UI; it never reads page content.
// `title` arrives translated from the worker: an injected function cannot import t().
export function mountPalette(url: string, origin?: string, title = 'Side Buddy Manager search') {
  // With use_dynamic_url the iframe loads from a per-session GUID URL, but its document
  // origin is still the static extension origin, so accept either for the close message.
  const allowed = new Set([new URL(url).origin, ...(origin ? [origin] : [])]);
  const id = 'nested-tabs-command-palette';
  const existing = document.getElementById(id);
  if (existing) {
    existing.dispatchEvent(new Event('nested-palette-dismiss'));
    return;
  }
  const focus = document.activeElement as HTMLElement | null;
  const host = document.createElement('div');
  host.id = id;
  host.style.cssText =
    'position:fixed!important;inset:0!important;z-index:2147483647!important;display:block!important;';
  const root = host.attachShadow({ mode: 'closed' });
  const backdrop = document.createElement('div');
  backdrop.style.cssText =
    'position:absolute;inset:0;background:rgba(0,0,0,.38);display:flex;justify-content:center;align-items:flex-start;padding:12vh 16px 16px;box-sizing:border-box;';
  const frame = document.createElement('iframe');
  frame.src = url;
  frame.title = title;
  frame.style.cssText =
    'width:560px;max-width:100%;height:450px;max-height:75vh;border:0;border-radius:12px;color-scheme:dark;box-shadow:0 24px 80px #0008;';
  const close = () => {
    window.removeEventListener('message', onMessage);
    document.removeEventListener('visibilitychange', onHidden);
    host.remove();
    focus?.focus();
  };
  // A palette left open in a background tab keeps a chrome-extension:// frame in the page,
  // and other extensions' debugger/scripting calls on that tab then fail.
  const onHidden = () => {
    if (document.visibilityState === 'hidden') close();
  };
  host.addEventListener('nested-palette-dismiss', close, { once: true });
  const onMessage = (e: MessageEvent) => {
    if (
      e.source === frame.contentWindow &&
      allowed.has(e.origin) &&
      e.data?.type === 'nested-palette-close'
    )
      close();
  };
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  window.addEventListener('message', onMessage);
  document.addEventListener('visibilitychange', onHidden);
  backdrop.append(frame);
  root.append(backdrop);
  document.documentElement.append(host);
  frame.focus();
}
