import { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from 'lucide-react';
import { t } from '../lib/i18n';
import { cn } from '../lib/utils';
import {
  mediaAction,
  useVolumeMode,
  useVolumeSnap,
  useVolumeTenths,
  type MediaAction,
} from '../lib/media';
import {
  VOLUME_TRACK,
  stepVolume,
  volumeAt,
  volumePosition,
  inTenths,
  volumeLabel,
  volumeRuler,
  volumeUnit,
  unitGain,
} from '../lib/volume-scale';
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

/**
 * The volume slider and its percent. Its value is a position on the bar; Settings choose
 * the mode (Linear, Custom with room for quiet volumes, or Perceptual in decibels) and
 * whether it stops only at marks. It takes and gives the page gain (0–1) and works in the
 * mode's units, so switching modes moves the thumb but never the volume. Keys move one mark at a time, so arrows never get stuck between marks. While the
 * thumb is dragged a ruler slides out under the bar with its marks.
 */
function VolumeRange(props: { gain: number; label: string; onChange: (gain: number) => void }) {
  const scale = { snap: useVolumeSnap(), mode: useVolumeMode(), tenths: useVolumeTenths() };
  const unit = volumeUnit(props.gain, scale.mode);
  /** Shown number: the volume in percent, or in Perceptual the bar position in percent. */
  const percent = Math.round(unit);
  const label = volumeLabel(unit, scale);
  /** One decimal shown: the number gets a wider slot, and the ruler stops short of it. */
  const decimal = scale.tenths && !scale.snap;
  /** Whole percents by default; tenths with 0.1 steps or smooth Perceptual. */
  const moved = (next: number) =>
    inTenths(scale) ? Math.abs(next - unit) >= 0.05 : next !== percent;
  const send = (next: number) => moved(next) && props.onChange(unitGain(next, scale.mode));
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    if (!dragging) return;
    // The pointer can be released anywhere, even outside the bar.
    const stop = () => setDragging(false);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stop);
    };
  }, [dragging]);
  const keys: Record<string, number> = {
    ArrowUp: 1,
    ArrowRight: 1,
    ArrowDown: -1,
    ArrowLeft: -1,
    PageUp: 3,
    PageDown: -3,
    Home: -Infinity,
    End: Infinity,
  };
  const ruler = volumeRuler(scale);
  /** Left edge of a mark: the thumb's centre runs 8px inside each end of the bar. */
  const at = (v: number) =>
    `calc(8px + (100% - 16px) * ${volumePosition(v, scale) / VOLUME_TRACK})`;
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="flex h-6 min-w-0 items-center gap-2">
        <input
          type="range"
          min={0}
          max={VOLUME_TRACK}
          step={1}
          value={volumePosition(unit, scale)}
          aria-label={props.label}
          aria-valuetext={`${label}%`}
          className="volume-range min-w-0 flex-1"
          onPointerDown={(e) => e.button === 0 && setDragging(true)}
          onChange={(e) => {
            send(volumeAt(Number(e.target.value), scale));
          }}
          onKeyDown={(e) => {
            const steps = keys[e.key] as number | undefined;
            if (steps === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
            e.preventDefault();
            send(Number.isFinite(steps) ? stepVolume(unit, steps, scale) : steps > 0 ? 100 : 0);
          }}
        />
        <span
          className={cn(
            'shrink-0 text-right text-[10px] tabular-nums text-muted-foreground',
            decimal ? 'w-8' : 'w-7',
          )}
        >
          {label}
        </span>
      </span>
      <span
        className={cn(
          'volume-ruler grid transition-[grid-template-rows,opacity] duration-200 ease-out',
          dragging ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
          // Under the bar only: the number beside it is w-7 or w-8, plus the gap-2.
          decimal ? 'pr-10' : 'pr-9',
        )}
        data-open={dragging || undefined}
        aria-hidden
      >
        <span className="overflow-hidden">
          <span
            className={cn(
              'relative block h-4 transition-transform duration-200 ease-out',
              !dragging && '-translate-y-2',
            )}
          >
            {ruler.ticks.map((v) => {
              const major = ruler.labels.includes(v);
              return (
                <span
                  key={v}
                  className={cn(
                    'absolute top-0 w-px -translate-x-1/2 rounded-full',
                    major ? 'h-1.5' : 'h-1',
                    v === percent
                      ? 'bg-primary'
                      : major
                        ? 'bg-muted-foreground/70'
                        : 'bg-muted-foreground/35',
                  )}
                  style={{ left: at(v) }}
                />
              );
            })}
            {ruler.labels.map((v) => (
              <span
                key={v}
                className={cn(
                  'absolute top-1.5 -translate-x-1/2 text-[8px] leading-none tabular-nums',
                  v === percent ? 'font-medium text-primary' : 'text-muted-foreground',
                )}
                style={{ left: at(v) }}
              >
                {v}
              </span>
            ))}
          </span>
        </span>
      </span>
    </span>
  );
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
    // Top-aligned so the ruler opening under the bar never moves the bar under the pointer.
    <span className="flex min-w-0 flex-1 items-start gap-2">
      {props.mute !== false && (
        <button
          className={cn(iconButton, 'size-6', muted && 'text-destructive-text')}
          title={muted ? t('Unmute tab') : t('Mute tab')}
          aria-label={muted ? t('Unmute tab') : t('Mute tab')}
          onClick={toggleMute}
        >
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
      )}
      {bar ? (
        <>
          <VolumeRange
            gain={volume}
            label={t('Volume for {0}', [props.title])}
            onChange={changeVolume}
          />
        </>
      ) : props.hint === false ? null : (
        <span className="self-center text-[11px] leading-snug text-muted-foreground">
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
            muted &&
              'bg-destructive/10 text-destructive-text hover:bg-destructive/15 hover:text-destructive-text',
          )}
          title={
            muted
              ? t('Muted · stays silent until you unmute it')
              : t('Mute this tab, even when it plays again')
          }
          aria-label={muted ? t('Unmute {0}', [props.title]) : t('Mute {0}', [props.title])}
          aria-pressed={muted}
          onClick={toggleMute}
        >
          {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
        </button>
      </div>
      <div className="flex min-w-0 items-center pr-1 pl-[7px] empty:hidden">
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
            ...(content.current?.querySelectorAll<HTMLElement>(
              'button:not(:disabled), input:not(:disabled)',
            ) ?? []),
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
