// Kept free of imports and runtime-only syntax so tests can load it directly in Node.
export type MediaAction = 'probe' | 'toggle' | 'next' | 'previous' | 'volume';
export type MediaState = {
  /** A video or audio element (or the site's player) was found. */
  found: boolean;
  paused: boolean;
  /** 0 to 1. */
  volume: number;
  /** The action could do what was asked (next/previous need a button on the page). */
  done: boolean;
};

/**
 * Captures the handlers a page gives `navigator.mediaSession` (what the keyboard's media
 * keys call). Runs at page start from a registered script, and again from `control` for
 * tabs opened before Media controls was on. Self-contained, like `control`.
 */
export function hookMediaSession() {
  const key = '__nestedTabsMediaHandlers';
  const session = navigator.mediaSession as MediaSession | undefined;
  const scope = window as unknown as Record<string, Map<string, MediaSessionActionHandler>>;
  if (!session || scope[key]) return;
  const handlers = new Map<string, MediaSessionActionHandler>();
  Object.defineProperty(window, key, { value: handlers });
  const original = session.setActionHandler.bind(session);
  session.setActionHandler = (action, handler) => {
    if (handler) handlers.set(action, handler);
    else handlers.delete(action);
    original(action, handler);
  };
}

/**
 * Runs inside the page (main world, so site players such as YouTube's are reachable).
 * Must stay self-contained: Chrome serializes it without its surrounding scope.
 */
export function control(action: MediaAction, value?: number | null): MediaState {
  type Player = HTMLElement & {
    getPlayerState?: () => number;
    playVideo?: () => void;
    pauseVideo?: () => void;
    getVolume?: () => number;
    setVolume?: (v: number) => void;
    unMute?: () => void;
    isMuted?: () => boolean;
  };
  // Capture media-key handlers from now on (a page re-registers them on each track).
  const key = '__nestedTabsMediaHandlers';
  const scope = window as unknown as Record<string, Map<string, MediaSessionActionHandler>>;
  const session = navigator.mediaSession as MediaSession | undefined;
  if (session && !scope[key]) {
    const captured = new Map<string, MediaSessionActionHandler>();
    Object.defineProperty(window, key, { value: captured });
    const original = session.setActionHandler.bind(session);
    session.setActionHandler = (action, handler) => {
      if (handler) captured.set(action, handler);
      else captured.delete(action);
      original(action, handler);
    };
  }
  /** Calls the page's own media-key handler, as pressing the key on a keyboard would. */
  const mediaKey = (name: MediaSessionAction) => {
    const handler = scope[key]?.get(name);
    if (!handler) return false;
    try {
      handler({ action: name } as MediaSessionActionDetails);
      return true;
    } catch {
      return false;
    }
  };
  const yt = document.getElementById('movie_player') as Player | null;
  const player = yt && typeof yt.getPlayerState === 'function' ? yt : null;
  const media = [...document.querySelectorAll<HTMLMediaElement>('video, audio')].filter(
    (m) => m.currentSrc || m.src || m.srcObject,
  );
  const main =
    media.find((m) => !m.paused) ??
    [...media].sort((a, b) => (b.duration || 0) - (a.duration || 0))[0];
  const visible = (el: Element) =>
    !(el as HTMLButtonElement).disabled &&
    el.getClientRects().length > 0 &&
    getComputedStyle(el).visibility !== 'hidden';
  const press = (selectors: string[], words: RegExp) => {
    for (const s of selectors) {
      const el = document.querySelector(s);
      if (el && visible(el)) {
        (el as HTMLElement).click();
        return true;
      }
    }
    // Generic players: a button whose label names a track, song, video or episode.
    const generic = [...document.querySelectorAll('button, [role="button"]')].find(
      (el) =>
        words.test(el.getAttribute('aria-label') || el.getAttribute('title') || '') && visible(el),
    );
    if (generic) (generic as HTMLElement).click();
    return !!generic;
  };
  const paused = () => (player ? player.getPlayerState!() !== 1 : main ? main.paused : true);
  let done = true;
  if (action === 'toggle') {
    if (player) paused() ? player.playVideo!() : player.pauseVideo!();
    else if (main) main.paused ? void main.play().catch(() => {}) : main.pause();
    else done = mediaKey('play');
  } else if (action === 'next') {
    done =
      mediaKey('nexttrack') ||
      press(
        [
          '.ytp-next-button',
          'ytmusic-player-bar .next-button',
          '[data-testid="control-button-skip-forward"]',
          '.skipControl__next',
        ],
        /^(next|skip)( to next)? (track|song|video|episode|item)$/i,
      );
  } else if (action === 'previous') {
    done =
      mediaKey('previoustrack') ||
      press(
        [
          '.ytp-prev-button',
          'ytmusic-player-bar .previous-button',
          '[data-testid="control-button-skip-back"]',
          '.skipControl__previous',
        ],
        /^(previous|prev)( track| song| video| episode| item)$/i,
      );
    // No previous button: start the current track over, like a player's back key.
    if (!done && main) {
      main.currentTime = 0;
      done = true;
    }
  } else if (action === 'volume' && value != null) {
    const v = Math.min(1, Math.max(0, value));
    if (player) {
      player.setVolume!(Math.round(v * 100));
      if (v > 0) player.unMute!();
    } else
      for (const m of media) {
        m.volume = v;
        if (v > 0) m.muted = false;
      }
  }
  const volume = player
    ? player.isMuted!()
      ? 0
      : player.getVolume!() / 100
    : main
      ? main.muted
        ? 0
        : main.volume
      : 1;
  return { found: !!(player || main), paused: paused(), volume, done };
}
