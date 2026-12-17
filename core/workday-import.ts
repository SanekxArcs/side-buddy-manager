import { z } from 'zod';
import { addDays, dayDate, dayKey } from './tasks';
import {
  OUTSIDE,
  overtimeMs,
  readWorkdaySettings,
  type Rest,
  type Span,
  type WorkDay,
  type WorkdaySettings,
  type WorkdayStore,
} from './workday';

/**
 * Reads a backup file of the Work Buddy desktop app (Settings → Backup, `.workbuddy.json`)
 * into work days: the days with their lunch and breaks, overtime already taken back, hours
 * per project and the schedule. Its tasks themselves are not kept, only what they add up to.
 */
const interval = z.object({ startedAt: z.number(), endedAt: z.number().nullable() });
const minutes = z.number().nullish();
const fileSchema = z.object({
  schemaVersion: z.literal(1),
  settings: z
    .object({
      workday: z
        .object({
          startTime: z.string(),
          endTime: z.string(),
          startReminder: z.boolean(),
          endReminder: z.boolean(),
          days: z.array(z.number()),
        })
        .partial(),
      breaks: z
        .object({
          enabled: z.boolean(),
          everyMinutes: z.number(),
          durationMinutes: z.number(),
          dailyMinutes: z.number(),
        })
        .partial(),
      lunch: z
        .object({
          enabled: z.boolean(),
          mode: z.string(),
          time: z.string(),
          afterMinutes: z.number(),
          durationMinutes: z.number(),
        })
        .partial(),
      idle: z.object({ enabled: z.boolean(), thresholdMinutes: z.number() }).partial(),
      pomodoro: z.object({ enabled: z.boolean(), autoStartBreak: z.boolean() }).partial(),
    })
    .partial()
    .catch({}),
  projects: z.array(z.object({ id: z.string(), name: z.string() })).catch([]),
  tasks: z
    .array(z.object({ projectId: z.string().nullable().catch(null), intervals: z.array(interval) }))
    .catch([]),
  workdays: z.array(
    z.object({
      startedAt: z.number(),
      endedAt: z.number().nullable(),
      scheduledMinutes: minutes,
      lunchMinutes: minutes,
      breakMinutes: minutes,
    }),
  ),
  rests: z
    .array(
      z.object({
        id: z.string(),
        type: z.enum(['lunch', 'break']),
        plannedMinutes: z.number(),
        intervals: z.array(interval),
      }),
    )
    .catch([]),
  overtimeRedeemedDates: z.array(z.string()).catch([]),
});

type Range = [number, number];
const MINUTE = 60000;
const merge = (ranges: Range[]): Range[] => {
  const out: Range[] = [];
  for (const [a, b] of [...ranges].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
};
const cut = (ranges: Range[], holes: Range[]): Range[] => {
  let left = ranges;
  for (const [from, to] of holes)
    left = left.flatMap(([a, b]): Range[] =>
      to <= a || from >= b
        ? [[a, b]]
        : [...(from > a ? [[a, from] as Range] : []), ...(to < b ? [[to, b] as Range] : [])],
    );
  return left;
};

export type WorkBuddyImport = {
  store: WorkdayStore;
  settings: WorkdaySettings;
  /** Days added; days already in the store are kept as they are. */
  added: number;
  skipped: number;
};

export function importWorkBuddy(
  raw: unknown,
  current: WorkdayStore,
  settings: WorkdaySettings,
  now: number,
): WorkBuddyImport {
  const parsed = fileSchema.safeParse(raw);
  if (!parsed.success) throw Error('This is not a Work Buddy backup file.');
  const file = parsed.data;
  const today = dayKey(now);
  const within = (key: string, from: number, to: number | null): Range => {
    const start = dayDate(key).getTime();
    const end = Math.min(dayDate(addDays(key, 1)).getTime(), now);
    return [Math.max(from, start), Math.min(to ?? end, end)];
  };
  const nextSettings = readWorkdaySettings({
    ...settings,
    ...(file.settings.workday?.startTime && { startTime: file.settings.workday.startTime }),
    ...(file.settings.workday?.endTime && { endTime: file.settings.workday.endTime }),
    ...(file.settings.workday?.days && { days: file.settings.workday.days }),
    ...(file.settings.workday?.startReminder !== undefined && {
      startReminder: file.settings.workday.startReminder,
    }),
    ...(file.settings.workday?.endReminder !== undefined && {
      endReminder: file.settings.workday.endReminder,
    }),
    lunch: {
      ...settings.lunch,
      ...(file.settings.lunch?.enabled !== undefined && { enabled: file.settings.lunch.enabled }),
      ...(file.settings.lunch?.mode && { mode: file.settings.lunch.mode }),
      ...(file.settings.lunch?.time && { time: file.settings.lunch.time }),
      ...(file.settings.lunch?.afterMinutes && { afterMinutes: file.settings.lunch.afterMinutes }),
      ...(file.settings.lunch?.durationMinutes && { minutes: file.settings.lunch.durationMinutes }),
    },
    breaks: {
      ...settings.breaks,
      ...(file.settings.breaks?.enabled !== undefined && { enabled: file.settings.breaks.enabled }),
      ...(file.settings.breaks?.everyMinutes && { everyMinutes: file.settings.breaks.everyMinutes }),
      ...(file.settings.breaks?.durationMinutes && { minutes: file.settings.breaks.durationMinutes }),
      ...(file.settings.breaks?.dailyMinutes && { dailyMinutes: file.settings.breaks.dailyMinutes }),
      ...(file.settings.pomodoro?.enabled !== undefined && {
        autoStart: file.settings.pomodoro.enabled && file.settings.pomodoro.autoStartBreak !== false,
      }),
    },
    idle: {
      ...settings.idle,
      ...(file.settings.idle?.enabled !== undefined && { enabled: file.settings.idle.enabled }),
      ...(file.settings.idle?.thresholdMinutes && { minutes: file.settings.idle.thresholdMinutes }),
    },
  });
  const fallbackWork = (() => {
    const [sh, sm] = nextSettings.startTime.split(':').map(Number);
    const [eh, em] = nextSettings.endTime.split(':').map(Number);
    const length = eh! * 60 + em! - (sh! * 60 + sm!);
    return length > 0 ? length : length + 1440;
  })();

  const names = new Map(file.projects.map((p) => [p.id, p.name]));
  const byDay = new Map<string, typeof file.workdays>();
  for (const w of file.workdays) {
    const key = dayKey(w.startedAt);
    byDay.set(key, [...(byDay.get(key) ?? []), w]);
  }
  const days = { ...current.days };
  let added = 0;
  let skipped = 0;
  for (const [key, list] of byDay) {
    // A day still running in the old app, or one already kept here, is left alone.
    if (days[key] || (key === today && list.some((w) => w.endedAt === null))) {
      skipped++;
      continue;
    }
    list.sort((a, b) => a.startedAt - b.startedAt);
    const sessions = merge(
      list.map((w) => within(key, w.startedAt, w.endedAt)).filter(([a, b]) => b > a),
    );
    if (!sessions.length) {
      skipped++;
      continue;
    }
    const inDay = ([a, b]: Range) => cut([[a, b]], cut([[a, b]], sessions));
    const rests: Rest[] = [];
    for (const r of file.rests) {
      if (r.plannedMinutes <= 0) continue;
      const intervals = r.intervals
        .filter((i) => dayKey(i.startedAt) === key)
        .flatMap((i) => inDay(within(key, i.startedAt, i.endedAt)))
        .map(([start, end]): Span => ({ start, end }));
      if (intervals.length)
        rests.push({
          id: r.id.slice(0, 64),
          type: r.type,
          planned: Math.min(1440, Math.round(r.plannedMinutes)),
          intervals,
          done: true,
        });
    }
    const resting = merge(rests.flatMap((r) => r.intervals.map((i): Range => [i.start, i.end!])));
    // Work Buddy counted only time on tasks as work. Where a day has tasks, the rest of it
    // becomes breaks so the hours and the overtime stay what they were there.
    const perProject = new Map<string, Range[]>();
    for (const task of file.tasks) {
      const name = (task.projectId && names.get(task.projectId)) || OUTSIDE;
      for (const i of task.intervals) {
        if (i.startedAt >= dayDate(addDays(key, 1)).getTime() || (i.endedAt ?? now) <= dayDate(key).getTime())
          continue;
        const parts = cut(inDay(within(key, i.startedAt, i.endedAt)), resting);
        if (parts.length) perProject.set(name, [...(perProject.get(name) ?? []), ...parts]);
      }
    }
    const worked = merge([...perProject.values()].flat());
    if (worked.length) {
      const idle = cut(cut(sessions, worked), resting).filter(([a, b]) => b - a >= MINUTE);
      idle.forEach(([start, end], index) =>
        rests.push({
          id: `gap-${key}-${index}`,
          type: 'break',
          planned: Math.max(1, Math.round((end - start) / MINUTE)),
          intervals: [{ start, end }],
          done: true,
        }),
      );
    }
    const plan = list.find((w) => typeof w.scheduledMinutes === 'number') ?? list[0]!;
    const day: WorkDay = {
      day: key,
      sessions: sessions.map(([start, end]) => ({ start, end })),
      rests: rests.slice(0, 200),
      plan: {
        work: plan.scheduledMinutes ?? fallbackWork,
        lunch: plan.lunchMinutes ?? nextSettings.lunch.minutes,
        breaks: plan.breakMinutes ?? nextSettings.breaks.dailyMinutes,
      },
    };
    if (perProject.size)
      day.projects = Object.fromEntries(
        [...perProject].map(([name, ranges]) => [
          name.slice(0, 500),
          merge(ranges).reduce((sum, [a, b]) => sum + b - a, 0),
        ]),
      );
    if (file.overtimeRedeemedDates.includes(key)) day.redeemed = overtimeMs(day, now);
    days[key] = day;
    added++;
  }
  return { store: { ...current, days }, settings: nextSettings, added, skipped };
}
