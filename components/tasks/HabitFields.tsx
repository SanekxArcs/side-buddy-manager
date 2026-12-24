import { useEffect, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Clock, Plus, Trash2, X } from 'lucide-react';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { COLOR_HEX } from '../../core/model';
import { CATEGORY_LIMIT, DAY_PARTS, type DayPart } from '../../core/habit-view';
import {
  addDays,
  DEFAULT_BAR,
  HABIT_BAR,
  nextScheduled,
  periodStart,
  type HabitBarItem,
  type Task,
  type TaskPatch,
} from '../../core/tasks';
import { setHabitView, useHabitView } from '../../lib/use-tasks';
import { CompactSelect } from '../CompactControls';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Switch } from '../ui/switch';
import { categoryLabel, dateLabel, taskColor, weekdayLabels } from './format';
import { PART_ICON, partName, SEGMENT_ON } from './HabitViews';

export const label = 'flex flex-col gap-1 text-[11px] font-medium text-muted-foreground';

export function Segmented<T extends string>({
  value,
  onChange,
  items,
  name,
}: {
  value: T;
  onChange: (value: T) => void;
  items: readonly (readonly [T, string])[];
  /** Names the group for screen readers when no visible label wraps it. */
  name?: string;
}) {
  return (
    <div
      className="flex flex-wrap gap-0.5 rounded-lg border border-border bg-muted p-0.5"
      role="group"
      aria-label={name}
    >
      {items.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          className={cn(
            'h-6 min-w-0 flex-1 truncate rounded-md px-1.5 text-[11px] text-muted-foreground hover:text-foreground',
            SEGMENT_ON,
          )}
          onClick={() => onChange(id)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
/** Weekday toggles, Monday first; at least one day stays chosen. */
export function Weekdays({
  value,
  onChange,
}: {
  value: number[];
  onChange: (days: number[]) => void;
}) {
  return (
    <div className="flex gap-1" role="group" aria-label={t('Chosen days')}>
      {weekdayLabels('short').map((name, i) => (
        <button
          key={i}
          type="button"
          aria-pressed={value.includes(i)}
          className="h-6 min-w-0 flex-1 rounded-md border text-[11px] text-muted-foreground aria-pressed:border-primary/70 aria-pressed:bg-primary/15 aria-pressed:text-foreground"
          onClick={() =>
            onChange(
              value.includes(i)
                ? value.length > 1
                  ? value.filter((d) => d !== i)
                  : value
                : [...value, i],
            )
          }
        >
          {name}
        </button>
      ))}
    </div>
  );
}
/** A pressed-or-not chip, for choices that can be combined. */
function Chip({
  pressed,
  onClick,
  children,
  className,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        'flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] text-muted-foreground aria-pressed:border-primary/70 aria-pressed:bg-primary/15 aria-pressed:text-foreground',
        className,
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

// ---------- colour ----------

/** Colours beyond the panel's nine, so 24 in all; any other one comes from the custom picker. */
const MORE_COLORS = [
  '#e57373',
  '#f06292',
  '#ba68c8',
  '#7986cb',
  '#4fc3f7',
  '#4db6ac',
  '#81c784',
  '#c0ca33',
  '#ffb74d',
  '#ff8a65',
  '#a1887f',
  '#5c6bc0',
  '#26a69a',
  '#ef5350',
];
const hexChannels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** The colour moved towards white (amount > 0) or black (amount < 0). */
function shade(hex: string, amount: number) {
  const target = amount > 0 ? 255 : 0;
  return (
    '#' +
    hexChannels(hex)
      .map((c) =>
        Math.round(c + (target - c) * Math.abs(amount))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
const SHADES = [0.6, 0.35, 0, -0.25, -0.45];
export function ColorPicker({
  value,
  onChange,
  required,
}: {
  value?: Task['color'];
  onChange: (color: Task['color']) => void;
  /** A colour is always chosen, so clicking the chosen swatch keeps it. */
  required?: boolean;
}) {
  const swatches: NonNullable<Task['color']>[] = [
    ...(Object.keys(COLOR_HEX) as (keyof typeof COLOR_HEX)[]),
    ...MORE_COLORS,
  ];
  // Shades are worked out from the colour picked last, so choosing one never moves the strip.
  const [base, setBase] = useState(value);
  const baseHex = taskColor(base);
  const shades = baseHex
    ? SHADES.map((amount) => (amount === 0 ? baseHex : shade(baseHex, amount)))
    : [];
  const ofBase = value !== undefined && (value === base || shades.includes(taskColor(value) ?? ''));
  useEffect(() => {
    if (!ofBase) setBase(value);
  }, [value, ofBase]);
  const shown = ofBase ? base : value;
  const hex = taskColor(shown);
  const strip = ofBase
    ? shades
    : hex
      ? SHADES.map((amount) => (amount === 0 ? hex : shade(hex, amount)))
      : [];
  const custom = !!shown && !swatches.includes(shown);
  const pick = (color: Task['color']) => {
    setBase(color);
    onChange(color);
  };
  const swatch = (color: NonNullable<Task['color']>, name: string) => (
    <button
      key={color}
      type="button"
      aria-label={name}
      title={name}
      aria-pressed={shown === color}
      className="size-5 rounded-full ring-offset-2 ring-offset-popover aria-pressed:ring-2 aria-pressed:ring-foreground"
      style={{ backgroundColor: taskColor(color) }}
      onClick={() => pick(shown === color ? (required ? color : undefined) : color)}
    />
  );
  const current = taskColor(value);
  return (
    <div className="space-y-2" data-color-picker>
      <div className="grid grid-cols-[repeat(8,1.25rem)] justify-between gap-y-2">
        {swatches.map((color) => swatch(color, color.startsWith('#') ? color : t(color)))}
        <label
          className={cn(
            'relative flex size-5 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-muted-foreground ring-offset-2 ring-offset-popover',
            custom && 'border-solid ring-2 ring-foreground',
          )}
          title={t('Custom colour')}
          style={custom ? { backgroundColor: hex } : undefined}
        >
          {!custom && <Plus className="size-3" aria-hidden="true" />}
          <input
            type="color"
            aria-label={t('Custom colour')}
            className="absolute inset-0 cursor-pointer opacity-0"
            value={hex && hex.startsWith('#') ? hex : '#6b91d0'}
            onChange={(event) => pick(event.target.value.toLowerCase())}
          />
        </label>
      </div>
      {strip.length > 0 && (
        <div className="flex items-center gap-1.5" role="group" aria-label={t('Shades')}>
          {strip.map((color, i) => (
            <button
              key={i}
              type="button"
              aria-label={t('Shade {0} of {1}', [i + 1, strip.length])}
              title={color}
              aria-pressed={i === 2 ? value === shown || current === color : current === color}
              className="h-5 flex-1 rounded-sm ring-offset-1 ring-offset-popover aria-pressed:ring-2 aria-pressed:ring-foreground"
              style={{ backgroundColor: color }}
              onClick={() => onChange(i === 2 ? shown : color)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- habit form ----------

type Schedule = 'daily' | 'days' | 'weekly' | 'monthly' | 'interval';
type GoalType = 'once' | 'amount' | 'steps';
const WORKDAYS = [0, 1, 2, 3, 4];
/** An empty date or time field shows its placeholder muted, like any other empty field. */
const unset = (value: string) =>
  value ? undefined : 'text-muted-foreground [&::-webkit-datetime-edit]:text-muted-foreground';
export interface HabitForm {
  schedule: Schedule;
  days: number[];
  weekly: number;
  /** The weekday a times-a-week habit's week begins on, 0 Monday … 6 Sunday. */
  weekFrom: number;
  monthly: string;
  interval: string;
  goalType: GoalType;
  goal: string;
  unit: string;
  step: string;
  countdown: boolean;
  steps: string[];
  remindAt: string;
  remindText: string;
  category: string;
  timeOfDay: DayPart[];
  start: string;
  end: string;
  bar: HabitBarItem[];
}
/** The form's starting values: the habit's, or those of a new one. */
export function habitForm(from?: Partial<Task>): HabitForm {
  return {
    schedule: from?.monthly
      ? 'monthly'
      : from?.weekly
        ? 'weekly'
        : from?.interval
          ? 'interval'
          : from?.days?.length
            ? 'days'
            : 'daily',
    days: from?.days?.length ? from.days : WORKDAYS,
    weekly: from?.weekly ?? 3,
    weekFrom: from?.weekFrom ?? 0,
    monthly: String(from?.monthly ?? 10),
    interval: String(from?.interval ?? 2),
    goalType: from?.steps?.length ? 'steps' : (from?.goal ?? 1) > 1 ? 'amount' : 'once',
    goal: String(from?.goal ?? 8),
    unit: from?.unit ?? '',
    step: String(from?.step ?? 1),
    countdown: !!from?.countdown,
    steps: from?.steps?.length ? from.steps : ['', ''],
    remindAt: from?.remindAt ?? '',
    remindText: from?.remindText ?? '',
    category: from?.category ?? '',
    timeOfDay: from?.timeOfDay ?? [],
    start: from?.start ?? '',
    end: from?.end ?? '',
    bar: from?.bar ?? DEFAULT_BAR,
  };
}
const whole = (text: string, min: number, max: number, fallback: number) =>
  Math.max(min, Math.min(max, Math.round(Number(text)) || fallback));
const stepNames = (form: HabitForm) => form.steps.map((s) => s.trim()).filter(Boolean);
/** Why the form cannot be saved yet, if it cannot. */
export function habitFormError(form: HabitForm) {
  if (form.goalType === 'steps' && stepNames(form).length < 2) return t('Name at least two steps.');
  if (form.start && form.end && form.end < form.start)
    return t('The end date comes before the start date.');
  return undefined;
}
/** The habit fields of a save; cleared fields are `null`. */
export function habitPatch(form: HabitForm): TaskPatch {
  const clean = (value: string) => value.trim() || null;
  const goal = whole(form.goal, 1, 100000, 1);
  const amount = form.goalType === 'amount' && goal > 1;
  const step = whole(form.step, 1, 100000, 1);
  const same = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((x, i) => x === b[i]);
  return {
    remindAt: form.remindAt || null,
    remindText: form.remindAt ? clean(form.remindText) : null,
    days: form.schedule === 'days' && form.days.length < 7 ? [...form.days].sort() : null,
    weekly: form.schedule === 'weekly' ? form.weekly : null,
    // Monday is the usual start and is left unset.
    weekFrom: form.schedule === 'weekly' && form.weekFrom ? form.weekFrom : null,
    monthly: form.schedule === 'monthly' ? whole(form.monthly, 1, 31, 1) : null,
    interval: form.schedule === 'interval' ? whole(form.interval, 2, 365, 2) : null,
    goal: amount ? goal : null,
    unit: amount ? clean(form.unit) : null,
    step: amount && step > 1 ? Math.min(step, goal) : null,
    countdown: amount && form.countdown ? true : null,
    steps: form.goalType === 'steps' ? stepNames(form).slice(0, 20) : null,
    category: clean(form.category),
    timeOfDay: form.timeOfDay.length ? DAY_PARTS.filter((p) => form.timeOfDay.includes(p)) : null,
    start: form.start || null,
    end: form.end || null,
    // The usual pair is left unset, so it follows if the default changes.
    bar: same(form.bar, DEFAULT_BAR) ? null : HABIT_BAR.filter((b) => form.bar.includes(b)),
  };
}

const barName = (item: HabitBarItem) =>
  ({
    streak: t('Streak'),
    rate: t('% done'),
    total: t('Times done'),
    best: t('Best'),
    last: t('Last done'),
  })[item];

/** The habit part of the editor: goal, schedule, category, part of the day, reminder and more. */
export function HabitFields({
  form,
  onChange,
  task,
  today,
  now,
  onError,
  appearance,
  extra,
  moreOpen,
}: {
  form: HabitForm;
  onChange: (form: HabitForm) => void;
  task?: Task;
  today: string;
  now: number;
  onError: (message: string) => void;
  /** Shown just above "More options", such as the colour. */
  appearance?: ReactNode;
  /** Shown first under "More options", such as the project and notes. */
  extra?: ReactNode;
  /** Opens "More options" at the start, when something inside it is already set. */
  moreOpen?: boolean;
}) {
  const set = (patch: Partial<HabitForm>) => onChange({ ...form, ...patch });
  const view = useHabitView();
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('');
  const [more, setMore] = useState(() => !!(moreOpen || form.start || form.end || task?.bar));
  const addCategory = () => {
    const name = newName.trim().slice(0, 40);
    if (!name) return;
    if (!view.categories.some((c) => c.name === name))
      void setHabitView({
        categories: [
          ...view.categories,
          { name, ...(newIcon.trim() ? { icon: newIcon.trim() } : {}) },
        ],
      }).catch(() => onError(t('Could not change Tasks. Please try again.')));
    set({ category: name });
    setNewName('');
    setNewIcon('');
    setAdding(false);
  };
  const patch = habitPatch(form);
  // The schedule as saved, to preview the next days it asks for.
  const shape = {
    days: patch.days ?? undefined,
    weekly: patch.weekly ?? undefined,
    weekFrom: patch.weekFrom ?? undefined,
    monthly: patch.monthly ?? undefined,
    interval: patch.interval ?? undefined,
    start: patch.start ?? undefined,
    end: patch.end ?? undefined,
    createdAt: task?.createdAt ?? now,
    log: task?.log,
  };
  const upcoming = nextScheduled(shape, today, 5);
  const weekNow = periodStart(today, 'week', form.weekFrom);
  const clock = new Date(now);
  const time = `${String(clock.getHours()).padStart(2, '0')}:${String(clock.getMinutes()).padStart(2, '0')}`;
  // The reminder rings on scheduled days the habit is not yet done.
  const nextRing = form.remindAt
    ? nextScheduled(shape, today, 2).find((day) => day !== today || form.remindAt > time)
    : undefined;
  const categories = [
    ...view.categories,
    ...(form.category && !view.categories.some((c) => c.name === form.category)
      ? [{ name: form.category, icon: undefined }]
      : []),
  ];
  return (
    <div className="space-y-2.5" data-habit-fields>
      <div className={label}>
        {t('Goal')}
        <Segmented
          name={t('Goal')}
          value={form.goalType}
          onChange={(goalType) => set({ goalType })}
          items={[
            ['once', t('Done once')],
            ['amount', t('An amount')],
            ['steps', t('Steps')],
          ]}
        />
      </div>
      {form.goalType === 'amount' && (
        <div className="space-y-2 rounded-lg border border-border p-2" data-habit-amount>
          <div className="flex gap-2">
            <label className={cn(label, 'flex-1')}>
              {t('Daily amount')}
              <Input
                type="number"
                min={2}
                max={100000}
                value={form.goal}
                aria-label={t('Daily amount')}
                onChange={(event) => set({ goal: event.target.value })}
              />
            </label>
            <label className={cn(label, 'flex-1')}>
              {t('Unit')}
              <Input
                value={form.unit}
                maxLength={24}
                placeholder={t('glasses')}
                aria-label={t('Unit')}
                onChange={(event) => set({ unit: event.target.value })}
              />
            </label>
            <label className={cn(label, 'w-16 shrink-0')}>
              {t('Per tick')}
              <Input
                type="number"
                min={1}
                max={100000}
                value={form.step}
                aria-label={t('Per tick')}
                onChange={(event) => set({ step: event.target.value })}
              />
            </label>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-3 text-[11px] text-foreground">
            {t('Count down: show what is left')}
            <Switch
              size="sm"
              checked={form.countdown}
              aria-label={t('Count down: show what is left')}
              onCheckedChange={(countdown) => set({ countdown })}
            />
          </label>
        </div>
      )}
      {form.goalType === 'steps' && (
        <div className="space-y-1.5 rounded-lg border border-border p-2" data-habit-steps>
          <p className="text-[10px] leading-snug text-muted-foreground">
            {t('Each tick completes the next step.')}
          </p>
          <ol className="space-y-1">
            {form.steps.map((step, i) => (
              <li key={i} className="flex items-center gap-1">
                <span className="w-4 text-left text-[10px] text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
                <Input
                  value={step}
                  maxLength={100}
                  aria-label={t('Step {0}', [i + 1])}
                  placeholder={t('Step {0}', [i + 1])}
                  className="h-7 text-xs"
                  onChange={(event) =>
                    set({ steps: form.steps.map((s, j) => (j === i ? event.target.value : s)) })
                  }
                />
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={t('Remove step {0}', [i + 1])}
                  disabled={form.steps.length <= 2}
                  className="text-muted-foreground hover:text-destructive-text"
                  onClick={() => set({ steps: form.steps.filter((_, j) => j !== i) })}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ol>
          {form.steps.length < 20 && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="-ml-1.5 h-6 gap-1 px-1.5 text-[11px]"
              onClick={() => set({ steps: [...form.steps, ''] })}
            >
              <Plus className="size-3" />
              {t('Add a step')}
            </Button>
          )}
        </div>
      )}
      <div className={label}>
        {t('Schedule')}
        <CompactSelect
          label={t('Schedule')}
          value={form.schedule}
          onChange={(schedule) => set({ schedule: schedule as Schedule })}
          items={[
            { id: 'daily', label: t('Every day') },
            { id: 'days', label: t('Chosen days') },
            { id: 'weekly', label: t('Times a week') },
            { id: 'monthly', label: t('Times a month') },
            { id: 'interval', label: t('Every few days') },
          ]}
          className="w-full"
        />
      </div>
      {form.schedule === 'days' && (
        <Weekdays value={form.days} onChange={(days) => set({ days })} />
      )}
      {form.schedule === 'weekly' && (
        <label className={label}>
          {t('How many times a week')}
          <CompactSelect
            label={t('How many times a week')}
            value={String(form.weekly)}
            onChange={(value) => set({ weekly: Number(value) })}
            items={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: String(n), label: String(n) }))}
            className="w-full"
          />
        </label>
      )}
      {form.schedule === 'weekly' && (
        <label className={label} data-habit-week-from>
          {t('Each week starts on')}
          <CompactSelect
            label={t('Each week starts on')}
            value={String(form.weekFrom)}
            onChange={(value) => set({ weekFrom: Number(value) })}
            items={weekdayLabels('long').map((name, i) => ({ id: String(i), label: name }))}
            className="w-full"
          />
          <span className="block text-[10px] font-normal" data-habit-week-span>
            {t('This week: {0} – {1}. Do it {2}× by then; the next week starts {3}.', [
              dateLabel(weekNow, now),
              dateLabel(addDays(weekNow, 6), now),
              form.weekly,
              dateLabel(addDays(weekNow, 7), now),
            ])}
          </span>
        </label>
      )}
      {form.schedule === 'monthly' && (
        <label className={label}>
          {t('How many times a month')}
          <Input
            type="number"
            min={1}
            max={31}
            value={form.monthly}
            aria-label={t('How many times a month')}
            onChange={(event) => set({ monthly: event.target.value })}
          />
        </label>
      )}
      {form.schedule === 'interval' && (
        <label className={label}>
          {t('Every how many days')}
          <Input
            type="number"
            min={2}
            max={365}
            value={form.interval}
            aria-label={t('Every how many days')}
            onChange={(event) => set({ interval: event.target.value })}
          />
          <span className="block text-[10px] font-normal">
            {t('Counted from the start date, or from the day the habit was made.')}
          </span>
        </label>
      )}
      {(form.schedule === 'days' || form.schedule === 'interval' || form.start || form.end) && (
        <p className="text-[10px] leading-snug text-muted-foreground" data-habit-next-days>
          {upcoming.length
            ? t('Next: {0}', [upcoming.map((day) => dateLabel(day, now)).join(', ')])
            : t('No days left in this schedule.')}
        </p>
      )}
      <div className={label}>
        {t('Category')}
        <div className="flex flex-wrap gap-1" data-habit-category-choice>
          <Chip pressed={!form.category} onClick={() => set({ category: '' })}>
            {t('No category')}
          </Chip>
          {categories.map((c) => (
            <Chip
              key={c.name}
              pressed={form.category === c.name}
              onClick={() => set({ category: form.category === c.name ? '' : c.name })}
            >
              {c.icon && <span aria-hidden="true">{c.icon}</span>}
              {categoryLabel(c.name)}
            </Chip>
          ))}
          {!adding && view.categories.length < CATEGORY_LIMIT && (
            <Chip pressed={false} onClick={() => setAdding(true)} className="border-dashed">
              <Plus className="size-3" aria-hidden="true" />
              {t('New category')}
            </Chip>
          )}
        </div>
        {adding && (
          <div className="flex items-center gap-1">
            <Input
              value={newIcon}
              maxLength={8}
              placeholder="🙂"
              aria-label={t('Category emoji')}
              className="h-7 w-10 px-1 text-center text-xs"
              onChange={(event) => setNewIcon(event.target.value)}
            />
            <Input
              autoFocus
              value={newName}
              maxLength={40}
              placeholder={t('New category')}
              aria-label={t('New category')}
              className="h-7 text-xs"
              onChange={(event) => setNewName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addCategory();
                }
                if (event.key === 'Escape') {
                  event.stopPropagation();
                  setAdding(false);
                }
              }}
            />
            <Button type="button" size="xs" className="h-7 px-2 text-xs" onClick={addCategory}>
              {t('Add')}
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label={t('Cancel')}
              onClick={() => setAdding(false)}
            >
              <X />
            </Button>
          </div>
        )}
      </div>
      <div className={label}>
        {t('Part of the day')}
        <div className="grid grid-cols-2 gap-1" role="group" aria-label={t('Part of the day')}>
          <Chip
            className="h-6 w-full"
            pressed={!form.timeOfDay.length}
            onClick={() => set({ timeOfDay: [] })}
          >
            <Clock className="size-3" aria-hidden="true" />
            {t('Any time')}
          </Chip>
          {DAY_PARTS.map((part) => {
            const Icon = PART_ICON[part];
            const on = form.timeOfDay.includes(part);
            return (
              <Chip
                key={part}
                className="h-6 w-full"
                pressed={on}
                onClick={() =>
                  set({
                    timeOfDay: on
                      ? form.timeOfDay.filter((p) => p !== part)
                      : [...form.timeOfDay, part],
                  })
                }
              >
                <Icon className="size-3" aria-hidden="true" />
                {partName(part)}
              </Chip>
            );
          })}
        </div>
      </div>
      <label className={label}>
        {t('Remind me at')}
        <div className="flex items-center gap-1">
          <Input
            type="time"
            value={form.remindAt}
            aria-label={t('Remind me at')}
            className={unset(form.remindAt)}
            onChange={(event) => set({ remindAt: event.target.value })}
          />
          {form.remindAt && (
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label={t('No reminder')}
              onClick={() => set({ remindAt: '' })}
            >
              <X />
            </Button>
          )}
        </div>
        {form.remindAt && (
          <span className="block text-[10px] font-normal" data-habit-next-reminder>
            {nextRing
              ? t('On the days of the schedule. Next: {0}', [
                  `${nextRing === today ? t('Today') : nextRing === addDays(today, 1) ? t('Tomorrow') : dateLabel(nextRing, now)} · ${form.remindAt}`,
                ])
              : t('No days left in this schedule.')}
          </span>
        )}
      </label>
      {form.remindAt && (
        <label className={label}>
          {t('Reminder text')}
          <Input
            value={form.remindText}
            maxLength={200}
            placeholder={t('Did you do it today?')}
            aria-label={t('Reminder text')}
            onChange={(event) => set({ remindText: event.target.value })}
          />
        </label>
      )}
      {appearance}
      <button
        type="button"
        aria-expanded={more}
        className="flex h-7 w-full items-center gap-1 border-t border-border pt-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
        onClick={() => setMore(!more)}
      >
        {t('More options')}
        <ChevronDown
          className={cn('ml-auto size-3.5 transition-transform', more && 'rotate-180')}
          aria-hidden="true"
        />
      </button>
      {more && (
        <div className="space-y-2.5" data-habit-more>
          {extra}
          <div className="flex gap-2">
            <label className={cn(label, 'min-w-0 flex-1')}>
              {t('Start date')}
              <Input
                type="date"
                value={form.start}
                className={unset(form.start)}
                aria-label={t('Start date')}
                onChange={(event) => set({ start: event.target.value })}
              />
            </label>
            <label className={cn(label, 'min-w-0 flex-1')}>
              {t('End date')}
              <Input
                type="date"
                value={form.end}
                className={unset(form.end)}
                min={form.start || undefined}
                aria-label={t('End date')}
                onChange={(event) => set({ end: event.target.value })}
              />
            </label>
          </div>
          <div className={label}>
            {t('Numbers in the info bar')}
            <div className="flex flex-wrap gap-1" data-habit-bar-choice>
              {HABIT_BAR.map((item) => {
                const on = form.bar.includes(item);
                return (
                  <Chip
                    key={item}
                    pressed={on}
                    onClick={() =>
                      set({ bar: on ? form.bar.filter((b) => b !== item) : [...form.bar, item] })
                    }
                  >
                    {on && <Check className="size-3" aria-hidden="true" />}
                    {barName(item)}
                  </Chip>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
