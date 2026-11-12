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
function useTabSound(tabId: number, controls: boolean, active: boolean, knownMuted?: boolean) {
  const [volume, setVolume] = useState<number>();
  const [muted, setMuted] = useState(!!knownMuted);
  // The tree's binding follows Chrome, so a mute from the tab strip shows here too.
  useEffect(() => {
    if (knownMuted !== undefined) setMuted(knownMuted);
  }, [knownMuted]);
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
  /** False when the row shows its own mute button. */
  mute?: boolean;
  /** False hides the "no volume" and "turn on Media controls" notes. */
  hint?: boolean;
}) {
  const { volume, muted, changeVolume, toggleMute } = props.sound;
  const bar = props.controls && volume !== undefined;
  if (!bar && props.hint === false && props.mute === false) return null;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      {props.mute !== false && (
        <button
          className={cn(iconButton, 'size-6', muted && 'text-destructive')}
          title={muted ? t('Unmute tab') : t('Mute tab')}
          aria-label={muted ? t('Unmute tab') : t('Mute tab')}
          onClick={toggleMute}
        >
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
      )}
      {bar ? (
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
      ) : props.hint === false ? null : (
        <span className="text-[11px] leading-snug text-muted-foreground">
          {props.controls
            ? t('No volume control on this page.')
            : t('Turn on Media controls in Settings for a volume bar.')}
        </span>
      )}
    </span>
  );
}

/**
 * One player in the header's sound list: the tab (`children`), its media buttons, a mute
 * switch and the volume bar. Mute is Chrome's tab mute, so the tab stays silent even when
 * it starts playing again, until it is unmuted.
 */
export function PlayerControls(props: {
  tabId: number;
  title: string;
  playing: boolean;
  muted?: boolean;
  controls: boolean;
  /** Leaves out the setup hints, for the list that stays open under the header. */
  quiet?: boolean;
  onError?: (message: string) => void;
  children: React.ReactNode;
}) {
  const sound = useTabSound(props.tabId, props.controls, true, props.muted);
  const { muted, toggleMute } = sound;
  return (
    <div className="flex flex-col gap-0.5" data-player={props.tabId}>
      <div className="flex items-center gap-1">
        {props.children}
        {props.controls && (
          <span className="media-always">
            <MediaButtons tabId={props.tabId} playing={props.playing} onError={props.onError} />
          </span>
        )}
        <button
          className={cn(
            iconButton,
            'size-6',
            muted && 'bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive',
          )}
          title={muted ? t('Muted · stays silent until you unmute it') : t('Mute this tab, even when it plays again')}
          aria-label={muted ? t('Unmute {0}', [props.title]) : t('Mute {0}', [props.title])}
          aria-pressed={muted}
          onClick={toggleMute}
        >
          {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
        </button>
      </div>
      <div className="flex min-w-0 items-center px-1 empty:hidden">
        <VolumeBar
          sound={sound}
          title={props.title}
          controls={props.controls}
          mute={false}
          hint={!props.quiet}
        />
      </div>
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
  const button = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  /** Escape from inside the popover hands focus back to the speaker. */
  const returnFocus = useRef(false);
  /** That focus must not reopen the popover it just closed. */
  const quietFocus = useRef(false);
  const hold = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const focusInside = () =>
    content.current?.querySelector<HTMLElement>('button, input')?.focus({ preventScroll: true });
  /** Keyboard focus in mute or volume keeps the popover open whatever the pointer does. */
  const focusWithin = () => !!content.current?.contains(document.activeElement);
  const release = () => {
    clearTimeout(closeTimer.current);
    if (focusWithin()) return;
    closeTimer.current = setTimeout(() => {
      if (!focusWithin()) setOpen(false);
    }, 250);
  };
  /** Close from inside and hand focus back to the speaker without reopening the popover. */
  const closeToSpeaker = () => {
    clearTimeout(closeTimer.current);
    returnFocus.current = true;
    setOpen(false);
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
          ref={button}
          onClick={props.onOpen}
          onPointerEnter={hold}
          onPointerLeave={release}
          onFocus={() => {
            if (quietFocus.current) quietFocus.current = false;
            else hold();
          }}
          onBlur={release}
          // Enter and Space keep switching to the tab; Arrow Down moves into mute and volume.
          onKeyDown={(e) => {
            if (e.key !== 'ArrowDown' || e.altKey || e.ctrlKey || e.metaKey) return;
            e.preventDefault();
            e.stopPropagation();
            hold();
            // Opened by focus already, or opening now: focus once the content is mounted.
            if (content.current) focusInside();
            else requestAnimationFrame(focusInside);
          }}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-keyshortcuts="ArrowDown"
          tabIndex={props.tabIndex}
        >
          <Icon className={cn('size-3.5', !muted && 'sound-wave')} />
        </button>
      </PopoverAnchor>
      <PopoverContent
        side="bottom"
        align="end"
        ref={content}
        className="flex w-52 items-center gap-2 p-2"
        // Hover and focus open it without moving focus; Arrow Down on the speaker moves it in.
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (!returnFocus.current) return;
          returnFocus.current = false;
          if (document.activeElement === button.current) return;
          quietFocus.current = true;
          button.current?.focus({ preventScroll: true });
        }}
        onEscapeKeyDown={() => {
          returnFocus.current = !!content.current?.contains(document.activeElement);
        }}
        onPointerEnter={hold}
        onPointerLeave={release}
        onFocus={hold}
        onBlur={release}
        // Keys here belong to mute and volume, not to the tree row behind the portal.
        // Radix closes on Escape from a document listener, so this does not block it.
        onKeyDown={(e) => e.stopPropagation()}
        // The content is portalled to the end of <body>, away from its row, and Radix's focus
        // scope would wrap Tab inside it. Tab past either end closes it back onto the speaker
        // instead; Tab between mute and volume stays. Capture runs before the scope's handler.
        onKeyDownCapture={(e) => {
          if (e.key !== 'Tab' || e.altKey || e.ctrlKey || e.metaKey) return;
          const controls = [
            ...(content.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)') ?? []),
          ];
          const edge = e.shiftKey ? controls[0] : controls[controls.length - 1];
          if (edge && document.activeElement !== edge) return;
          e.preventDefault();
          e.stopPropagation();
          closeToSpeaker();
        }}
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
