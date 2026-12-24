import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import {
  DAY_MARKS,
  OUTSIDE,
  overtimeBalanceMs,
  projectTotals,
  summarizeRange,
  type DayMark,
  type DaySummary,
  type WorkdayCommand,
} from '../../core/workday';
import { addDays, dayDate, dayKey, timeOn, weekStart } from '../../core/tasks';
import { t, errorText, readLanguage } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import {
  setWorkdaySettings,
  useClock,
  useWorkdaySettings,
  useWorkdayStore,
  workdayRequest,
} from '../../lib/use-workday';
import { ensureNotifications } from '../../lib/use-tasks';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { ConfirmDelete } from '../ConfirmDelete';
import { capital } from '../tasks/format';
import { COLOR_HEX } from '../../core/model';
import { hoursText, timeText } from './WorkdayControl';

const HOUR = 3600000;
const MARK_LABEL: Record<DayMark, string> = {
  vacation: 'Vacation',
  sick: 'Sick leave',
  holiday: 'Public holiday',
  off: 'Day off',
};
/** The panel's own colours, none near the accent that marks worked days. */
const MARK_COLOR: Record<DayMark, string> = {
  vacation: COLOR_HEX.blue,
  sick: COLOR_HEX.red,
  holiday: COLOR_HEX.purple,
  off: COLOR_HEX.grey,
};
const markTint = (mark: DayMark) => ({
  backgroundColor: `color-mix(in srgb, ${MARK_COLOR[mark]} 32%, var(--background))`,
});
/** A day this long fills the bar under its number. */
const FULL_DAY = 8 * HOUR;
const monthStart = (key: string) => key.slice(0, 8) + '01';
const shiftMonth = (key: string, amount: number) => {
  const d = dayDate(monthStart(key));
  d.setMonth(d.getMonth() + amount);
  return dayKey(d);
};
const monthEnd = (key: string) => addDays(shiftMonth(key, 1), -1);

/** Turns the feature on, asking for notifications in the same click so reminders can show. */
export async function enableWorkday(on: boolean) {
  if (on) await ensureNotifications();
  await setWorkdaySettings({ enabled: on });
}

function Totals({ days, title }: { days: DaySummary[]; title: string }) {
  const worked = days.reduce((sum, d) => sum + d.workedMs, 0);
  // What is still to take back, as in the balance above; the rest is named as taken.
  const overtime = days.reduce((sum, d) => sum + d.overtimeLeftMs, 0);
  const taken = days.reduce((sum, d) => sum + d.overtimeMs - d.overtimeLeftMs, 0);
  const count = days.filter((d) => d.workedMs > 0).length;
  const projects = projectTotals(days).filter((p) => p.ms >= 60000);
  return (
    <section aria-label={title} className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-medium text-muted-foreground">{title}</h3>
        <span className="truncate text-[11px] text-muted-foreground tabular-nums">
          {t('Days: {0}', [count])}
          {overtime >= 60000
            ? ` · ${t('+{0} overtime', [hoursText(overtime)])}`
            : taken >= 60000
              ? ` · ${t('{0} taken back', [hoursText(taken)])}`
              : ''}
        </span>
      </div>
      <strong className="block text-lg leading-none font-semibold tracking-tight tabular-nums">
        {hoursText(worked)}
      </strong>
      {projects.length > 0 && (
        <ul className="mt-2 overflow-hidden rounded-lg border" data-workday-projects>
          {projects.slice(0, 12).map((p) => (
            <li key={p.name} className="px-2.5 pt-1.5 pb-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate font-medium" title={p.name}>
                  {p.name === OUTSIDE ? t('Other work') : p.name}
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                  {hoursText(p.ms)}
                </span>
              </div>
              <div className="mt-1.5 h-0.5 rounded-full bg-muted" aria-hidden>
                <div
                  className="h-full rounded-full bg-primary/60"
                  style={{ width: `${Math.max(1, (p.ms / worked) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Work history: the month calendar, overtime to take back, a day's details and totals. */
export function WorkdayView() {
  const store = useWorkdayStore();
  const settings = useWorkdaySettings();
  const now = useClock(false);
  const today = dayKey(now);
  const [month, setMonth] = useState(() => monthStart(today));
  const [selected, setSelected] = useState(today);
  const [editing, setEditing] = useState(false);
  const [hours, setHours] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const send = (command: WorkdayCommand) => {
    setBusy(true);
    setError('');
    return workdayRequest(command)
      .catch((e) => setError(errorText(e instanceof Error ? e.message : String(e))))
      .finally(() => setBusy(false));
  };
  const first = weekStart(month);
  const cells = useMemo(() => {
    const last = addDays(weekStart(monthEnd(month)), 6);
    return summarizeRange(store, first, last, now);
  }, [store, month, first, now]);
  const monthDays = cells.filter((d) => d.day.slice(0, 7) === month.slice(0, 7));
  const week = useMemo(
    () => summarizeRange(store, weekStart(selected), addDays(weekStart(selected), 6), now),
    [store, selected, now],
  );
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const tabStop = monthDays.some((d) => d.day === selected) ? selected : monthDays[0]?.day;
  const balance = overtimeBalanceMs(store, now);
  const day =
    cells.find((d) => d.day === selected) ?? summarizeRange(store, selected, selected, now)[0]!;
  const language = readLanguage();
  const weekdays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        capital(
          new Intl.DateTimeFormat(language, { weekday: 'short' }).format(
            dayDate(addDays(first, i)),
          ),
        ),
      ),
    [language, first],
  );

  if (!settings.enabled)
    return (
      <div className="space-y-2 py-8 text-center">
        <p className="text-xs">{t('Work day is turned off.')}</p>
        <p className="mx-auto max-w-64 text-[11px] text-muted-foreground">
          {t(
            'Start and end your day by hand, take lunch and breaks with reminders, and see hours, overtime and time off in a calendar.',
          )}
        </p>
        <Button size="xs" className="h-7" onClick={() => void enableWorkday(true)}>
          {t('Turn on Work day')}
        </Button>
      </div>
    );

  const redeem = () => {
    const value = Number(hours.replace(',', '.'));
    if (!(value > 0)) return;
    void send({ type: 'workdayRedeem', ms: Math.round(value * HOUR) }).then(() => setHours(''));
  };
  return (
    <div className="space-y-3 text-xs" data-workday-view>
      {error && (
        <p role="alert" className="text-[11px] text-destructive-text">
          {error}
        </p>
      )}
      <section aria-label={t('Overtime')} className="space-y-1.5 rounded-lg border p-2">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-[11px] font-medium text-muted-foreground">
            {t('Overtime to take back')}
          </h3>
          <strong
            data-workday-balance
            className={cn(
              'text-sm font-semibold tabular-nums',
              balance > 0 && 'text-amber-600 dark:text-amber-400',
            )}
          >
            {hoursText(balance)}
          </strong>
        </div>
        {balance > 0 && (
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              redeem();
            }}
          >
            <Input
              inputMode="decimal"
              aria-label={t('Hours to take back')}
              placeholder={t('Hours, e.g. 4')}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="min-w-0 flex-1"
            />
            <Button
              size="xs"
              className="h-7"
              type="submit"
              disabled={busy || !(Number(hours.replace(',', '.')) > 0)}
            >
              {t('Take back')}
            </Button>
            <Button
              size="xs"
              className="h-7"
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void send({ type: 'workdayRedeem', ms: balance })}
            >
              {t('All')}
            </Button>
          </form>
        )}
        {balance > 0 && (
          <p className="text-[11px] leading-snug text-muted-foreground">
            {t(
              'Hours come off the oldest days first; a day stops glowing once all of it is taken.',
            )}
          </p>
        )}
      </section>

      <section aria-label={t('Work calendar')} className="space-y-1">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t('Previous month')}
            onClick={() => setMonth(shiftMonth(month, -1))}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t('Next month')}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRight />
          </Button>
          {/* After both arrows, so neither moves with the length of the month's name. */}
          <strong aria-live="polite" className="ml-1 min-w-0 flex-1 truncate font-medium">
            {capital(
              new Intl.DateTimeFormat(language, { month: 'long', year: 'numeric' }).format(
                dayDate(month),
              ),
            )}
          </strong>
          {(month !== monthStart(today) || selected !== today) && (
            <Button
              variant="ghost"
              size="xs"
              className="-mr-2 font-normal text-muted-foreground hover:text-foreground"
              onClick={() => {
                setMonth(monthStart(today));
                setSelected(today);
                setEditing(false);
                // The button goes away with its job, so the focus lands on the day.
                requestAnimationFrame(() =>
                  document.querySelector<HTMLElement>(`[data-day="${today}"]`)?.focus(),
                );
              }}
            >
              {t('Today')}
            </Button>
          )}
        </div>
        <div
          className="grid grid-cols-7 gap-0.5 text-center"
          role="grid"
          aria-label={t('Work calendar')}
          onKeyDown={(e) => {
            const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
            if (!step) return;
            e.preventDefault();
            const days = [
              ...e.currentTarget.querySelectorAll<HTMLElement>('[data-day]:not(:disabled)'),
            ];
            days[days.indexOf(document.activeElement as HTMLElement) + step]?.focus();
          }}
        >
          {weekdays.map((name, i) => (
            <span key={i} aria-hidden className="pb-0.5 text-[11px] text-muted-foreground">
              {name}
            </span>
          ))}
          {weeks.map((row) => (
            <div key={row[0]!.day} role="row" className="contents">
              {row.map((d) => {
                const inMonth = d.day.slice(0, 7) === month.slice(0, 7);
                const title = [
                  new Intl.DateTimeFormat(language, {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  }).format(dayDate(d.day)),
                  d.mark && t(MARK_LABEL[d.mark]),
                  d.workedMs > 0 && t('{0} worked', [hoursText(d.workedMs)]),
                  d.overtimeLeftMs > 0 && t('+{0} overtime', [hoursText(d.overtimeLeftMs)]),
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <button
                    key={d.day}
                    type="button"
                    role="gridcell"
                    data-day={d.day}
                    data-overtime={d.overtimeLeftMs > 0 || undefined}
                    data-mark={d.mark}
                    tabIndex={d.day === tabStop ? 0 : -1}
                    aria-selected={d.day === selected}
                    aria-current={d.day === today ? 'date' : undefined}
                    aria-label={title}
                    style={inMonth && d.mark ? markTint(d.mark) : undefined}
                    title={title}
                    className={cn(
                      'relative flex h-7 items-center justify-center rounded-md text-[11px] tabular-nums transition-colors hover:ring-1 hover:ring-border focus-visible:outline-offset-1',
                      inMonth
                        ? cn('font-medium', !d.mark && d.workedMs > 0 && 'bg-primary/12')
                        : 'text-muted-foreground',
                      // Overtime not taken back yet glows until it is.
                      d.overtimeLeftMs > 0 &&
                        'shadow-[0_0_0_1.5px_var(--color-amber-400),0_0_8px_var(--color-amber-400)]',
                      d.day === today && 'font-semibold underline underline-offset-2',
                      d.day === selected &&
                        'ring-2 ring-primary ring-inset hover:ring-2 hover:ring-primary',
                    )}
                    onClick={() => {
                      setSelected(d.day);
                      setEditing(false);
                    }}
                  >
                    {Number(d.day.slice(8))}
                    {inMonth && d.workedMs > 0 && (
                      <span aria-hidden className="absolute inset-x-2 bottom-[3px] h-0.5">
                        <span
                          className="block h-full rounded-full bg-primary/80"
                          style={{ width: `${Math.min(1, d.workedMs / FULL_DAY) * 100}%` }}
                        />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      <DayDetails
        key={selected}
        day={day}
        today={today}
        busy={busy}
        editing={editing}
        setEditing={setEditing}
        send={send}
        lunchMinutes={settings.lunch.minutes}
        startTime={settings.startTime}
        endTime={settings.endTime}
      />

      <Totals
        days={week}
        title={
          weekStart(selected) === weekStart(today)
            ? t('This week')
            : new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' }).formatRange(
                dayDate(weekStart(selected)),
                dayDate(addDays(weekStart(selected), 6)),
              )
        }
      />
      <Totals
        days={monthDays}
        title={capital(new Intl.DateTimeFormat(language, { month: 'long' }).format(dayDate(month)))}
      />
    </div>
  );
}

function DayDetails({
  day,
  today,
  busy,
  editing,
  setEditing,
  send,
  lunchMinutes,
  startTime,
  endTime,
}: {
  day: DaySummary;
  today: string;
  busy: boolean;
  editing: boolean;
  setEditing: (on: boolean) => void;
  send: (command: WorkdayCommand) => Promise<unknown>;
  lunchMinutes: number;
  startTime: string;
  endTime: string;
}) {
  const [from, setFrom] = useState(day.start ? timeText(day.start) : startTime);
  const [to, setTo] = useState(day.end ? timeText(day.end) : endTime);
  const [lunch, setLunch] = useState(
    String(day.start ? Math.round(day.lunchMs / 60000) : lunchMinutes),
  );
  const [deleting, setDeleting] = useState(false);
  const language = readLanguage();
  const past = day.day <= today;
  const redeemed = day.overtimeMs >= 60000 && day.overtimeLeftMs === 0 && !day.open;
  return (
    <section
      aria-label={t('Day details')}
      className="space-y-1.5 rounded-lg border p-2"
      data-workday-day={day.day}
    >
      <div className="flex items-center gap-1">
        <strong className="min-w-0 flex-1 truncate font-medium">
          {capital(
            new Intl.DateTimeFormat(language, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            }).format(dayDate(day.day)),
          )}
        </strong>
        {past && !day.open && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t('Edit the day')}
            title={t('Edit the day')}
            aria-pressed={editing}
            onClick={() => setEditing(!editing)}
          >
            <Pencil />
          </Button>
        )}
        {day.start !== undefined && !day.open && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t('Delete the day')}
            title={t('Delete the day')}
            disabled={busy}
            onClick={() => setDeleting(true)}
          >
            <Trash2 />
          </Button>
        )}
      </div>
      {deleting && (
        <ConfirmDelete
          title={t('Delete the recorded work of this day?')}
          action={t('Delete the day')}
          busy={busy}
          onCancel={() => setDeleting(false)}
          onConfirm={() =>
            void send({ type: 'workdayDeleteDay', day: day.day }).then(() => setDeleting(false))
          }
        />
      )}
      {day.start !== undefined ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 tabular-nums">
          <dt className="text-muted-foreground">{t('Hours')}</dt>
          <dd>
            {timeText(day.start)}–{day.end ? timeText(day.end) : t('now')}
          </dd>
          <dt className="text-muted-foreground">{t('Worked')}</dt>
          <dd>{hoursText(day.workedMs)}</dd>
          <dt className="text-muted-foreground">{t('Lunch and breaks')}</dt>
          <dd>
            {hoursText(day.lunchMs)} · {hoursText(day.breakMs)}
          </dd>
          {day.overtimeMs >= 60000 && (
            <>
              <dt className="text-muted-foreground">{t('Overtime')}</dt>
              <dd className="flex flex-wrap items-center gap-x-2">
                <span
                  className={cn(day.overtimeLeftMs > 0 && 'text-amber-600 dark:text-amber-400')}
                >
                  +{hoursText(day.overtimeMs)}
                  {day.overtimeLeftMs > 0 && day.overtimeLeftMs < day.overtimeMs - 60000
                    ? ` (${t('{0} left', [hoursText(day.overtimeLeftMs)])})`
                    : ''}
                </span>
                {!day.open && (
                  <label className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <input
                      type="checkbox"
                      className="select-check size-4"
                      checked={redeemed}
                      disabled={busy}
                      onChange={(e) =>
                        void send({
                          type: 'workdayRedeemDay',
                          day: day.day,
                          redeemed: e.target.checked,
                        })
                      }
                    />
                    {t('Taken back')}
                  </label>
                )}
              </dd>
            </>
          )}
        </dl>
      ) : (
        // A day still to come has no work to miss; it only takes a day type.
        !editing &&
        past && <p className="text-[11px] text-muted-foreground">{t('No work recorded.')}</p>
      )}
      {editing && (
        <form
          className="flex flex-wrap items-end gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            void send({
              type: 'workdaySetDay',
              day: day.day,
              start: timeOn(day.day, from),
              end: timeOn(day.day, to),
              lunch: Math.max(0, Math.round(Number(lunch) || 0)),
            }).then(() => setEditing(false));
          }}
        >
          <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
            {t('Start')}
            <Input
              type="time"
              required
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="time-field w-14 px-1.5 text-center"
              onClick={(e) => e.currentTarget.showPicker?.()}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
            {t('End')}
            <Input
              type="time"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="time-field w-14 px-1.5 text-center"
              onClick={(e) => e.currentTarget.showPicker?.()}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
            {t('Lunch, min')}
            <Input
              inputMode="numeric"
              value={lunch}
              onChange={(e) => setLunch(e.target.value)}
              className="w-14 px-1.5"
            />
          </label>
          <Button size="xs" className="h-7" type="submit" disabled={busy}>
            {t('Save')}
          </Button>
        </form>
      )}
      <h4 className="pt-1 text-[11px] text-muted-foreground">{t('Day type')}</h4>
      <div className="flex flex-wrap gap-1" role="group" aria-label={t('Day type')}>
        {DAY_MARKS.map((mark) => (
          <Button
            key={mark}
            size="xs"
            variant="ghost"
            aria-pressed={day.mark === mark}
            style={
              day.mark === mark ? { ...markTint(mark), borderColor: MARK_COLOR[mark] } : undefined
            }
            disabled={busy}
            className="h-6 gap-1.5 border border-border px-1.5 text-[11px] font-normal"
            onClick={() =>
              void send({
                type: 'workdayMark',
                day: day.day,
                mark: day.mark === mark ? null : mark,
              })
            }
          >
            <span
              aria-hidden
              className="size-1.5 rounded-full"
              style={{ backgroundColor: MARK_COLOR[mark] }}
            />
            {t(MARK_LABEL[mark])}
          </Button>
        ))}
      </div>
    </section>
  );
}
