import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import {
  habitGoal,
  habitWeeks,
  SKIPPED,
  type HabitCell,
  type HabitStats,
  type Task,
} from '../../core/tasks';
import { fullDate, monthLabel, taskColor, weekdayLabels } from './format';

/** The smallest square a compact card shrinks to before it drops older weeks. */
const MIN = 9;
/** The smallest square of a range; squares grow from here to use the width of the card. */
const cellSize = (range: number) => (range <= 30 ? 18 : range <= 60 ? 14 : range <= 90 ? 12 : 11);
const GAP = 2;
/** The largest square: beyond it a short range would grow taller than it is useful. */
const MAX = 20;
/** Room around the squares, so today's ring and a hovered square are not cut off. */
const PAD = 4;
/** Width kept for the numbers shown beside a grid too short to fill the card. */
const SIDE = 96;

/** Weekly and monthly runs say their unit, so "1" is not read as one day. */
export function inUnit(value: number, unit: 'day' | 'week' | 'month') {
  return unit === 'week' ? t('{0} wk', [value]) : unit === 'month' ? t('{0} mo', [value]) : value;
}

function cellStyle(
  cell: HabitCell,
  color: string,
  faint: boolean,
  tint = false,
): React.CSSProperties {
  // On a tinted card the empty squares take the habit's hue instead of plain grey.
  const empty = tint
    ? `color-mix(in oklab, ${color} 16%, transparent)`
    : 'color-mix(in oklab, var(--foreground) 6%, transparent)';
  switch (cell.state) {
    case 'done':
      return { backgroundColor: color };
    case 'partial':
      return {
        backgroundColor: `color-mix(in oklab, ${color} ${cell.level * 22 + 12}%, var(--muted))`,
      };
    case 'extra':
      // Done on a day the schedule leaves out: the habit's colour, crossed by the rest-day hatch.
      return {
        backgroundColor: color,
        backgroundImage:
          'repeating-linear-gradient(135deg, color-mix(in oklab, var(--card) 45%, transparent) 0 1.5px, transparent 1.5px 4px)',
      };
    case 'rest':
      // Not a day of the schedule: hatched, so the days it asks for stand out as solid squares.
      return {
        backgroundColor: tint ? `color-mix(in oklab, ${color} 7%, transparent)` : 'transparent',
        backgroundImage: `repeating-linear-gradient(135deg, color-mix(in oklab, ${tint ? color : 'var(--foreground)'} ${tint ? 46 : 24}%, transparent) 0 1.5px, transparent 1.5px 4px)`,
      };
    case 'skipped':
      // Skipped on purpose: a dash across the square.
      return {
        backgroundColor: 'var(--muted)',
        backgroundImage: `linear-gradient(transparent 40%, color-mix(in oklab, ${color} 75%, transparent) 40% 60%, transparent 60%)`,
        backgroundSize: '70% 100%',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      };
    case 'missed':
      return {
        backgroundColor: tint
          ? `color-mix(in oklab, var(--foreground) 20%, color-mix(in oklab, ${color} 10%, transparent))`
          : 'color-mix(in oklab, var(--foreground) 16%, transparent)',
      };
    case 'future':
      return { visibility: 'hidden' };
    case 'due':
      // Expected and still open: an outline in the habit's colour.
      return { boxShadow: `inset 0 0 0 1.5px color-mix(in oklab, ${color} 70%, transparent)` };
    case 'covered':
      return { backgroundColor: `color-mix(in oklab, ${color} 22%, var(--muted))` };
    case 'before':
      return faint ? { backgroundColor: empty } : {};
    default:
      return { backgroundColor: empty };
  }
}
/**
 * Today (or the picked day) gets a bright ring set off by a gap in the card's colour. It is
 * added to the square's own shadow, so an expected day's outline does not wipe it out.
 */
function withMark(style: React.CSSProperties, marked: boolean): React.CSSProperties {
  if (!marked) return style;
  const ring = '0 0 0 1.5px var(--card), 0 0 0 3px var(--foreground)';
  return { ...style, boxShadow: style.boxShadow ? `${style.boxShadow}, ${ring}` : ring };
}

function cellTitle(task: Task, cell: HabitCell) {
  const goal = habitGoal(task);
  const state =
    cell.state === 'skipped'
      ? t('Skipped')
      : cell.state === 'done'
        ? goal > 1
          ? `${cell.value}/${goal}`
          : t('Done')
        : cell.state === 'extra'
          ? t('Done on a day off the schedule')
          : cell.state === 'rest'
            ? t('Not a day of the schedule')
            : cell.state === 'partial'
              ? `${cell.value}/${goal}`
              : cell.state === 'missed'
                ? t('Missed')
                : cell.state === 'due'
                  ? t('Expected')
                  : cell.state === 'covered'
                    ? task.monthly
                      ? t('This month is already done')
                      : t('This week is already done')
                    : t('Not marked');
  return `${fullDate(cell.day)} · ${state}`;
}

/**
 * The habit's days as squares: one column per week, Monday at the top, months labelled above.
 * A range wider than the panel scrolls sideways and opens at today.
 */
export function HabitGrid({
  task,
  range,
  today,
  stats,
  onLog,
  dayLabels = true,
  monthLabels = true,
  beforeStart = true,
  sideStats = true,
  tint = false,
  fit = false,
  marked,
  onSide,
}: {
  task: Task;
  range: number;
  today: string;
  stats: HabitStats;
  dayLabels?: boolean;
  monthLabels?: boolean;
  /** Days before the habit began drawn as faint squares. */
  beforeStart?: boolean;
  sideStats?: boolean;
  /** Empty squares and the numbers beside them in the habit's colour. */
  tint?: boolean;
  /** A compact card: the latest weeks that fit, without scrolling or numbers beside them. */
  fit?: boolean;
  /** The day the tick button marks, outlined instead of today when another day is picked. */
  marked?: string;
  /** Told whether the numbers beside the grid are shown, so the card does not repeat them. */
  onSide?: (shown: boolean) => void;
  /** Sets the amount for a day; 0 clears it, SKIPPED marks a skip. */
  onLog: (day: string, value: number) => void;
}) {
  const all = useMemo(() => habitWeeks(task, range, today), [task, range, today]);
  const scroller = useRef<HTMLDivElement>(null);
  // The width left for the squares, so they can grow into it.
  const area = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // A compact card keeps only the weeks that fit at the smallest square.
  const room = Math.max(1, Math.floor((width - PAD * 2 + GAP) / (MIN + GAP)));
  const weeks = fit && width ? all.slice(-room) : all;
  const base = fit ? MIN : cellSize(range);
  const fill = (space: number) => Math.floor((space - PAD * 2 + GAP) / weeks.length) - GAP;
  // Squares grow until the weeks fill the card. When even the largest squares leave room,
  // the habit's numbers take it instead of a blank strip.
  const side = sideStats && !fit && width > 0 && fill(width) > MAX;
  const size = !width
    ? base
    : side
      ? Math.max(base, Math.min(MAX, fill(width - SIDE - 8)))
      : Math.max(base, Math.min(fit ? MAX : Infinity, fill(width)));
  useEffect(() => onSide?.(side), [side, onSide]);
  const outlined = marked ?? today;
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [range, task.id, size, weeks.length]);
  const color = taskColor(task.color) ?? 'var(--primary)';
  const goal = habitGoal(task);
  const labels = weekdayLabels(range <= 60 ? 'short' : 'narrow');
  // A month is named above the week that holds its first day; the opening month above the
  // first week, unless the next month starts right after and the two names would collide.
  const starts = weeks.map((week) => week.find((cell) => cell.day.endsWith('-01'))?.day);
  const months = starts.map(
    (day, i) => day ?? (i === 0 && !starts[1] && !starts[2] ? weeks[0]![0]!.day : undefined),
  );
  const next = (cell: HabitCell) => {
    if (cell.state === 'skipped') return 0;
    if (goal === 1) return cell.value >= 1 ? 0 : 1;
    return cell.value >= goal ? 0 : cell.value + 1;
  };
  const step = size + GAP;
  // Monday is the first row.
  const todayRow = (new Date(`${today}T00:00:00`).getDay() + 6) % 7;
  return (
    <div className="flex gap-1.5">
      {dayLabels && (
        <div
          aria-hidden="true"
          className={cn(
            'grid shrink-0 content-start text-[10px] leading-none text-muted-foreground',
            monthLabels && 'pt-4',
          )}
          style={{ gridTemplateRows: `repeat(7, ${size}px)`, rowGap: GAP }}
        >
          {labels.map((label, i) => (
            <span
              key={i}
              className={cn('flex items-center', i === todayRow && 'font-semibold text-foreground')}
            >
              {/* Every other day is named; today's row is named too once the rows are tall enough. */}
              {i % 2 === 0 || (i === todayRow && size >= 14) ? label : ''}
            </span>
          ))}
        </div>
      )}
      <div ref={area} className={cn('flex min-w-0 flex-1 gap-2', fit && 'justify-center')}>
        <div
          ref={scroller}
          className={cn('habit-scroll min-w-0', fit ? 'overflow-hidden' : 'overflow-x-auto')}
          style={{ padding: `0 ${PAD}px ${PAD}px` }}
          role="group"
          aria-label={t('Days of {0}', [task.title])}
        >
          {monthLabels && (
            <div
              className="relative h-4 overflow-hidden"
              style={{ width: weeks.length * step - GAP }}
            >
              {months.map(
                (day, i) =>
                  day && (
                    <span
                      key={day}
                      className="absolute top-0 text-[10px] leading-4 whitespace-nowrap text-muted-foreground"
                      style={{ left: i * step }}
                    >
                      {monthLabel(day)}
                    </span>
                  ),
              )}
            </div>
          )}
          <div className="flex" style={{ gap: GAP, width: weeks.length * step - GAP }}>
            {weeks.map((week) => (
              <div key={week[0]!.day} className="flex flex-col" style={{ gap: GAP }}>
                {week.map((cell) =>
                  cell.state === 'future' ? (
                    <span key={cell.day} style={{ width: size, height: size }} />
                  ) : cell.day > today ? (
                    // A day ahead cannot be marked yet; it only shows what is expected.
                    <span
                      key={cell.day}
                      data-day-ahead={cell.day}
                      data-state={cell.state}
                      title={cellTitle(task, cell)}
                      className="shrink-0 rounded-[3px]"
                      style={{
                        width: size,
                        height: size,
                        ...cellStyle(cell, color, beforeStart, tint),
                      }}
                    />
                  ) : (
                    <button
                      key={cell.day}
                      type="button"
                      data-day={cell.day}
                      data-state={cell.state}
                      // One tab stop for the whole grid; a year of buttons would trap the Tab key.
                      tabIndex={cell.day === outlined ? 0 : -1}
                      title={cellTitle(task, cell)}
                      aria-label={cellTitle(task, cell)}
                      className="shrink-0 rounded-[3px] transition-transform outline-none hover:scale-125 focus-visible:ring-2 focus-visible:ring-foreground"
                      style={withMark(
                        { width: size, height: size, ...cellStyle(cell, color, beforeStart, tint) },
                        cell.day === outlined,
                      )}
                      onClick={() => onLog(cell.day, next(cell))}
                      onContextMenu={(event) => {
                        event.preventDefault();
                        onLog(cell.day, cell.state === 'skipped' ? 0 : SKIPPED);
                      }}
                      onKeyDown={(event) => {
                        const move =
                          event.key === 'ArrowLeft'
                            ? -7
                            : event.key === 'ArrowRight'
                              ? 7
                              : event.key === 'ArrowUp'
                                ? -1
                                : event.key === 'ArrowDown'
                                  ? 1
                                  : 0;
                        if (event.key === 's' || event.key === 'S')
                          onLog(cell.day, cell.state === 'skipped' ? 0 : SKIPPED);
                        if (!move) return;
                        event.preventDefault();
                        const all = [
                          ...event.currentTarget
                            .closest('[role=group]')!
                            .querySelectorAll<HTMLElement>('button[data-day]'),
                        ];
                        all[all.indexOf(event.currentTarget) + move]?.focus();
                      }}
                    />
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
        {side && (
          <dl
            data-habit-side
            className={cn('grid min-w-24 flex-1 auto-rows-fr gap-1', monthLabels && 'pt-4')}
            style={{ paddingBottom: PAD }}
          >
            {(
              [
                [
                  t('Streak'),
                  inUnit(stats.streak, stats.streakUnit),
                  stats.streakUnit === 'week'
                    ? t('Weeks in a row')
                    : stats.streakUnit === 'month'
                      ? t('Months in a row')
                      : t('Days in a row'),
                ],
                [t('Best'), inUnit(stats.best, stats.streakUnit), t('The longest run so far')],
                [t('Done'), `${stats.done}/${stats.expected}`, t('Done in this period')],
              ] as const
            ).map(([name, value, title]) => (
              <div
                key={name}
                className={cn(
                  'flex min-w-0 flex-col-reverse items-center justify-center rounded-md px-2 py-1 text-center',
                  !tint && 'bg-muted/60',
                )}
                style={
                  tint
                    ? { backgroundColor: `color-mix(in oklab, ${color} 18%, transparent)` }
                    : undefined
                }
                title={title}
              >
                <dt className="truncate text-[10px] leading-tight text-muted-foreground">{name}</dt>
                <dd className="truncate text-sm leading-tight font-semibold tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
