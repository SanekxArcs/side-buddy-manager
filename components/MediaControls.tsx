import { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from 'lucide-react';
import { t } from '../lib/i18n';
import { cn } from '../lib/utils';
import { mediaAction, type MediaAction } from '../lib/media';
import { Popover, PopoverAnchor, PopoverContent } from './ui/popover';

const iconButton =
  'flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40';

/** Runs an action and says so when the page has nothing to act on. */
async function act(tabId: number, action: MediaAction, onError?: (message: string) => void) {
  try {
    const state = await mediaAction(tabId, action);
    if (!state) onError?.(t('No player found on this page.'));
    else if (!state.done)
      onError?.(
        t(action === 'next' ? 'This player has no next button.' : 'This player cannot do that.'),
      );
    return state;
  } catch (e) {
    // Chrome refuses some pages (Web Store, chrome://, PDF viewer); keep the reason for debugging.
    console.warn('Media controls:', e);
    onError?.(t('This page does not allow extensions to control it.'));
  }
}

/**
 * Play/pause for a tab that played sound. Previous and next slide in on its left on hover,
 * so the play/pause button never moves under the pointer.
 */
export function MediaButtons(props: {
  tabId: number;
  playing: boolean;
  tabIndex?: number;
  onError?: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  // Chrome reports sound a moment later; show the requested state until it catches up.
  const [expected, setExpected] = useState<boolean>();
  useEffect(() => setExpected(undefined), [props.playing]);
  const playing = expected ?? props.playing;
  const run = async (action: MediaAction) => {
    setBusy(true);
    try {
      const state = await act(props.tabId, action, props.onError);
      if (action === 'toggle' && state?.found) setExpected(!state.paused);
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="media-buttons flex shrink-0 items-center animate-in fade-in-0 zoom-in-75 duration-200">
      <span className="media-skips">
        <button
          className={iconButton}
          title={t('Previous')}
          aria-label={t('Previous')}
          disabled={busy}
          tabIndex={props.tabIndex}
          onClick={() => void run('previous')}
        >
          <SkipBack className="size-3" />
        </button>
        <button
          className={iconButton}
          title={t('Next')}
          aria-label={t('Next')}
          disabled={busy}
          tabIndex={props.tabIndex}
          onClick={() => void run('next')}
        >
          <SkipForward className="size-3" />
        </button>
      </span>
      <button
        className={cn(iconButton, 'transition-colors', playing && 'text-primary')}
        title={playing ? t('Pause') : t('Play')}
        aria-label={playing ? t('Pause') : t('Play')}
        disabled={busy}
        tabIndex={props.tabIndex}
        onClick={() => void run('toggle')}
      >
        {/* Keyed so the new icon pops in when the state flips. */}
        <span
          key={playing ? 'pause' : 'play'}
          className="flex animate-in fade-in-0 zoom-in-50 spin-in-12 duration-200"
        >
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </span>
      </button>
    </span>
  );
}

/** A tab's mute state and page volume, read while `active` (a popup or menu is open). */
function useTabSound(tabId: number, controls: boolean, active: boolean) {
  const [volume, setVolume] = useState<number>();
  const [muted, setMuted] = useState(false);
  const sendTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!active) return;
    let live = true;
    void chrome.tabs
      .get(tabId)
      .then((tab) => live && setMuted(!!tab.mutedInfo?.muted))
      .catch(() => {});
    if (controls)
      void mediaAction(tabId, 'probe')
        .then((state) => live && setVolume(state?.found ? state.volume : undefined))
        .catch(() => live && setVolume(undefined));
    return () => {
      live = false;
    };
  }, [active, tabId, controls]);
  useEffect(() => () => clearTimeout(sendTimer.current), []);
  const changeVolume = (value: number) => {
    setVolume(value);
    clearTimeout(sendTimer.current);
    sendTimer.current = setTimeout(
      () => void mediaAction(tabId, 'volume', value).catch(() => {}),
      40,
    );
  };
  const toggleMute = () => {
    setMuted(!muted);
    void chrome.tabs.update(tabId, { muted: !muted }).catch(() => setMuted(muted));
  };
  return { volume, muted, changeVolume, toggleMute };
}

/** Mute switch plus, with Media controls on, the page's volume bar. */
function VolumeBar(props: {
  sound: ReturnType<typeof useTabSound>;
  title: string;
  controls: boolean;
}) {
  const { volume, muted, changeVolume, toggleMute } = props.sound;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      <button
        className={cn(iconButton, 'size-6', muted && 'text-destructive')}
        title={muted ? t('Unmute tab') : t('Mute tab')}
        aria-label={muted ? t('Unmute tab') : t('Mute tab')}
        onClick={toggleMute}
      >
        {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
      </button>
      {props.controls && volume !== undefined ? (
        <>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(volume * 100)}
            aria-label={t('Volume for {0}', [props.title])}
            className="volume-range min-w-0 flex-1"
            onChange={(e) => changeVolume(Number(e.target.value) / 100)}
          />
          <span className="w-7 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground">
            {Math.round(volume * 100)}
          </span>
        </>
      ) : (
        <span className="text-[11px] leading-snug text-muted-foreground">
          {props.controls
            ? t('No volume control on this page.')
            : t('Turn on Media controls in Settings for a volume bar.')}
        </span>
      )}
    </span>
  );
}

/** Inline volume control for one player in the header's sound list. */
export function TabVolumeBar(props: { tabId: number; title: string; controls: boolean }) {
  const sound = useTabSound(props.tabId, props.controls, true);
  return (
    <div className="flex min-w-0 items-center px-1 pb-1">
      <VolumeBar sound={sound} title={props.title} controls={props.controls} />
    </div>
  );
}

/**
 * The speaker on a tab playing sound. Click switches to the tab; hovering opens a volume
 * bar (with Media controls on) and a mute switch that works on any site.
 */
export function SoundButton(props: {
  tabId: number;
  title: string;
  controls: boolean;
  tabIndex?: number;
  onOpen: () => void;
}) {
  const [open, setOpen] = useState(false);
  const sound = useTabSound(props.tabId, props.controls, open);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hold = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const release = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 250);
  };
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  const { muted, volume } = sound;
  const Icon =
    muted || volume === 0 ? VolumeX : volume !== undefined && volume < 0.5 ? Volume1 : Volume2;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <button
          className="flex shrink-0 items-center rounded p-0.5 text-primary transition-colors animate-in fade-in-0 zoom-in-75 duration-300 hover:bg-muted"
          title={t('Playing sound · switch to this tab')}
          aria-label={t('Playing sound · switch to {0}', [props.title])}
          onClick={props.onOpen}
          onPointerEnter={hold}
          onPointerLeave={release}
          onFocus={hold}
          onBlur={release}
          tabIndex={props.tabIndex}
        >
          <Icon className={cn('size-3.5', !muted && 'sound-wave')} />
        </button>
      </PopoverAnchor>
      <PopoverContent
        side="bottom"
        align="end"
        className="flex w-52 items-center gap-2 p-2"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onPointerEnter={hold}
        onPointerLeave={release}
      >
        <VolumeBar sound={sound} title={props.title} controls={props.controls} />
      </PopoverContent>
    </Popover>
  );
}

/**
 * Media bar at the top of an item menu (rows and pinned tiles): previous, play/pause and
 * next with Media controls on, plus mute and volume.
 */
export function MediaMenu(props: {
  tabId: number;
  title: string;
  playing: boolean;
  controls: boolean;
  onError?: (message: string) => void;
}) {
  const sound = useTabSound(props.tabId, props.controls, true);
  return (
    <div
      className="mb-2 flex items-center gap-1.5 rounded-md border bg-muted/40 p-1.5 animate-in fade-in-0 slide-in-from-top-1 duration-200"
      role="group"
      aria-label={t('Media controls for {0}', [props.title])}
    >
      {props.controls && (
        <span className="media-always">
          <MediaButtons tabId={props.tabId} playing={props.playing} onError={props.onError} />
        </span>
      )}
      <VolumeBar sound={sound} title={props.title} controls={props.controls} />
    </div>
  );
}
