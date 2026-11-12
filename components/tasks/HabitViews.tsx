import { useState, type ReactNode } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Flame,
  History,
  LayoutGrid,
  LayoutList,
  Minus,
  Moon,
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
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import {
  addDays,
  DEFAULT_BAR,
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
import { IconButton } from '../CompactControls';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';
import { HabitGrid } from './HabitGrid';
import { TaskIcon } from './TaskIcon';
import { categoryLabel, dateLabel, scheduleLabel, taskColor, weekdayLabels } from './format';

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
  group === 'timeOfDay' ? t('By part of the day') : group === 'category' ? t('By category') : t('No groups');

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
  const label = done
    ? t('Mark {0} not done', [task.title])
    : nextStep
      ? t('Done: {0}', [nextStep])
      : goal > 1
        ? t('Add one to {0}', [task.title])
        : t('Complete {0}', [task.title]);
  const box = size === 'sm' ? 'h-6 min-w-6 text-[10px]' : 'h-7 min-w-7 text-[11px]';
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
        'flex shrink-0 items-center justify-center gap-1 px-1.5 font-medium tabular-nums transition-colors aria-pressed:text-white',
        box,
        shape,
        offDay && !done && 'opacity-60',
      )}
      style={{
        borderColor: view.check === 'classic' ? 'transparent' : color,
        ...(done
          ? { backgroundColor: color }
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
        <>
          {checkText(task, amount)}
          {task.unit && !task.steps ? <span className="font-normal">{task.unit}</span> : null}
        </>
      ) : done ? (
        view.check === 'classic' ? (
          <CheckCheck className="size-3.5" strokeWidth={2.5} />
        ) : (
          <Check className="size-3.5" strokeWidth={3} />
        )
      ) : view.check === 'classic' ? (
        <Check className="size-3.5 opacity-70" />
      ) : (
        <Plus className="size-3.5" />
      )}
    </button>
  );
}

/** One item of the info bar: an icon with an optional value. */
function Item({ icon, children, title }: { icon: ReactNode; children?: ReactNode; title: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-0.5 tabular-nums" title={title}>
      {icon}
      {children !== undefined && <span className="truncate">{children}</span>}
      <span className="sr-only">{title}</span>
    </span>
  );
}

/**
 * A habit's numbers and markers: the ones it chose (streak, rate, total, best, last done) and
 * the ones the view shows for every habit (schedule, reminder, part of the day, category).
 */
export function HabitInfo({
  task,
  stats,
  view,
  now,
  plain,
  className,
}: {
  task: Task;
  stats: HabitStats;
  view: HabitView;
  now: number;
  /** A plain line under the name even when the view uses tinted bars. */
  plain?: boolean;
  className?: string;
}) {
  const color = taskColor(task.color) ?? 'var(--primary)';
  const bar = task.bar ?? DEFAULT_BAR;
  const icon = 'size-2.5 shrink-0';
  const numbers: ReactNode[] = [];
  const unitName =
    stats.streakUnit === 'week'
      ? t('Weeks in a row')
      : stats.streakUnit === 'month'
        ? t('Months in a row')
        : t('Days in a row');
  for (const item of bar) {
    if (item === 'streak')
      numbers.push(
        <span
          key={item}
          className={cn('inline-flex items-center gap-0.5', stats.streak > 0 && 'text-warning')}
        >
          <Item icon={<Flame className={icon} aria-hidden="true" />} title={unitName}>
            {stats.streak}
          </Item>
        </span>,
      );
    if (item === 'rate')
      numbers.push(
        <Item key={item} icon={null} title={t('Done in this period')}>
          {stats.rate}%
        </Item>,
      );
    if (item === 'total')
      numbers.push(
        <Item key={item} icon={<Sigma className={icon} aria-hidden="true" />} title={t('Times done')}>
          {stats.total}
        </Item>,
      );
    if (item === 'best')
      numbers.push(
        <Item key={item} icon={<Trophy className={icon} aria-hidden="true" />} title={t('The longest run so far')}>
          {stats.best}
        </Item>,
      );
    if (item === 'last')
      numbers.push(
        <Item key={item} icon={<History className={icon} aria-hidden="true" />} title={t('Last done')}>
          {stats.last ? dateLabel(stats.last, now) : '—'}
        </Item>,
      );
  }
  const markers: ReactNode[] = [];
  if (view.showSchedule) {
    const goal = habitGoal(task);
    markers.push(
      <Item key="schedule" icon={null} title={t('Schedule')}>
        {(task.weekly || task.monthly) && stats.weekDone
          ? `${scheduleLabel(task)} · ${stats.weekDone}`
          : scheduleLabel(task)}
        {goal > 1 && !task.steps ? ` · ${goal}${task.unit ? ' ' + task.unit : ''}` : ''}
        {task.steps ? ` · ${t('{0} steps', [task.steps.length])}` : ''}
      </Item>,
    );
  }
  if (view.showReminder && task.remindAt)
    markers.push(
      <Item key="remind" icon={<Bell className={icon} aria-hidden="true" />} title={t('Reminder set')}>
        {task.remindAt}
      </Item>,
    );
  if (view.showTimeOfDay && task.timeOfDay?.length)
    markers.push(
      <span key="parts" className="inline-flex items-center gap-0.5">
        {task.timeOfDay.map((part) => {
          const Icon = PART_ICON[part];
          return <Icon key={part} className={icon} aria-label={partName(part)} />;
        })}
      </span>,
    );
  if (view.showCategory && task.category) {
    const icon = view.categories.find((c) => c.name === task.category)?.icon;
    markers.push(
      <Item key="category" icon={icon ? <span aria-hidden="true">{icon}</span> : null} title={t('Category')}>
        {categoryLabel(task.category)}
      </Item>,
    );
  }
  if (!numbers.length && !markers.length) return null;
  const tinted = view.infoBar && !plain;
  return (
    <div
      data-habit-info={tinted ? 'bar' : 'line'}
      className={cn(
        'flex min-w-0 items-center gap-x-2 overflow-hidden text-[10px] whitespace-nowrap',
        tinted ? 'rounded-md px-1.5 py-0.5 text-foreground/85' : 'text-muted-foreground',
        className,
      )}
      style={tinted ? { backgroundColor: `color-mix(in oklab, ${color} 20%, transparent)` } : undefined}
    >
      {numbers}
      {numbers.length > 0 && markers.length > 0 && (
        <span aria-hidden="true" className="h-2.5 w-px shrink-0 bg-current opacity-30" />
      )}
      <span className={cn('flex min-w-0 items-center gap-x-2', numbers.length && 'ml-auto')}>
        {markers}
      </span>
    </div>
  );
}

/** Skip and one-less buttons for the picked day. */
function DayActions({ task, day, log }: { task: Task; day: string; log: (d: string, v: number) => void }) {
  const goal = habitGoal(task);
  const value = task.log?.[day] ?? 0;
  const skipped = value === SKIPPED;
  return (
    <>
      {value < goal && (
        <IconButton
          label={skipped ? t('Undo skip') : t('Skip this day')}
          className={skipped ? 'text-foreground' : undefined}
          onClick={() => log(day, skipped ? 0 : SKIPPED)}
        >
          <SkipForward className="size-3" />
        </IconButton>
      )}
      {goal > 1 && value > 0 && (
        <IconButton label={t('One less')} onClick={() => log(day, value - 1)}>
          <Minus className="size-3" />
        </IconButton>
      )}
    </>
  );
}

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

/** A habit with its day grid: full width in tiles, side by side in the grid layout. */
export function HabitCard({ task, range, today, day, now, view, icons, act, onEdit }: CardProps) {
  const stats = habitStats(task, range, today);
  const compact = view.layout === 'grid';
  const log = (on: string, value: number) => act({ type: 'habitLog', id: task.id, day: on, value });
  const check = <HabitCheck task={task} day={day} view={view} log={log} size={compact ? 'sm' : 'md'} />;
  return (
    <li data-task-id={task.id} data-habit-layout={view.layout} className="panel-card min-w-0 space-y-1.5 p-2">
      <div className={cn('flex items-center gap-2', view.checkLeft && 'flex-row-reverse')}>
        <TaskIcon icon={task.icon} icons={icons} className={compact ? 'size-6 text-base' : 'size-7 text-xl'} />
        <button
          type="button"
          className={cn('min-w-0 flex-1 text-left', view.checkLeft && 'text-right')}
          title={t('Edit')}
          onClick={onEdit}
        >
          <p className="truncate text-xs font-medium" title={task.title}>
            {task.title}
          </p>
          {task.notes && !compact && (
            <p className="truncate text-[10px] text-muted-foreground">{task.notes}</p>
          )}
        </button>
        {!compact && (
          <>
            <IconButton label={t('Edit')} onClick={onEdit}>
              <Pencil className="size-3" />
            </IconButton>
            <DayActions task={task} day={day} log={log} />
          </>
        )}
        {check}
      </div>
      <HabitInfo task={task} stats={stats} view={view} now={now} />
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
        fit={compact}
      />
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
      className={cn('panel-card flex items-center gap-2 px-2 py-1.5', view.checkLeft && 'flex-row-reverse')}
    >
      <TaskIcon icon={task.icon} icons={icons} className="size-7 text-xl" />
      <button type="button" className="min-w-0 flex-1 text-left" onClick={onEdit} title={t('Edit')}>
        <p className="truncate text-xs font-medium" title={task.title}>
          {task.title}
        </p>
        <HabitInfo task={task} stats={stats} view={view} now={now} plain className="mt-0.5" />
      </button>
      <DayActions task={task} day={day} log={log} />
      <HabitCheck task={task} day={day} view={view} log={log} />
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
    <div className="flex gap-1 px-0.5 pb-1.5" role="radiogroup" aria-label={t('Day to mark')} data-day-picker>
      {days.map((day) => {
        const weekday = (new Date(day + 'T12:00').getDay() + 6) % 7;
        return (
          <button
            key={day}
            type="button"
            role="radio"
            aria-checked={value === day}
            aria-label={day === today ? t('Today') : dateLabel(day, Date.now())}
            className="flex h-9 min-w-0 flex-1 flex-col items-center justify-center rounded-md border text-[10px] leading-tight text-muted-foreground aria-checked:border-primary aria-checked:bg-primary/15 aria-checked:text-foreground"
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

/** How many of today's habits are done, as a ring. */
export function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 9;
  const length = 2 * Math.PI * r;
  const share = total ? done / total : 0;
  return (
    <span
      className="relative inline-flex size-6 shrink-0 items-center justify-center"
      title={t('{0} of {1} done today', [done, total])}
      data-habit-progress={`${done}/${total}`}
    >
      <svg viewBox="0 0 24 24" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="12" cy="12" r={r} fill="none" strokeWidth="3" className="stroke-muted" />
        <circle
          cx="12"
          cy="12"
          r={r}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className={share >= 1 ? 'stroke-success' : 'stroke-primary'}
          strokeDasharray={`${share * length} ${length}`}
        />
      </svg>
      <span className="text-[8px] font-semibold tabular-nums">{done}</span>
      <span className="sr-only">{t('{0} of {1} done today', [done, total])}</span>
    </span>
  );
}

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
}: {
  label: string;
  value: T;
  items: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-1 py-1">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-0.5 rounded-lg bg-muted p-0.5" role="radiogroup" aria-label={label}>
        {items.map(([id, name]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={value === id}
            className="h-6 min-w-0 flex-auto truncate rounded-md px-1.5 text-[11px] text-muted-foreground aria-checked:bg-background aria-checked:text-foreground aria-checked:shadow-sm"
            onClick={() => onChange(id)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-border/60 pt-1.5 first:border-t-0 first:pt-0">
      <h3 className="pb-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** Every setting of the Habits view; shown from the view's header and in Settings. */
export function HabitViewOptions({ view, onError }: { view: HabitView; onError: (message: string) => void }) {
  const set = (patch: Partial<HabitView>) =>
    void setHabitView(patch).catch(() => onError(t('Could not change Tasks. Please try again.')));
  const [newCategory, setNewCategory] = useState('');
  const [newIcon, setNewIcon] = useState('');
  const addCategory = () => {
    const name = newCategory.trim().slice(0, 40);
    if (!name || view.categories.some((c) => c.name === name)) return;
    set({ categories: [...view.categories, { name, ...(newIcon.trim() ? { icon: newIcon.trim() } : {}) }] });
    setNewCategory('');
    setNewIcon('');
  };
  const parts = view.dayParts;
  return (
    <div className="space-y-2" data-habit-options>
      <Section title={t('Layout')}>
        <Choice
          label={t('Habits on the screen')}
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
        <Toggle label={t('Tick button on the left')} checked={view.checkLeft} onChange={(checkLeft) => set({ checkLeft })} />
        <Toggle label={t('Today’s progress ring')} checked={view.progressRing} onChange={(progressRing) => set({ progressRing })} />
        <Toggle label={t('Row of days to mark earlier days')} checked={view.dayPicker} onChange={(dayPicker) => set({ dayPicker })} />
      </Section>
      <Section title={t('Day grid')}>
        <Toggle label={t('Weekday labels')} checked={view.dayLabels} onChange={(dayLabels) => set({ dayLabels })} />
        <Toggle label={t('Month labels')} checked={view.monthLabels} onChange={(monthLabels) => set({ monthLabels })} />
        <Toggle label={t('Faint squares before the start')} checked={view.beforeStart} onChange={(beforeStart) => set({ beforeStart })} />
        <Toggle label={t('Numbers beside a short grid')} checked={view.sideStats} onChange={(sideStats) => set({ sideStats })} />
      </Section>
      <Section title={t('Info bar')}>
        <Toggle label={t('Tinted bar in the habit’s colour')} checked={view.infoBar} onChange={(infoBar) => set({ infoBar })} />
        <Toggle label={t('Schedule')} checked={view.showSchedule} onChange={(showSchedule) => set({ showSchedule })} />
        <Toggle label={t('Reminder')} checked={view.showReminder} onChange={(showReminder) => set({ showReminder })} />
        <Toggle label={t('Part of the day')} checked={view.showTimeOfDay} onChange={(showTimeOfDay) => set({ showTimeOfDay })} />
        <Toggle label={t('Category')} checked={view.showCategory} onChange={(showCategory) => set({ showCategory })} />
        <p className="pt-0.5 text-[10px] leading-snug text-muted-foreground">
          {t('Streak, total and last done are chosen for each habit in its editor.')}
        </p>
      </Section>
      <Section title={t('Above the habits')}>
        <Toggle label={t('Search')} checked={view.showSearch} onChange={(showSearch) => set({ showSearch })} />
        <Toggle label={t('Sorting')} checked={view.showSort} onChange={(showSort) => set({ showSort })} />
        <Toggle label={t('Schedule filter')} checked={view.showFilter} onChange={(showFilter) => set({ showFilter })} />
        <Toggle label={t('Category filters')} checked={view.showCategories} onChange={(showCategories) => set({ showCategories })} />
        <Choice
          label={t('Order')}
          value={view.sort}
          onChange={(sort) => set({ sort })}
          items={HABIT_SORTS.map((id) => [id, sortName(id)] as const)}
        />
        <Choice
          label={t('Show')}
          value={view.filter}
          onChange={(filter) => set({ filter })}
          items={HABIT_FILTERS.map((id) => [id, filterName(id)] as const)}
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
                      return onError(t('The morning starts before the afternoon, and the afternoon before the evening.'));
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
                onClick={() => set({ categories: view.categories.filter((c) => c.name !== category.name) })}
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
    </div>
  );
}
