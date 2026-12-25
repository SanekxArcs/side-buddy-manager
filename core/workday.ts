import { z } from 'zod';
import { addDays, dayDate, dayKey, timeOn } from './tasks';

/**
 * The work day: a manual timer beside the automatic tracker. A day is started and ended by
 * hand, lunch and breaks are taken out of it, and what is left is the time worked. Nothing
 * here counts in memory: every figure is derived from stored timestamps, because the
 * background worker sleeps between events.
 */
export const WORKDAY_KEY = 'sideBuddyWorkday';
export const WORKDAY_SETTINGS_KEY = 'sideBuddyWorkdaySettings';
const MINUTE = 60000;
const MAX_DAYS = 4000;

// ---------- settings ----------

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const minutes = (fallback: number, max = 1440) =>
  z.number().int().min(1).max(max).catch(fallback).default(fallback);
const flag = (fallback: boolean) => z.boolean().catch(fallback).default(fallback);

export const SOUND_KINDS = ['off', 'soft', 'bell', 'pop'] as const;
export type SoundKind = (typeof SOUND_KINDS)[number];

export const workdaySettingsSchema = z.object({
  /** The feature switch; off by default. With it off nothing is scheduled or shown. */
  enabled: flag(false),
  /** Working weekdays, 0 Sunday … 6 Saturday, as Date#getDay counts them. */
  days: z.array(z.number().int().min(0).max(6)).max(7).catch([1, 2, 3, 4, 5]).default([1, 2, 3, 4, 5]),
  startTime: time.catch('09:00').default('09:00'),
  endTime: time.catch('17:00').default('17:00'),
  startReminder: flag(true),
  endReminder: flag(true),
  lunch: z
    .object({
      enabled: flag(true),
      /** 'clock': at a time of day; 'worked': after so many minutes of work. */
      mode: z.enum(['clock', 'worked']).catch('worked').default('worked'),
      time: time.catch('13:00').default('13:00'),
      afterMinutes: minutes(240),
      minutes: minutes(30, 240),
    })
    .default({}),
  breaks: z
    .object({
      enabled: flag(true),
      everyMinutes: minutes(55),
      minutes: minutes(5, 120),
      dailyMinutes: minutes(45, 480),
      /** Starts the break by itself when it comes due. */
      autoStart: flag(false),
    })
    .default({}),
  idle: z.object({ enabled: flag(true), minutes: minutes(10, 240) }).default({}),
  sound: z
    .object({
      kind: z.enum(SOUND_KINDS).catch('soft').default('soft'),
      volume: z.number().min(0).max(1).catch(0.7).default(0.7),
    })
    .default({}),
});
export type WorkdaySettings = z.infer<typeof workdaySettingsSchema>;
export const readWorkdaySettings = (raw: unknown): WorkdaySettings => {
  const parsed = workdaySettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : workdaySettingsSchema.parse({});
};

const minuteOf = (value: string) => {
  const [h, m] = value.split(':').map(Number);
  return h! * 60 + m!;
};
/** The scheduled length of a day in minutes; a finish before the start means the next morning. */
export function scheduledMinutes(settings: WorkdaySettings) {
  const start = minuteOf(settings.startTime);
  const end = minuteOf(settings.endTime);
  return end > start ? end - start : end + 1440 - start;
}

// ---------- store ----------

const span = z.object({ start: z.number(), end: z.number().optional() });
export type Span = z.infer<typeof span>;
export const REST_TYPES = ['lunch', 'break'] as const;
export type RestType = (typeof REST_TYPES)[number];
const restSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(REST_TYPES),
  /** Planned length in minutes; 0 means "skipped today". */
  planned: z.number().int().min(0).max(1440),
  intervals: z.array(span).max(200),
  done: z.boolean(),
  /** The alarm that rings when the planned time is over was silenced. */
  muted: z.boolean().optional(),
});
export type Rest = z.infer<typeof restSchema>;
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const daySchema = z.object({
  day,
  /** A day may be ended and continued: each stretch is a session. Only the last may be open. */
  sessions: z.array(span).min(1).max(50),
  rests: z.array(restSchema).max(200),
  /** The schedule as it was when the day began, in minutes; later setting changes leave it. */
  plan: z.object({ work: z.number(), lunch: z.number(), breaks: z.number() }),
  /** Overtime of this day already taken back, in milliseconds. */
  redeemed: z.number().min(0).optional(),
  /** Hours per project name for the day, kept after the tracker forgets its intervals. */
  projects: z.record(z.string().max(500), z.number().min(0)).optional(),
  /** The day's times changed after `projects` was counted: the next rollup counts it again. */
  projectsStale: z.boolean().optional(),
});
export type WorkDay = z.infer<typeof daySchema>;
export const DAY_MARKS = ['vacation', 'sick', 'holiday', 'off'] as const;
export type DayMark = (typeof DAY_MARKS)[number];
export const workdayStoreSchema = z.object({
  version: z.literal(1),
  days: z.record(day, daySchema),
  /** Days that are not working days: no reminder to start, shown in the calendar. */
  marks: z.record(day, z.enum(DAY_MARKS)),
  /** Reminders already shown on `day`, so none repeats after the worker restarts. */
  shown: z.object({ day, keys: z.array(z.string().max(80)).max(500) }).optional(),
});
export type WorkdayStore = z.infer<typeof workdayStoreSchema>;
export const emptyWorkdayStore = (): WorkdayStore => ({ version: 1, days: {}, marks: {} });
export const parseWorkdayStore = (raw: unknown): WorkdayStore => {
  const parsed = workdayStoreSchema.safeParse(raw);
  return parsed.success ? parsed.data : emptyWorkdayStore();
};

// ---------- reading a day ----------

type Range = [number, number];
const dayEnd = (key: string) => dayDate(addDays(key, 1)).getTime();
const closed = (spans: Span[], now: number): Range[] =>
  spans.map((s): Range => [s.start, Math.min(s.end ?? now, now)]).filter(([a, b]) => b > a);
const total = (ranges: Range[]) => ranges.reduce((sum, [a, b]) => sum + b - a, 0);
/** `ranges` without the parts covered by `cuts`. */
function subtract(ranges: Range[], cuts: Range[]): Range[] {
  let left = ranges;
  for (const [from, to] of cuts)
    left = left.flatMap(([a, b]): Range[] =>
      to <= a || from >= b
        ? [[a, b]]
        : [
            ...(from > a ? [[a, from] as Range] : []),
            ...(to < b ? [[to, b] as Range] : []),
          ],
    );
  return left;
}
const clip = (ranges: Range[], from: number, to = Infinity): Range[] =>
  ranges
    .map(([a, b]): Range => [Math.max(a, from), Math.min(b, to)])
    .filter(([a, b]) => b > a);

export const openSession = (d: WorkDay | undefined) =>
  d && d.sessions[d.sessions.length - 1]!.end === undefined ? d.sessions[d.sessions.length - 1] : undefined;
export const isOpen = (d: WorkDay | undefined) => !!openSession(d);
export const dayStart = (d: WorkDay) => d.sessions[0]!.start;
/** When the day ended, or undefined while it runs. */
export const dayEnded = (d: WorkDay) => d.sessions[d.sessions.length - 1]!.end;
/** The rest in progress or paused, if any. */
export const activeRest = (d: WorkDay | undefined) =>
  d?.rests.find((r) => !r.done && r.planned > 0);
export const restRunning = (r: Rest | undefined) =>
  !!r && !r.done && r.intervals[r.intervals.length - 1]?.end === undefined && r.intervals.length > 0;
export const restElapsed = (r: Rest, now: number) => total(closed(r.intervals, now));
export const restRemaining = (r: Rest, now: number) =>
  Math.max(0, r.planned * MINUTE - restElapsed(r, now));
const restRanges = (d: WorkDay, now: number, type?: RestType) =>
  closed(
    d.rests.filter((r) => !type || r.type === type).flatMap((r) => r.intervals),
    now,
  );
/** The stretches actually worked: the sessions without lunch and breaks. */
export const workRanges = (d: WorkDay, now: number): Range[] =>
  subtract(closed(d.sessions, now), restRanges(d, now));
export const workedMs = (d: WorkDay, now: number) => total(workRanges(d, now));
export const restUsedMs = (d: WorkDay, type: RestType, now: number) => total(restRanges(d, now, type));
/** What is left of the day's lunch or break allowance. */
export const restLeftMs = (d: WorkDay, type: RestType, now: number) =>
  Math.max(0, (type === 'lunch' ? d.plan.lunch : d.plan.breaks) * MINUTE - restUsedMs(d, type, now));

/**
 * The planned finish: the first start plus the scheduled length, moved later by lunch above
 * its allowance and by every gap between sessions that began before that finish (the day was
 * off then). A gap after the planned finish changes nothing.
 */
export function plannedEnd(d: WorkDay, now: number) {
  const until = dayEnded(d) ?? now;
  let end =
    dayStart(d) +
    d.plan.work * MINUTE +
    Math.max(0, restUsedMs(d, 'lunch', until) - d.plan.lunch * MINUTE);
  for (let i = 1; i < d.sessions.length; i++) {
    const gap = d.sessions[i - 1]!.end ?? d.sessions[i]!.start;
    if (gap < end) end += Math.max(0, d.sessions[i]!.start - gap);
  }
  return end;
}
/** Work done after the planned finish. A break or an empty gap there is not overtime. */
export const overtimeMs = (d: WorkDay, now: number) =>
  total(clip(workRanges(d, now), plannedEnd(d, now)));
/** Overtime of a finished day not taken back yet. Under a minute is nothing. */
export function overtimeLeftMs(d: WorkDay, now: number) {
  if (isOpen(d)) return 0;
  const left = overtimeMs(d, now) - (d.redeemed ?? 0);
  return left >= MINUTE ? left : 0;
}
/** All overtime waiting to be taken back. */
export const overtimeBalanceMs = (store: WorkdayStore, now: number) =>
  Object.values(store.days).reduce((sum, d) => sum + overtimeLeftMs(d, now), 0);

/** When the current stretch of work began: the session start or the end of the last rest. */
export function streakStart(d: WorkDay) {
  const ends = d.rests
    .filter((r) => r.done && r.planned > 0)
    .flatMap((r) => r.intervals)
    .map((i) => i.end ?? 0);
  return Math.max(d.sessions[d.sessions.length - 1]!.start, ...ends);
}
export const workSinceRest = (d: WorkDay, now: number) =>
  total(clip(workRanges(d, now), streakStart(d)));
/** Time until a break comes due, or undefined when breaks are off or used up. */
export function breakInMs(settings: WorkdaySettings, d: WorkDay | undefined, now: number) {
  if (!d || !isOpen(d) || activeRest(d) || !settings.breaks.enabled) return undefined;
  if (skipped(d, 'break') || restLeftMs(d, 'break', now) <= 0) return undefined;
  return Math.max(0, settings.breaks.everyMinutes * MINUTE - workSinceRest(d, now));
}
const skipped = (d: WorkDay, type: RestType) =>
  d.rests.some((r) => r.type === type && r.planned === 0);

/** Which rests are due now. Nothing is due while one runs or the day is closed. */
export function dueRests(settings: WorkdaySettings, d: WorkDay | undefined, now: number): RestType[] {
  if (!d || !isOpen(d) || activeRest(d)) return [];
  const due: RestType[] = [];
  const hadLunch = d.rests.some((r) => r.type === 'lunch');
  if (
    settings.lunch.enabled &&
    !hadLunch &&
    (settings.lunch.mode === 'clock'
      ? now >= timeOn(d.day, settings.lunch.time)
      : workedMs(d, now) >= settings.lunch.afterMinutes * MINUTE)
  )
    due.push('lunch');
  if (breakInMs(settings, d, now) === 0) due.push('break');
  return due;
}

// ---------- reminders ----------

export type WorkdayReminder =
  | { kind: 'start'; key: string }
  | { kind: 'end'; key: string }
  | { kind: 'lunch'; key: string }
  | { kind: 'break'; key: string }
  | { kind: 'restDone'; key: string; rest: Rest; first: boolean };

/** Reminders that have come due and were not shown yet (a finished rest keeps ringing). */
export function dueReminders(
  settings: WorkdaySettings,
  store: WorkdayStore,
  now: number,
): WorkdayReminder[] {
  if (!settings.enabled) return [];
  const today = dayKey(now);
  const seen = new Set(store.shown?.day === today ? store.shown.keys : []);
  const d = store.days[today];
  const out: WorkdayReminder[] = [];
  const add = (r: WorkdayReminder) => {
    if (!seen.has(r.key)) out.push(r);
  };
  if (
    !d &&
    settings.startReminder &&
    !store.marks[today] &&
    settings.days.includes(new Date(now).getDay()) &&
    now >= timeOn(today, settings.startTime) &&
    now < timeOn(today, settings.startTime) + scheduledMinutes(settings) * MINUTE
  )
    add({ kind: 'start', key: 'start' });
  if (!d || !isOpen(d)) return out;
  const rest = activeRest(d);
  if (rest && restRunning(rest) && restRemaining(rest, now) === 0) {
    const key = 'rest:' + rest.id;
    if (!rest.muted) out.push({ kind: 'restDone', key, rest, first: !seen.has(key) });
    return out;
  }
  if (settings.endReminder && !rest && now >= plannedEnd(d, now))
    add({ kind: 'end', key: 'end:' + d.sessions.length });
  for (const type of dueRests(settings, d, now))
    add(
      type === 'lunch'
        ? // Lunch comes back every twenty minutes until it is taken or skipped.
          { kind: 'lunch', key: 'lunch:' + Math.floor(now / (20 * MINUTE)) }
        : { kind: 'break', key: 'break:' + streakStart(d) },
    );
  return out;
}

// ---------- commands ----------

export const workdayCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('workdayStart') }),
  z.object({ type: z.literal('workdayEnd') }),
  /** Forgets today entirely. */
  z.object({ type: z.literal('workdayReset') }),
  /** Moves the start of the running session. */
  z.object({ type: z.literal('workdayEditStart'), at: z.number() }),
  /** Rewrites a finished day: one stretch from `start` to `end` with `lunch` minutes inside. */
  z.object({
    type: z.literal('workdaySetDay'),
    day,
    start: z.number(),
    end: z.number(),
    lunch: z.number().int().min(0).max(1440),
  }),
  z.object({ type: z.literal('workdayDeleteDay'), day }),
  z.object({ type: z.literal('workdayRestStart'), rest: z.enum(REST_TYPES) }),
  /** Back to work for a moment; the rest keeps what is left of its time. */
  z.object({ type: z.literal('workdayRestPause') }),
  z.object({ type: z.literal('workdayRestFinish') }),
  z.object({ type: z.literal('workdayRestSkip'), rest: z.enum(REST_TYPES) }),
  z.object({ type: z.literal('workdayRestMute'), muted: z.boolean() }),
  /** Time away from the computer: cut out of the day, or counted as a break. */
  z.object({
    type: z.literal('workdayAway'),
    from: z.number(),
    to: z.number(),
    as: z.enum(['off', 'break']),
  }),
  /** Takes back so much overtime, oldest days first. */
  z.object({ type: z.literal('workdayRedeem'), ms: z.number().positive() }),
  /** Takes back a whole day's overtime, or puts it back. */
  z.object({ type: z.literal('workdayRedeemDay'), day, redeemed: z.boolean() }),
  z.object({ type: z.literal('workdayMark'), day, mark: z.enum(DAY_MARKS).nullable() }),
  z.object({ type: z.literal('workdayShown'), keys: z.array(z.string().max(80)).max(50) }),
  z.object({
    type: z.literal('workdayProjects'),
    day,
    projects: z.record(z.string().max(500), z.number().min(0)),
  }),
]);
export type WorkdayCommand = z.input<typeof workdayCommandSchema>;
export const isWorkdayCommand = (type: string) => type.startsWith('workday');

const closeSpans = (spans: Span[], at: number): Span[] =>
  spans.map((s) => (s.end === undefined ? { ...s, end: Math.max(s.start, at) } : s));
const finishDay = (d: WorkDay, at: number): WorkDay => ({
  ...d,
  sessions: closeSpans(d.sessions, at),
  rests: d.rests.map((r) => (r.done ? r : { ...r, done: true, intervals: closeSpans(r.intervals, at) })),
});
/** A day left running past midnight ends at that midnight, not at the moment it is noticed. */
export function normalizeWorkday(store: WorkdayStore, now: number): WorkdayStore {
  const today = dayKey(now);
  const stale = Object.values(store.days).filter((d) => d.day < today && isOpen(d));
  if (!stale.length) return store;
  const days = { ...store.days };
  for (const d of stale)
    days[d.day] = {
      ...finishDay(d, dayEnd(d.day)),
      ...(d.projects ? { projectsStale: true } : {}),
    };
  return { ...store, days };
}

const id = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
const putDay = (store: WorkdayStore, d: WorkDay): WorkdayStore => ({
  ...store,
  days: { ...store.days, [d.day]: d },
});
const withoutDay = (store: WorkdayStore, key: string): WorkdayStore => {
  const days = { ...store.days };
  delete days[key];
  return { ...store, days };
};
const fail = (message: string): never => {
  throw Error(message);
};

/** The store after a command. Pure: the same store, settings, command and time give the same result. */
export function applyWorkdayCommand(
  before: WorkdayStore,
  settings: WorkdaySettings,
  raw: WorkdayCommand,
  now: number,
): WorkdayStore {
  const command = workdayCommandSchema.parse(raw);
  const store = normalizeWorkday(before, now);
  const today = dayKey(now);
  const d = store.days[today];
  const running = () => (d && isOpen(d) ? d : fail('Start the work day first.'));
  switch (command.type) {
    case 'workdayStart': {
      if (d && isOpen(d)) return store;
      if (!d && Object.keys(store.days).length >= MAX_DAYS) fail('Too many days are stored.');
      return putDay(
        store,
        d
          ? { ...d, sessions: [...d.sessions, { start: now }] }
          : {
              day: today,
              sessions: [{ start: now }],
              rests: [],
              plan: {
                work: scheduledMinutes(settings),
                lunch: settings.lunch.minutes,
                breaks: settings.breaks.dailyMinutes,
              },
            },
      );
    }
    case 'workdayEnd':
      return d && isOpen(d) ? putDay(store, finishDay(d, now)) : store;
    case 'workdayReset':
      return d ? withoutDay(store, today) : store;
    case 'workdayEditStart': {
      const day = running();
      const index = day.sessions.length - 1;
      const earliest = Math.max(dayDate(today).getTime(), day.sessions[index - 1]?.end ?? 0);
      const firstRest = Math.min(
        now,
        ...day.rests.flatMap((r) => r.intervals).filter((i) => i.start >= day.sessions[index]!.start).map((i) => i.start),
      );
      if (command.at < earliest || command.at > firstRest)
        fail('The start must be today, before now and before the first break.');
      const sessions = [...day.sessions];
      sessions[index] = { start: command.at };
      return putDay(store, { ...day, sessions });
    }
    case 'workdaySetDay': {
      const from = dayDate(command.day).getTime();
      if (command.day >= today && isOpen(d)) fail('Finish the day before editing it.');
      if (command.start < from || command.end > Math.min(dayEnd(command.day), now) || command.end <= command.start)
        fail('The times must be inside that day, the end after the start.');
      const length = command.end - command.start;
      const lunch = Math.min(command.lunch * MINUTE, length);
      const old = store.days[command.day];
      // Lunch sits in the middle: where it was does not change any figure.
      const lunchStart = command.start + Math.floor((length - lunch) / 2);
      return putDay(store, {
        day: command.day,
        sessions: [{ start: command.start, end: command.end }],
        rests: lunch
          ? [
              {
                id: id(),
                type: 'lunch',
                planned: command.lunch,
                intervals: [{ start: lunchStart, end: lunchStart + lunch }],
                done: true,
              },
            ]
          : [],
        plan: old?.plan ?? {
          work: scheduledMinutes(settings),
          lunch: settings.lunch.minutes,
          breaks: settings.breaks.dailyMinutes,
        },
        redeemed: old?.redeemed,
        projects: old?.projects,
        projectsStale: old?.projects ? true : undefined,
      });
    }
    case 'workdayDeleteDay':
      return store.days[command.day] ? withoutDay(store, command.day) : store;
    case 'workdayRestStart': {
      const day = running();
      const current = activeRest(day);
      if (current && restRunning(current)) return store;
      // A paused rest of the same kind goes on; another kind ends it.
      if (current && current.type === command.rest)
        return putDay(store, {
          ...day,
          rests: day.rests.map((r) =>
            r === current ? { ...r, intervals: [...r.intervals, { start: now }] } : r,
          ),
        });
      const left = Math.ceil(restLeftMs(day, command.rest, now) / MINUTE);
      const usual = command.rest === 'lunch' ? settings.lunch.minutes : settings.breaks.minutes;
      const planned =
        left <= 0 ? usual : command.rest === 'lunch' ? left : Math.min(left, usual);
      return putDay(store, {
        ...day,
        rests: [
          // A skip no longer stands once the rest is taken after all.
          ...day.rests
            .filter((r) => !(r.type === command.rest && r.planned === 0))
            .map((r) => (r === current ? { ...r, done: true } : r)),
          { id: id(), type: command.rest, planned, intervals: [{ start: now }], done: false },
        ],
      });
    }
    case 'workdayRestPause':
    case 'workdayRestFinish': {
      const current = activeRest(d);
      if (!d || !current) return store;
      const done = command.type === 'workdayRestFinish';
      if (!done && !restRunning(current)) return store;
      return putDay(store, {
        ...d,
        rests: d.rests.map((r) =>
          r === current ? { ...r, done, intervals: closeSpans(r.intervals, now) } : r,
        ),
      });
    }
    case 'workdayRestSkip': {
      const day = running();
      if (day.rests.some((r) => r.type === command.rest && r.planned === 0)) return store;
      return putDay(store, {
        ...day,
        rests: [...day.rests, { id: id(), type: command.rest, planned: 0, intervals: [], done: true }],
      });
    }
    case 'workdayRestMute': {
      const current = activeRest(d);
      if (!d || !current) return store;
      return putDay(store, {
        ...d,
        rests: d.rests.map((r) => (r === current ? { ...r, muted: command.muted } : r)),
      });
    }
    case 'workdayAway': {
      const day = running();
      const session = day.sessions[day.sessions.length - 1]!;
      const from = Math.max(command.from, session.start);
      const to = Math.min(command.to, now);
      if (to - from < MINUTE || activeRest(day)) return store;
      // Away time already inside a rest stays what it was.
      const free = subtract([[from, to]], restRanges(day, now));
      if (!free.length) return store;
      if (command.as === 'break')
        return putDay(store, {
          ...day,
          rests: [
            ...day.rests,
            ...free.map(([a, b]) => ({
              id: id(),
              type: 'break' as const,
              planned: Math.max(1, Math.round((b - a) / MINUTE)),
              intervals: [{ start: a, end: b }],
              done: true,
            })),
          ],
        });
      // Off the clock: the session stops when the user left and a new one starts on return.
      return putDay(store, {
        ...day,
        sessions: [
          ...day.sessions.slice(0, -1),
          ...(from > session.start ? [{ start: session.start, end: from }] : []),
          { start: to },
        ],
      });
    }
    case 'workdayRedeem': {
      let left = command.ms;
      const days = { ...store.days };
      for (const key of Object.keys(days).sort()) {
        if (left < 1) break;
        const open = overtimeLeftMs(days[key]!, now);
        if (!open) continue;
        const take = Math.min(open, left);
        // Taking all but seconds clears the day, so it stops glowing in the calendar.
        const all = open - take < MINUTE;
        days[key] = {
          ...days[key]!,
          redeemed: all ? overtimeMs(days[key]!, now) : (days[key]!.redeemed ?? 0) + take,
        };
        left -= take;
      }
      return { ...store, days };
    }
    case 'workdayRedeemDay': {
      const target = store.days[command.day];
      if (!target || isOpen(target)) return store;
      return putDay(store, {
        ...target,
        redeemed: command.redeemed ? overtimeMs(target, now) : undefined,
      });
    }
    case 'workdayMark': {
      const marks = { ...store.marks };
      if (command.mark) marks[command.day] = command.mark;
      else delete marks[command.day];
      return { ...store, marks };
    }
    case 'workdayShown': {
      const keys = store.shown?.day === today ? store.shown.keys : [];
      return {
        ...store,
        shown: { day: today, keys: [...new Set([...keys, ...command.keys])].slice(-500) },
      };
    }
    case 'workdayProjects': {
      const target = store.days[command.day];
      return target
        ? putDay(store, { ...target, projects: command.projects, projectsStale: undefined })
        : store;
    }
  }
}

// ---------- history ----------

export type DaySummary = {
  day: string;
  mark?: DayMark;
  start?: number;
  end?: number;
  open: boolean;
  workedMs: number;
  lunchMs: number;
  breakMs: number;
  overtimeMs: number;
  /** Overtime not taken back yet; such days glow in the calendar. */
  overtimeLeftMs: number;
  projects?: Record<string, number>;
};
export function summarizeDay(store: WorkdayStore, key: string, now: number): DaySummary {
  const d = store.days[key];
  const mark = store.marks[key];
  if (!d)
    return { day: key, mark, open: false, workedMs: 0, lunchMs: 0, breakMs: 0, overtimeMs: 0, overtimeLeftMs: 0 };
  return {
    day: key,
    mark,
    start: dayStart(d),
    end: dayEnded(d),
    open: isOpen(d),
    workedMs: workedMs(d, now),
    lunchMs: restUsedMs(d, 'lunch', now),
    breakMs: restUsedMs(d, 'break', now),
    overtimeMs: overtimeMs(d, now),
    overtimeLeftMs: overtimeLeftMs(d, now),
    projects: d.projects,
  };
}
/** Every day from `from` to `to`, both included. */
export function summarizeRange(store: WorkdayStore, from: string, to: string, now: number) {
  const out: DaySummary[] = [];
  for (let key = from; key <= to && out.length < 800; key = addDays(key, 1))
    out.push(summarizeDay(store, key, now));
  return out;
}
/** Hours per project over a list of days, largest first. */
export function projectTotals(days: DaySummary[]) {
  const totals = new Map<string, number>();
  for (const d of days)
    for (const [name, ms] of Object.entries(d.projects ?? {}))
      totals.set(name, (totals.get(name) ?? 0) + ms);
  return [...totals].map(([name, ms]) => ({ name, ms })).sort((a, b) => b.ms - a.ms);
}

// ---------- project hours ----------

/** The name hours are kept under when the work was not in a tracked page. */
export const OUTSIDE = '';
/** A stretch the tracker recorded; `chosen` when the user had picked the project by hand. */
export type TrackedSpan = { start: number; end: number; name: string; chosen: boolean };
/**
 * A day's hours per project: tracked pages that fall inside the worked time count for their
 * project, and work the tracker did not see (another app, a call) follows the project chosen
 * by hand just before it, or is kept as work outside the browser.
 */
export function projectHours(d: WorkDay, tracked: TrackedSpan[], now: number) {
  const hours: Record<string, number> = {};
  const add = (name: string, ms: number) => {
    if (ms > 0) hours[name] = (hours[name] ?? 0) + ms;
  };
  const rows = [...tracked].sort((a, b) => a.start - b.start);
  for (const [from, to] of workRanges(d, now)) {
    let cursor = from;
    let carry = OUTSIDE;
    for (const row of rows) {
      const start = Math.max(row.start, cursor);
      const end = Math.min(row.end, to);
      if (row.end <= from) {
        // Chosen before this stretch began (before lunch, say): it still holds after it.
        carry = row.chosen ? row.name : OUTSIDE;
        continue;
      }
      if (end <= start) continue;
      add(carry, start - cursor);
      add(row.name, end - start);
      carry = row.chosen ? row.name : OUTSIDE;
      cursor = end;
    }
    add(carry, to - cursor);
  }
  return hours;
}
