import { useState, type CSSProperties, type ReactNode } from 'react';
import {
  Bell,
  CalendarDays,
  Check,
  CheckCheck,
  Flame,
  History,
  LayoutGrid,
  LayoutList,
  Minus,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  Rows3,
  Sigma,
  SkipForward,
  Sun,
  Sunrise,
  Trophy,
  X,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import {
  addDays,
  dayKey,
  DEFAULT_BAR,
  HABIT_RANGES,
  habitGoal,
  habitNext,
  habitStats,
  scheduledOn,
  SKIPPED,
  type HabitRange,
  type HabitStats,
  type Task,
  type TaskCommand,
} from '../../core/tasks';
import {
  CATEGORY_LIMIT,
  DAY_PARTS,
  HABIT_FILTERS,
  HABIT_GROUPS,
  HABIT_SORTS,
  type DayPart,
  type HabitLayout,
  type HabitView,
} from '../../core/habit-view';
import { setHabitView } from '../../lib/use-tasks';
import { CompactSelect, IconButton } from '../CompactControls';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';
import { HabitGrid, inUnit } from './HabitGrid';
import { TaskIcon } from './TaskIcon';
import { HabitPixelImport } from './HabitPixelImport';
import {
  categoryLabel,
  dateLabel,
  dayName,
  scheduleLabel,
  taskColor,
  weekdayLabels,
} from './format';

export const PART_ICON: Record<DayPart, typeof Sun> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: Moon,
};
export const partName = (part: DayPart) =>
  part === 'morning' ? t('Morning') : part === 'afternoon' ? t('Afternoon') : t('Evening');
export const LAYOUT_ICON: Record<HabitLayout, typeof Rows3> = {
  tile: Rows3,
  grid: LayoutGrid,
  list: LayoutList,
};
export const layoutName = (layout: HabitLayout) =>
  layout === 'tile' ? t('Tiles') : layout === 'grid' ? t('Grid') : t('List');
export const sortName = (sort: HabitView['sort']) =>
  sort === 'name'
    ? t('By name')
    : sort === 'streak'
      ? t('By streak')
      : sort === 'pending'
        ? t('Waiting first')
        : t('Oldest first');
export const filterName = (filter: HabitView['filter']) =>
  filter === 'today'
    ? t('Due today')
    : filter === 'pending'
      ? t('Not done yet')
      : filter === 'now'
        ? t('This part of the day')
        : t('All habits');
const groupName = (group: HabitView['group']) =>
  group === 'timeOfDay'
    ? t('By part of the day')
    : group === 'category'
      ? t('By category')
      : t('No groups');

/** Black or white, whichever reads better on a fill of this colour. */
export function readableOn(color: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return 'var(--primary-foreground)';
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! > 0.18 ? '#000' : '#fff';
}

/** What a tick shows: done, the amount so far, what is left, or the next named step. */
function checkText(task: Task, value: number) {
  const goal = habitGoal(task);
  const amount = Math.max(0, value);
  if (task.countdown) return String(Math.max(0, goal - amount));
  return `${amount}/${goal}`;
}

/**
 * The button that ticks a habit for a day, in the chosen look. A counted habit adds its step and
 * shows its amount; a habit made of steps names the next one in its tooltip.
 */
export function HabitCheck({
  task,
  day,
  view,
  log,
  size = 'md',
}: {
  task: Task;
  day: string;
  view: Pick<HabitView, 'check'>;
  log: (day: string, value: number) => void;
  size?: 'sm' | 'md';
}) {
  const goal = habitGoal(task);
  const raw = task.log?.[day] ?? 0;
  const amount = Math.max(0, raw);
  const done = amount >= goal;
  const color = taskColor(task.color) ?? 'var(--primary)';
  const offDay = !scheduledOn(task, day) && !task.weekly && !task.monthly;
  const nextStep = task.steps && !done ? task.steps[amount] : undefined;
  const amountText =
    goal > 1 && !task.steps ? `${checkText(task, amount)}${task.unit ? ' ' + task.unit : ''}` : '';
  const action = done
    ? t('Mark {0} not done', [task.title])
    : nextStep
      ? t('Done: {0}', [nextStep])
      : goal > 1
        ? t('Add one to {0}', [task.title])
        : t('Complete {0}', [task.title]);
  const label = amountText ? `${action} (${amountText})` : action;
  const box = size === 'sm' ? 'h-7 min-w-7 text-[10px]' : 'h-7 min-w-7 text-[11px]';
  const shape =
    view.check === 'square'
      ? 'rounded-md border-[1.5px]'
      : view.check === 'classic'
        ? 'rounded-md border-transparent'
        : 'rounded-full border-[1.5px]';
  return (
    <button
      type="button"
      data-habit-check
      data-check-style={view.check}
      aria-pressed={done}
      aria-label={label}
      title={nextStep ? t('Next: {0}', [nextStep]) : label}
      className={cn(
        'flex shrink-0 items-center justify-center gap-1 px-1.5 font-medium tabular-nums transition-colors',
        box,
        shape,
        offDay && !done && 'opacity-60',
      )}
      style={{
        borderColor: view.check === 'classic' ? 'transparent' : color,
        ...(done
          ? { backgroundColor: color, color: readableOn(color) }
          : view.check === 'classic'
            ? { color, backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)` }
            : { color }),
      }}
      onClick={(event) => {
        event.stopPropagation();
        log(day, raw === SKIPPED ? habitNext(task, 0) : habitNext(task, raw));
      }}
    >
      {goal > 1 && !done ? (
        checkText(task, amount)
      ) : done ? (
        view.check === 'classic' ? (
          <CheckCheck className="size-3.5" strokeWidth={2.5} />
        ) : (
          <Check className="size-3.5" strokeWidth={3} />
        )
      ) : view.check === 'classic' ? (
        <Check className="size-3.5 opacity-70" />
      ) : null}
    </button>
  );
}

/**
 * A habit's numbers and markers on one line: the numbers it chose (streak, rate, total, best,
 * last done), then what the view shows for every habit (schedule, reminder, part of the day,
 * category). Items never shrink; whatever does not fit wraps out of sight as a whole.
 */
export function HabitInfo({
  task,
  stats,
  view,
  now,
  plain,
  compact,
  without,
  className,
}: {
  task: Task;
  stats: HabitStats;
  /** Numbers shown elsewhere on the card, such as beside the grid. */
  without?: readonly string[];
  view: HabitView;
  now: number;
  /** A plain line under the name even when the view uses tinted bars. */
  plain?: boolean;
  /** Only the numbers, for the small cards of the grid layout. */
  compact?: boolean;
  className?: string;
}) {
  const color = taskColor(task.color) ?? 'var(--primary)';
  const bar = task.bar ?? DEFAULT_BAR;
  const icon = 'size-2.5 shrink-0';
  const items: { key: string; title: string; node: ReactNode; className?: string }[] = [];
  const unitName =
    stats.streakUnit === 'week'
      ? t('Weeks in a row')
      : stats.streakUnit === 'month'
        ? t('Months in a row')
        : t('Days in a row');
  for (const item of bar) {
    if (without?.includes(item)) continue;
    if (item === 'streak')
      items.push({
        key: item,
        title: unitName,
        node: (
          <>
            <Flame className={cn(icon, stats.streak > 0 && 'text-warning')} aria-hidden="true" />
            {inUnit(stats.streak, stats.streakUnit)}
          </>
        ),
      });
    if (item === 'rate')
      items.push({
        key: item,
        title: t('Done in this period'),
        node: t('{0}% done', [stats.rate]),
      });
    if (item === 'total')
      items.push({
        key: item,
        title: t('Times done'),
        node: (
          <>
            <Sigma className={icon} aria-hidden="true" />
            {stats.total}
          </>
        ),
      });
    if (item === 'best')
      items.push({
        key: item,
        title: t('The longest run so far'),
        node: (
          <>
            <Trophy className={icon} aria-hidden="true" />
            {inUnit(stats.best, stats.streakUnit)}
          </>
        ),
      });
    if (item === 'last')
      items.push({
        key: item,
        title: t('Last done'),
        node: (
          <>
            <History className={icon} aria-hidden="true" />
            {stats.last ? dateLabel(stats.last, now) : '—'}
          </>
        ),
      });
  }
  const everyDay =
    !task.weekly &&
    !task.monthly &&
    !task.interval &&
    (!task.days?.length || task.days.length === 7);
  // Small cards keep the schedule too: it is what tells when the habit is expected.
  if (view.showSchedule && !everyDay) {
    const target = task.weekly ?? task.monthly ?? 0;
    const met = target > 0 && stats.weekDone >= target;
    const when = (day: string) => dayName(day, now);
    const node = task.weekly
      ? met
        ? stats.next
          ? t('{0} of {1} · again from {2}', [stats.weekDone, target, when(stats.next)])
          : t('{0} of {1} this week', [stats.weekDone, target])
        : stats.periodEnd
          ? t('{0} of {1} · by {2}', [stats.weekDone, target, when(stats.periodEnd)])
          : t('{0} of {1} this week', [stats.weekDone, target])
      : task.monthly
        ? t('{0} of {1} this month', [stats.weekDone, target])
        : stats.next && !stats.doneToday && stats.next === dayKey(now)
          ? `${scheduleLabel(task)} · ${t('Today')}`
          : stats.next
            ? `${scheduleLabel(task)} · ${t('Next: {0}', [when(stats.next)])}`
            : scheduleLabel(task);
    items.push({
      key: 'schedule',
      title: task.weekly
        ? t('{0}× a week, weeks start on {1}', [
            task.weekly,
            weekdayLabels('long')[task.weekFrom ?? 0]!,
          ])
        : t('Schedule'),
      node: (
        <>
          <CalendarDays className={icon} aria-hidden="true" />
          {node}
        </>
      ),
    });
  }
  if (!compact) {
    if (view.showReminder && task.remindAt)
      items.push({
        key: 'remind',
        title: t('Reminder set'),
        node: (
          <>
            <Bell className={icon} aria-hidden="true" />
            {task.remindAt}
          </>
        ),
      });
    // Sections already name the part of the day or the category they hold.
    if (view.showTimeOfDay && task.timeOfDay?.length && view.group !== 'timeOfDay')
      items.push({
        key: 'parts',
        title: t('Part of the day'),
        node: task.timeOfDay.map(partName).join(', '),
      });
    if (view.showCategory && task.category && view.group !== 'category') {
      const emoji = view.categories.find((c) => c.name === task.category)?.icon;
      items.push({
        key: 'category',
        title: t('Category'),
        node: (
          <>
            {emoji && <span aria-hidden="true">{emoji}</span>}
            {categoryLabel(task.category)}
          </>
        ),
      });
    }
  }
  if (!items.length) return null;
  const tinted = view.infoBar && !plain;
  return (
    <div
      data-habit-info={tinted ? 'bar' : 'line'}
      className={cn(
        'flex min-w-0 flex-wrap items-center gap-x-1.5 overflow-hidden text-[10px] leading-4 whitespace-nowrap',
        tinted ? 'h-5 rounded-md px-1.5 py-0.5 text-foreground/85' : 'h-4 text-muted-foreground',
        className,
      )}
      style={
        tinted ? { backgroundColor: `color-mix(in oklab, ${color} 20%, transparent)` } : undefined
      }
    >
      {items.map((item, i) => (
        <span
          key={item.key}
          title={item.title}
          className={cn(
            'inline-flex h-4 shrink-0 items-center gap-0.5 tabular-nums',
            i > 0 && "before:pr-1 before:text-muted-foreground before:content-['·']",
            item.className,
          )}
        >
          <span className="sr-only">{item.title}: </span>
          {item.node}
        </span>
      ))}
    </div>
  );
}

/** Skip, one less and edit, behind one button so every layout has the same two controls. */
function HabitMenu({
  task,
  day,
  log,
  onEdit,
}: {
  task: Task;
  day: string;
  log: (d: string, v: number) => void;
  onEdit: () => void;
}) {
  const [open, setOpen] = useState(false);
  const goal = habitGoal(task);
  const value = task.log?.[day] ?? 0;
  const skipped = value === SKIPPED;
  const item =
    'flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-xs hover:bg-accent focus-visible:bg-primary/15 [&_svg]:size-3.5 [&_svg]:text-muted-foreground';
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          data-habit-menu
          aria-label={t('More for {0}', [task.title])}
          title={t('More')}
          className="shrink-0 text-muted-foreground"
          onClick={(event) => event.stopPropagation()}
        >
          <MoreHorizontal className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={8} className="w-44 p-1">
        {value < goal && (
          <button
            type="button"
            className={item}
            onClick={run(() => log(day, skipped ? 0 : SKIPPED))}
          >
            <SkipForward aria-hidden="true" />
            {skipped ? t('Undo skip') : t('Skip this day')}
          </button>
        )}
        {goal > 1 && value > 0 && (
          <button type="button" className={item} onClick={run(() => log(day, value - 1))}>
            <Minus aria-hidden="true" />
            {t('One less')}
          </button>
        )}
        <button type="button" className={item} onClick={run(onEdit)}>
          <Pencil aria-hidden="true" />
          {t('Edit')}
        </button>
      </PopoverContent>
    </Popover>
  );
}

/** What the tiles beside a short grid show: streak, best run and the share done. */
const SIDE_NUMBERS = ['streak', 'best', 'rate'] as const;

interface CardProps {
  task: Task;
  range: HabitRange;
  today: string;
  /** The day the tick button marks: today, or one picked in the day row. */
  day: string;
  now: number;
  view: HabitView;
  icons: Record<string, string>;
  act: (command: TaskCommand) => void;
  onEdit: () => void;
}

/** A fixed-width place for the tick, so the controls beside it stay in one column. */
function TickSlot({
  left,
  narrow,
  children,
}: {
  left: boolean;
  narrow?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex shrink-0',
        narrow ? 'w-7' : 'w-9',
        left ? 'justify-start' : 'justify-end',
      )}
    >
      {children}
    </div>
  );
}

/** The name, which opens the editor. */
function Title({
  task,
  onEdit,
  clamp,
  children,
}: {
  task: Task;
  onEdit: () => void;
  clamp?: boolean;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      data-habit-edit
      className="group/title min-w-0 flex-1 rounded-sm text-left"
      title={t('Edit')}
      onClick={onEdit}
    >
      <p
        className={cn(
          'text-xs font-medium decoration-muted-foreground underline-offset-2 group-hover/title:underline',
          clamp ? 'line-clamp-2 leading-[14px] text-balance' : 'truncate',
        )}
      >
        {task.title}
      </p>
      {children}
    </button>
  );
}

/** A card washed in the habit's colour: a soft gradient and a ring of the same hue. */
export function cardTint(task: Task, on: boolean): CSSProperties | undefined {
  if (!on) return undefined;
  const color = taskColor(task.color) ?? 'var(--primary)';
  return {
    backgroundImage: `linear-gradient(160deg, color-mix(in oklab, ${color} 26%, var(--card)) 0%, color-mix(in oklab, ${color} 9%, var(--card)) 60%, var(--card) 100%)`,
    boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} 40%, transparent)`,
  };
}

/** A habit with its day grid: full width in tiles, side by side in the grid layout. */
export function HabitCard({ task, range, today, day, now, view, icons, act, onEdit }: CardProps) {
  const stats = habitStats(task, range, today);
  const compact = view.layout === 'grid';
  const log = (on: string, value: number) => act({ type: 'habitLog', id: task.id, day: on, value });
  const [side, setSide] = useState(false);
  return (
    <li
      data-task-id={task.id}
      data-habit-layout={view.layout}
      data-habit-tint={view.tintCards || undefined}
      className="panel-card flex min-w-0 flex-col gap-1.5 p-2"
      style={cardTint(task, view.tintCards)}
    >
      <div className={cn('flex items-center gap-1.5', view.checkLeft && 'flex-row-reverse')}>
        <TaskIcon
          icon={task.icon}
          icons={icons}
          className={compact ? 'size-6 text-base' : 'size-7 text-xl'}
        />
        <Title task={task} onEdit={onEdit} clamp={compact}>
          {task.notes && !compact && (
            <p className="truncate text-[10px] text-muted-foreground">{task.notes}</p>
          )}
        </Title>
        <HabitMenu task={task} day={day} log={log} onEdit={onEdit} />
        <TickSlot left={view.checkLeft} narrow={compact}>
          <HabitCheck task={task} day={day} view={view} log={log} size={compact ? 'sm' : 'md'} />
        </TickSlot>
      </div>
      <HabitInfo
        task={task}
        stats={stats}
        view={view}
        now={now}
        compact={compact}
        without={side ? SIDE_NUMBERS : undefined}
      />
      <div className={cn(compact && 'mt-auto')}>
        <HabitGrid
          task={task}
          range={range}
          today={today}
          stats={stats}
          onLog={log}
          dayLabels={view.dayLabels && !compact}
          monthLabels={view.monthLabels}
          beforeStart={view.beforeStart}
          sideStats={view.sideStats}
          tint={view.tintCards}
          fit={compact}
          marked={day}
          onSide={setSide}
        />
      </div>
    </li>
  );
}

/** A habit as one compact row, without its grid. */
export function HabitRow({ task, range, today, day, now, view, icons, act, onEdit }: CardProps) {
  const stats = habitStats(task, range, today);
  const log = (on: string, value: number) => act({ type: 'habitLog', id: task.id, day: on, value });
  return (
    <li
      data-task-id={task.id}
      data-habit-layout="list"
      data-habit-tint={view.tintCards || undefined}
      style={cardTint(task, view.tintCards)}
      className={cn(
        'panel-card flex items-center gap-1.5 px-2 py-1.5',
        view.checkLeft && 'flex-row-reverse',
      )}
    >
      <TaskIcon icon={task.icon} icons={icons} className="size-7 text-xl" />
      <Title task={task} onEdit={onEdit}>
        <HabitInfo task={task} stats={stats} view={view} now={now} plain className="mt-0.5" />
      </Title>
      <HabitMenu task={task} day={day} log={log} onEdit={onEdit} />
      <TickSlot left={view.checkLeft}>
        <HabitCheck task={task} day={day} view={view} log={log} />
      </TickSlot>
    </li>
  );
}

/** The last week as a row of days; the tick buttons mark the one picked. */
export function DayPicker({
  today,
  value,
  onChange,
}: {
  today: string;
  value: string;
  onChange: (day: string) => void;
}) {
  const names = weekdayLabels('short');
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <div
      className="flex gap-1 px-0.5 pb-1.5"
      role="group"
      aria-label={t('Day to mark')}
      data-day-picker
    >
      {days.map((day) => {
        const weekday = (new Date(day + 'T12:00').getDay() + 6) % 7;
        return (
          <button
            key={day}
            type="button"
            aria-pressed={value === day}
            aria-label={
              day === today
                ? `${t('Today')}, ${dateLabel(day, Date.now())}`
                : dateLabel(day, Date.now())
            }
            className={cn(
              'flex h-9 min-w-0 flex-1 flex-col items-center justify-center rounded-md bg-muted text-[10px] leading-tight text-muted-foreground hover:text-foreground',
              SEGMENT_ON,
            )}
            onClick={() => onChange(day)}
          >
            <span>{names[weekday]}</span>
            <span className="text-xs font-medium tabular-nums">{Number(day.slice(8))}</span>
          </button>
        );
      })}
    </div>
  );
}

/** How many of today's habits are done, as a small ring beside the count in the Habits tab. */
export function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 8;
  const length = 2 * Math.PI * r;
  const share = total ? done / total : 0;
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-3 shrink-0 -rotate-90"
      aria-hidden="true"
      data-habit-progress={`${done}/${total}`}
    >
      <circle cx="12" cy="12" r={r} fill="none" strokeWidth="4" className="stroke-foreground/25" />
      <circle
        cx="12"
        cy="12"
        r={r}
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
        className={share >= 1 ? 'stroke-success' : 'stroke-primary'}
        strokeDasharray={`${share * length} ${length}`}
      />
    </svg>
  );
}

/** The selected look of a segment, shared by every segmented control: the chips' mint outline. */
export const SEGMENT_ON =
  'border border-transparent aria-checked:border-primary/70 aria-checked:bg-primary/15 aria-checked:text-foreground aria-pressed:border-primary/70 aria-pressed:bg-primary/15 aria-pressed:text-foreground';

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1 text-xs">
      <span className="min-w-0">{label}</span>
      <Switch size="sm" checked={checked} onCheckedChange={onChange} aria-label={label} />
    </label>
  );
}
function Choice<T extends string>({
  label,
  value,
  items,
  onChange,
  hideLabel,
}: {
  label: string;
  value: T;
  items: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  /** The label is only for screen readers, when the section title already says it. */
  hideLabel?: boolean;
}) {
  return (
    <div className="space-y-1 py-1">
      {!hideLabel && <p className="text-[11px] text-muted-foreground">{label}</p>}
      <div
        className="grid auto-cols-fr grid-flow-col gap-0.5 rounded-lg border border-border bg-muted p-0.5"
        role="group"
        aria-label={label}
      >
        {items.map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            className={cn(
              'h-6 min-w-0 truncate rounded-md px-1.5 text-[11px] text-muted-foreground hover:text-foreground',
              SEGMENT_ON,
            )}
            onClick={() => onChange(id)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
/** A setting picked from a list, on one line like the switches. */
function SelectRow<T extends string>({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: T;
  items: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1 text-xs">
      <span className="min-w-0 text-muted-foreground">{label}</span>
      <CompactSelect
        label={label}
        value={value}
        onChange={(v) => onChange(v as T)}
        items={items}
        className="w-36"
      />
    </div>
  );
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border/60 pt-1.5 first:border-t-0 first:pt-0">
      <h3 className="pb-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Every setting of the Habits view; shown from the view's header and in Settings. */
export function HabitViewOptions({
  view,
  onError,
  range,
  onRange,
}: {
  view: HabitView;
  onError: (message: string) => void;
  /** How many days the grids show; offered when given. */
  range?: HabitRange;
  onRange?: (range: HabitRange) => void;
}) {
  const set = (patch: Partial<HabitView>) =>
    void setHabitView(patch).catch(() => onError(t('Could not change Tasks. Please try again.')));
  const [newCategory, setNewCategory] = useState('');
  const [newIcon, setNewIcon] = useState('');
  const addCategory = () => {
    const name = newCategory.trim().slice(0, 40);
    if (!name || view.categories.some((c) => c.name === name)) return;
    set({
      categories: [
        ...view.categories,
        { name, ...(newIcon.trim() ? { icon: newIcon.trim() } : {}) },
      ],
    });
    setNewCategory('');
    setNewIcon('');
  };
  const parts = view.dayParts;
  return (
    <div className="space-y-2" data-habit-options>
      <Section title={t('View')}>
        <Choice
          label={t('Layout')}
          value={view.layout}
          onChange={(layout) => set({ layout })}
          items={(['tile', 'grid', 'list'] as const).map((id) => [id, layoutName(id)] as const)}
        />
        <Choice
          label={t('Tick button')}
          value={view.check}
          onChange={(check) => set({ check })}
          items={[
            ['circle', t('Circle')],
            ['square', t('Square')],
            ['classic', t('Classic')],
          ]}
        />
        <Toggle
          label={t('Tick button on the left')}
          checked={view.checkLeft}
          onChange={(checkLeft) => set({ checkLeft })}
        />
        <Toggle
          label={t('Today’s progress ring')}
          checked={view.progressRing}
          onChange={(progressRing) => set({ progressRing })}
        />
      </Section>
      <Section title={t('Day grid')}>
        <p className="pb-1 text-[10px] leading-snug text-muted-foreground">
          {t('Click a square to mark it; right-click or press S to skip it.')}
        </p>
        {range !== undefined && onRange && (
          <Choice
            label={t('Days shown')}
            value={String(range)}
            onChange={(value) => onRange(Number(value) as HabitRange)}
            items={HABIT_RANGES.map((days) => [String(days), String(days)] as const)}
          />
        )}
        <Toggle
          label={t('Weekday labels')}
          checked={view.dayLabels}
          onChange={(dayLabels) => set({ dayLabels })}
        />
        <Toggle
          label={t('Month labels')}
          checked={view.monthLabels}
          onChange={(monthLabels) => set({ monthLabels })}
        />
        <Toggle
          label={t('Show days before the habit began')}
          checked={view.beforeStart}
          onChange={(beforeStart) => set({ beforeStart })}
        />
        <Toggle
          label={t('Stats beside a short grid')}
          checked={view.sideStats}
          onChange={(sideStats) => set({ sideStats })}
        />
      </Section>
      <Section title={t('Cards')}>
        <Toggle
          label={t('Cards in the habit’s colour')}
          checked={view.tintCards}
          onChange={(tintCards) => set({ tintCards })}
        />
      </Section>
      <Section title={t('Info bar')}>
        <Toggle
          label={t('Tinted bar in the habit’s colour')}
          checked={view.infoBar}
          onChange={(infoBar) => set({ infoBar })}
        />
        <Toggle
          label={t('Schedule')}
          checked={view.showSchedule}
          onChange={(showSchedule) => set({ showSchedule })}
        />
        <Toggle
          label={t('Reminder')}
          checked={view.showReminder}
          onChange={(showReminder) => set({ showReminder })}
        />
        <Toggle
          label={t('Part of the day')}
          checked={view.showTimeOfDay}
          onChange={(showTimeOfDay) => set({ showTimeOfDay })}
        />
        <Toggle
          label={t('Category')}
          checked={view.showCategory}
          onChange={(showCategory) => set({ showCategory })}
        />
      </Section>
      <Section title={t('Above the habits')}>
        <Toggle
          label={t('Search')}
          checked={view.showSearch}
          onChange={(showSearch) => set({ showSearch })}
        />
        <Toggle
          label={t('Sort')}
          checked={view.showSort}
          onChange={(showSort) => set({ showSort })}
        />
        {/* Shown above the habits, the order and the filter are changed there instead. */}
        {!view.showSort && (
          <SelectRow
            label={t('Order')}
            value={view.sort}
            onChange={(sort) => set({ sort })}
            items={HABIT_SORTS.map((id) => ({ id, label: sortName(id) }))}
          />
        )}
        <Toggle
          label={t('Filter')}
          checked={view.showFilter}
          onChange={(showFilter) => set({ showFilter })}
        />
        {!view.showFilter && (
          <SelectRow
            label={t('Show')}
            value={view.filter}
            onChange={(filter) => set({ filter })}
            items={HABIT_FILTERS.map((id) => ({ id, label: filterName(id) }))}
          />
        )}
        <Toggle
          label={t('Category filters')}
          checked={view.showCategories}
          onChange={(showCategories) => set({ showCategories })}
        />
        <Toggle
          label={t('Show the past week to tick earlier days')}
          checked={view.dayPicker}
          onChange={(dayPicker) => set({ dayPicker })}
        />
        <Choice
          label={t('Groups')}
          value={view.group}
          onChange={(group) => set({ group })}
          items={HABIT_GROUPS.map((id) => [id, groupName(id)] as const)}
        />
      </Section>
      <Section title={t('Parts of the day')}>
        <div className="grid grid-cols-3 gap-1.5 py-1">
          {DAY_PARTS.map((part) => {
            const Icon = PART_ICON[part];
            return (
              <label key={part} className="space-y-0.5 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Icon className="size-3" aria-hidden="true" />
                  {partName(part)}
                </span>
                <Input
                  type="time"
                  value={parts[part]}
                  aria-label={t('{0} begins at', [partName(part)])}
                  className="h-7 px-1 text-[11px]"
                  onChange={(event) => {
                    const next = { ...parts, [part]: event.target.value };
                    if (!(next.morning < next.afternoon && next.afternoon < next.evening))
                      return onError(
                        t(
                          'The morning starts before the afternoon, and the afternoon before the evening.',
                        ),
                      );
                    onError('');
                    set({ dayParts: next });
                  }}
                />
              </label>
            );
          })}
        </div>
        <p className="text-[10px] leading-snug text-muted-foreground">
          {t('The evening runs on past midnight until the morning begins.')}
        </p>
      </Section>
      <Section title={t('Categories')}>
        <ul className="space-y-0.5 py-1">
          {view.categories.map((category) => (
            <li key={category.name} className="flex items-center gap-1.5 text-xs">
              <span className="w-5 text-center" aria-hidden="true">
                {category.icon ?? '•'}
              </span>
              <span className="min-w-0 flex-1 truncate">{categoryLabel(category.name)}</span>
              <IconButton
                label={t('Remove {0}', [categoryLabel(category.name)])}
                onClick={() =>
                  set({ categories: view.categories.filter((c) => c.name !== category.name) })
                }
              >
                <X className="size-3" />
              </IconButton>
            </li>
          ))}
        </ul>
        {view.categories.length < CATEGORY_LIMIT && (
          <form
            className="flex items-center gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              addCategory();
            }}
          >
            <Input
              value={newIcon}
              maxLength={8}
              placeholder="🙂"
              aria-label={t('Category emoji')}
              className="h-7 w-10 px-1 text-center text-xs"
              onChange={(event) => setNewIcon(event.target.value)}
            />
            <Input
              value={newCategory}
              maxLength={40}
              placeholder={t('New category')}
              aria-label={t('New category')}
              className="h-7 text-xs"
              onChange={(event) => setNewCategory(event.target.value)}
            />
            <IconButton label={t('Add category')} onClick={addCategory}>
              <Plus className="size-3.5" />
            </IconButton>
          </form>
        )}
        <p className="pt-1 text-[10px] leading-snug text-muted-foreground">
          {t('Removing a category leaves its habits as they are.')}
        </p>
      </Section>
      <Section title={t('Import')}>
        <p className="pb-1 text-[10px] leading-snug text-muted-foreground">
          {t(
            'Bring habits and their history from a HabitPixel export file. Importing it again adds only the new days.',
          )}
        </p>
        <HabitPixelImport className="pb-2" />
      </Section>
    </div>
  );
}
