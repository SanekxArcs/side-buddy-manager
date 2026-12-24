import { useState, type ReactNode } from 'react';
import {
  Bell,
  BellOff,
  Briefcase,
  Coffee,
  Pause,
  Pencil,
  Play,
  Square,
  Utensils,
} from 'lucide-react';
import {
  activeRest,
  breakInMs,
  dayEnded,
  dayStart,
  dueRests,
  isOpen,
  overtimeMs,
  plannedEnd,
  restElapsed,
  restLeftMs,
  restRemaining,
  restRunning,
  workedMs,
  type RestType,
  type WorkdayCommand,
} from '../../core/workday';
import { dayKey, timeOn } from '../../core/tasks';
import { t, errorText } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import {
  dismissWorkdayAway,
  useClock,
  useWorkdayAway,
  useWorkdaySettings,
  useWorkdayStore,
  workdayRequest,
} from '../../lib/use-workday';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';

const pad = (n: number) => String(n).padStart(2, '0');
/** 5:07 for five hours seven minutes. */
export const clockText = (ms: number) => {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  return `${Math.floor(minutes / 60)}:${pad(minutes % 60)}`;
};
/** 12:40 for minutes and seconds; hours join in front when there are any. */
const countdown = (ms: number) => {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  const hours = Math.floor(seconds / 3600);
  return `${hours ? hours + ':' + pad(Math.floor(seconds / 60) % 60) : Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
};
/** 1h 05m, or 12m under an hour. */
export const hoursText = (ms: number) => {
  const minutes = Math.round(Math.max(0, ms) / 60000);
  return minutes >= 60
    ? t('{0}h {1}m', [Math.floor(minutes / 60), pad(minutes % 60)])
    : t('{0}m', [minutes]);
};
export const timeText = (at: number) => {
  const d = new Date(at);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Everything the card and the menu chip show, derived from the store at `now`. */
function useWorkday() {
  const store = useWorkdayStore();
  const settings = useWorkdaySettings();
  const away = useWorkdayAway();
  const today = store.days[dayKey(Date.now())];
  const now = useClock(isOpen(today));
  // After midnight the stored day is yesterday's until the worker closes it.
  const day = store.days[dayKey(now)];
  const rest = activeRest(day);
  return { store, settings, away, day, rest, now, open: isOpen(day) };
}

function Bar({ value, tone }: { value: number; tone?: 'rest' | 'over' }) {
  return (
    <div className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
      <div
        className={cn(
          'h-full rounded-full transition-[width] duration-500',
          tone === 'over' ? 'bg-amber-500' : tone === 'rest' ? 'bg-sky-500' : 'bg-primary',
        )}
        style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }}
      />
    </div>
  );
}

/**
 * The work day's control: start and end the day, take lunch and breaks, and see the time
 * worked. Small enough for the narrow panel; the same card opens from the menu bar.
 */
export function WorkdayCard({ className }: { className?: string }) {
  const { settings, away, day, rest, now, open } = useWorkday();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  if (!settings.enabled) return null;
  const send = (command: WorkdayCommand) => {
    setBusy(true);
    setError('');
    return workdayRequest(command)
      .catch((e) => setError(errorText(e instanceof Error ? e.message : String(e))))
      .finally(() => setBusy(false));
  };
  const frame = (children: ReactNode) => (
    <section
      aria-label={t('Work day')}
      data-workday={rest ? 'rest' : open ? 'open' : day ? 'ended' : 'idle'}
      className={cn('space-y-1.5 text-xs', className)}
    >
      {children}
      {error && (
        <p role="alert" className="text-[11px] text-destructive-text">
          {error}
        </p>
      )}
    </section>
  );

  if (!day || !open) {
    const worked = day ? workedMs(day, now) : 0;
    const over = day ? overtimeMs(day, now) : 0;
    return frame(
      <div className="flex items-center gap-2">
        <Button
          size="xs"
          className="h-7"
          disabled={busy}
          onClick={() => void send({ type: 'workdayStart' })}
        >
          <Play />
          {day ? t('Continue day') : t('Start day')}
        </Button>
        <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground tabular-nums">
          {day
            ? `${timeText(dayStart(day))}–${timeText(dayEnded(day)!)} · ${t('{0} worked', [hoursText(worked)])}` +
              (over >= 60000 ? ` · +${hoursText(over)}` : '')
            : t('Planned {0}–{1}', [settings.startTime, settings.endTime])}
        </span>
      </div>,
    );
  }

  if (rest) {
    const running = restRunning(rest);
    const left = restRemaining(rest, now);
    const over = restElapsed(rest, now) - rest.planned * 60000;
    const Icon = rest.type === 'lunch' ? Utensils : Coffee;
    return frame(
      <>
        <div className="flex items-baseline gap-2">
          <Icon aria-hidden className="size-3.5 shrink-0 self-center text-sky-500" />
          <strong className="text-lg leading-none font-semibold tracking-tight tabular-nums">
            {left > 0 ? countdown(left) : '+' + countdown(over)}
          </strong>
          <span
            className={cn(
              'min-w-0 truncate text-[11px]',
              left > 0 ? 'text-muted-foreground' : 'text-amber-600 dark:text-amber-400',
            )}
          >
            {!running
              ? t(rest.type === 'lunch' ? 'Lunch paused' : 'Break paused')
              : left > 0
                ? t(rest.type === 'lunch' ? 'of lunch left' : 'of the break left')
                : t(rest.type === 'lunch' ? 'over lunch' : 'over the break')}
          </span>
        </div>
        <Bar
          value={restElapsed(rest, now) / (rest.planned * 60000)}
          tone={left > 0 ? 'rest' : 'over'}
        />
        <div className="flex flex-wrap items-center gap-1">
          <Button
            size="xs"
            disabled={busy}
            onClick={() => void send({ type: 'workdayRestFinish' })}
          >
            <Briefcase />
            {t('Back to work')}
          </Button>
          {running ? (
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              title={t('Work for a moment; the rest keeps the time it has left.')}
              onClick={() => void send({ type: 'workdayRestPause' })}
            >
              <Pause />
              {t('Pause')}
            </Button>
          ) : (
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => void send({ type: 'workdayRestStart', rest: rest.type })}
            >
              <Play />
              {t('Resume')}
            </Button>
          )}
          <Button
            size="icon-xs"
            variant="ghost"
            className="ml-auto"
            disabled={busy}
            aria-pressed={!!rest.muted}
            aria-label={t(
              rest.muted ? 'Ring when the time is over' : 'Do not ring when the time is over',
            )}
            title={t(
              rest.muted ? 'Ring when the time is over' : 'Do not ring when the time is over',
            )}
            onClick={() => void send({ type: 'workdayRestMute', muted: !rest.muted })}
          >
            {rest.muted ? <BellOff /> : <Bell />}
          </Button>
        </div>
      </>,
    );
  }

  const worked = workedMs(day, now);
  const end = plannedEnd(day, now);
  const over = overtimeMs(day, now);
  const due = dueRests(settings, day, now);
  const nextBreak = breakInMs(settings, day, now);
  const hadLunch = day.rests.some((r) => r.type === 'lunch');
  const restButton = (type: RestType, Icon: typeof Coffee, label: string) => {
    const isDue = due.includes(type);
    return (
      <Button
        size="xs"
        variant={isDue ? 'default' : 'outline'}
        disabled={busy}
        data-due={isDue || undefined}
        title={t('{0} left today', [hoursText(restLeftMs(day, type, now))])}
        onClick={() => void send({ type: 'workdayRestStart', rest: type })}
      >
        <Icon />
        {label}
      </Button>
    );
  };
  return frame(
    <>
      <div className="flex items-baseline gap-2">
        <strong className="text-lg leading-none font-semibold tracking-tight tabular-nums">
          <span className="sr-only">{t('Worked today')}: </span>
          {countdown(worked)}
        </strong>
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-[11px] tabular-nums',
            over >= 60000 ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground',
          )}
        >
          {over >= 60000 ? t('+{0} overtime', [hoursText(over)]) : t('until {0}', [timeText(end)])}
        </span>
        {editing ? (
          <Input
            type="time"
            autoFocus
            aria-label={t('Day started at')}
            defaultValue={timeText(day.sessions[day.sessions.length - 1]!.start)}
            className="h-6 w-20 flex-none px-1.5"
            onBlur={(e) => {
              setEditing(false);
              const at = e.target.value ? timeOn(day.day, e.target.value) : NaN;
              if (at && at !== day.sessions[day.sessions.length - 1]!.start)
                void send({ type: 'workdayEditStart', at });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') setEditing(false);
            }}
          />
        ) : (
          <button
            type="button"
            className="group flex shrink-0 items-center gap-1 rounded text-[11px] text-muted-foreground tabular-nums hover:text-foreground"
            title={t('Change when the day started')}
            onClick={() => setEditing(true)}
          >
            {t('from {0}', [timeText(dayStart(day))])}
            <Pencil
              aria-hidden
              className="size-2.5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
          </button>
        )}
      </div>
      <Bar
        value={(now - dayStart(day)) / Math.max(1, end - dayStart(day))}
        tone={over >= 60000 ? 'over' : undefined}
      />
      {away && (
        <div
          className="flex flex-wrap items-center gap-1 rounded-md bg-muted px-1.5 py-1"
          role="status"
        >
          <span className="min-w-0 flex-1 text-[11px]">
            {t('Away {0}–{1}. Count it as:', [timeText(away.from), timeText(away.to)])}
          </span>
          <Button
            size="xs"
            variant="outline"
            disabled={busy}
            onClick={() => void dismissWorkdayAway()}
          >
            {t('Work')}
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={busy}
            onClick={() => void send({ type: 'workdayAway', ...away, as: 'break' })}
          >
            {t('Break')}
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={busy}
            title={t('Takes this time off the day; the planned finish moves later.')}
            onClick={() => void send({ type: 'workdayAway', ...away, as: 'off' })}
          >
            {t('Time off')}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1">
        {(!hadLunch || due.includes('lunch')) && restButton('lunch', Utensils, t('Lunch'))}
        {restButton('break', Coffee, t('Break'))}
        {due.length > 0 ? (
          <Button
            size="xs"
            variant="ghost"
            className="font-normal text-muted-foreground"
            disabled={busy}
            onClick={() => void send({ type: 'workdayRestSkip', rest: due[0]! })}
          >
            {t('Skip today')}
          </Button>
        ) : (
          nextBreak !== undefined && (
            <span className="truncate text-[11px] text-muted-foreground tabular-nums">
              {t('break in {0}', [hoursText(nextBreak)])}
            </span>
          )
        )}
        <Button
          size="xs"
          variant={now >= end ? 'default' : 'outline'}
          className="ml-auto"
          disabled={busy}
          onClick={() => void send({ type: 'workdayEnd' })}
        >
          <Square />
          {t('End day')}
        </Button>
      </div>
    </>,
  );
}

/** The work day in the menu bar: the time worked or the rest left, and the card on a click. */
export function WorkdayChip({ side }: { side: 'top' | 'bottom' }) {
  const { settings, day, rest, now, open } = useWorkday();
  if (!settings.enabled) return null;
  const due = dueRests(settings, day, now);
  const left = rest ? restRemaining(rest, now) : 0;
  const Icon = rest ? (rest.type === 'lunch' ? Utensils : Coffee) : Briefcase;
  const text = rest
    ? left > 0
      ? countdown(left)
      : '+' + countdown(restElapsed(rest, now) - rest.planned * 60000)
    : open
      ? clockText(workedMs(day!, now))
      : '';
  const label = rest
    ? t(rest.type === 'lunch' ? 'Lunch' : 'Break')
    : open
      ? t('Worked today')
      : t('Work day');
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="xs"
          variant="ghost"
          data-workday-chip={rest ? 'rest' : open ? 'open' : 'idle'}
          className={cn(
            'h-7 gap-1 px-1.5 text-[10px] tabular-nums',
            rest && left === 0 && 'text-amber-600 dark:text-amber-400',
            rest && left > 0 && 'text-sky-600 dark:text-sky-400',
            !rest && !open && 'text-muted-foreground',
          )}
          aria-label={text ? `${label}: ${text}` : label}
          title={text ? `${label}: ${text}` : label}
        >
          <span className="relative flex">
            <Icon className="size-3.5" />
            {due.length > 0 && (
              <span
                aria-hidden
                className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-primary"
              />
            )}
          </span>
          {text}
        </Button>
      </PopoverTrigger>
      <PopoverContent side={side} align="start" collisionPadding={8} className="w-72 p-3">
        <WorkdayCard />
      </PopoverContent>
    </Popover>
  );
}
