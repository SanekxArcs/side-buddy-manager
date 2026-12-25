import {
  activeRest,
  applyWorkdayCommand,
  dueReminders,
  isOpen,
  normalizeWorkday,
  OUTSIDE,
  projectHours,
  parseWorkdayStore,
  readWorkdaySettings,
  restRemaining,
  restRunning,
  WORKDAY_KEY,
  WORKDAY_SETTINGS_KEY,
  type SoundKind,
  type TrackedSpan,
  type WorkdayCommand,
  type WorkdayReminder,
  type WorkdaySettings,
  type WorkdayStore,
} from './workday';
import { addDays, dayKey } from './tasks';
import { importWorkBuddy } from './workday-import';
import { t } from '../lib/i18n-core';
import { languageReady } from '../lib/worker-language';

/** Wakes the worker every minute while the feature is on, to check what has come due. */
export const WORKDAY_ALARM = 'workday-tick';
/** Rings at the moment a running rest is over, between the minute ticks. */
export const WORKDAY_REST_ALARM = 'workday-rest';
/** Local storage: `{from, to}` of time away from the computer that waits for a decision. */
export const WORKDAY_AWAY_KEY = 'sideBuddyWorkdayAway';
/** Session storage: when the computer went idle or was locked. */
const AWAY_SINCE = 'sideBuddyWorkdayAwaySince';
const NOTE = 'workday:';
const MINUTE = 60000;

export type Away = { from: number; to: number };
export const readAway = (raw: unknown): Away | undefined => {
  const v = raw as Partial<Away> | undefined;
  return v && typeof v.from === 'number' && typeof v.to === 'number' && v.to > v.from
    ? { from: v.from, to: v.to }
    : undefined;
};

type Api = Pick<typeof chrome, 'storage' | 'alarms' | 'permissions'> & {
  notifications?: typeof chrome.notifications;
  idle?: Pick<typeof chrome.idle, 'onStateChanged'>;
};
type Note = { title: string; message: string; buttons: string[] };

const minutesText = (ms: number) => String(Math.max(1, Math.round(ms / MINUTE)));

/**
 * Background side of the work day: the only writer of its store, the owner of the alarms that
 * check for due reminders, and the one that shows them. Elapsed time is never kept here; the
 * store holds timestamps and every reader derives the rest.
 */
export class WorkdayService {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(
    private api: Api = chrome,
    private clock: () => number = Date.now,
    /** Plays a reminder sound; the worker cannot, so the caller hands it to a page. */
    private play: (kind: SoundKind, volume: number) => unknown = () => {},
    /** What the tracker recorded on a day, for the hours per project; undefined when it cannot say. */
    private tracked?: (day: string) => Promise<TrackedSpan[] | undefined>,
  ) {}
  private rolled = 0;
  /**
   * Keeps each day's hours per project in the work day's own store, so they outlive the
   * tracker's retention: today's while the day runs, and the last week's finished days once.
   * A finished day whose times changed since is counted again, however old it is.
   */
  rollup(force = false): Promise<void> {
    return this.serial(async () => {
      const now = this.clock();
      if (!this.tracked || (!force && now - this.rolled < 5 * MINUTE)) return;
      if (!(await this.settings()).enabled) return;
      this.rolled = now;
      let store = await this.read();
      const today = dayKey(now);
      const days = Object.values(store.days).filter(
        (d) =>
          d.day === today || d.projectsStale || (d.day >= addDays(today, -7) && !d.projects),
      );
      for (const d of days) {
        let rows: TrackedSpan[] | undefined;
        try {
          rows = await this.tracked(d.day);
        } catch (e) {
          // One unreadable day must not hold up the others; it is tried again next time.
          console.error('Work day:', e);
        }
        if (!rows) continue;
        // Nothing recorded on a past day that has named projects: the tracker has forgotten it
        // or it was imported, so the split it has is the only one there is.
        const forgotten =
          d.projectsStale &&
          d.day !== today &&
          !rows.length &&
          Object.keys(d.projects ?? {}).some((name) => name !== OUTSIDE);
        const projects = forgotten ? d.projects! : projectHours(d, rows, now);
        if (!d.projectsStale && JSON.stringify(projects) === JSON.stringify(d.projects ?? null))
          continue;
        store = applyWorkdayCommand(
          store,
          await this.settings(),
          { type: 'workdayProjects', day: d.day, projects },
          now,
        );
        await this.write(store);
      }
    });
  }

  async read(): Promise<WorkdayStore> {
    return parseWorkdayStore((await this.api.storage.local.get(WORKDAY_KEY))[WORKDAY_KEY]);
  }
  async settings(): Promise<WorkdaySettings> {
    return readWorkdaySettings(
      (await this.api.storage.local.get(WORKDAY_SETTINGS_KEY))[WORKDAY_SETTINGS_KEY],
    );
  }
  private serial<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work, work);
    this.queue = run.catch(() => {});
    return run;
  }
  private async write(store: WorkdayStore) {
    await this.api.storage.local.set({ [WORKDAY_KEY]: store });
  }
  /** Applies a command, then brings alarms and notifications in line with the new state. */
  command(raw: WorkdayCommand): Promise<WorkdayStore> {
    return this.serial(async () => {
      const settings = await this.settings();
      const now = this.clock();
      const next = applyWorkdayCommand(await this.read(), settings, raw, now);
      await this.write(next);
      if (raw.type === 'workdayAway' || raw.type === 'workdayEnd' || raw.type === 'workdayReset')
        await this.api.storage.local.remove(WORKDAY_AWAY_KEY);
      if (raw.type !== 'workdayShown' && raw.type !== 'workdayProjects') {
        await this.clearStale(next, now);
        await this.schedule(next, settings, now);
      }
      return next;
    }).then((next) => {
      // The finished or edited day gets its final hours per project.
      if (raw.type === 'workdayEnd' || raw.type === 'workdaySetDay')
        void this.rollup(true).catch((e) => console.error('Work day:', e));
      return next;
    });
  }
  /** Adds the days of a Work Buddy backup file and takes over its schedule. */
  importWorkBuddy(file: unknown): Promise<{ added: number; skipped: number }> {
    return this.serial(async () => {
      const now = this.clock();
      const result = importWorkBuddy(file, await this.read(), await this.settings(), now);
      await this.write(result.store);
      await this.api.storage.local.set({ [WORKDAY_SETTINGS_KEY]: result.settings });
      await this.schedule(result.store, result.settings, now);
      return { added: result.added, skipped: result.skipped };
    });
  }
  /** Replaces everything, for a backup restore. */
  replace(store: WorkdayStore): Promise<void> {
    return this.serial(async () => {
      const next = parseWorkdayStore(store);
      await this.write(next);
      await this.schedule(next, await this.settings(), this.clock());
    });
  }
  private async schedule(store: WorkdayStore, settings: WorkdaySettings, now: number) {
    if (!settings.enabled) {
      await this.api.alarms.clear(WORKDAY_ALARM);
      await this.api.alarms.clear(WORKDAY_REST_ALARM);
      return;
    }
    // Kept when present: re-creating a periodic alarm resets its timer.
    if (!(await this.api.alarms.get(WORKDAY_ALARM)))
      await this.api.alarms.create(WORKDAY_ALARM, { periodInMinutes: 1 });
    const rest = activeRest(store.days[dayKey(now)]);
    const left = rest && restRunning(rest) ? restRemaining(rest, now) : 0;
    if (left > 0) await this.api.alarms.create(WORKDAY_REST_ALARM, { when: now + left });
    else await this.api.alarms.clear(WORKDAY_REST_ALARM);
  }
  /** Drops notifications whose question the new state has already answered. */
  private async clearStale(store: WorkdayStore, now: number) {
    if (!this.api.notifications) return;
    const d = store.days[dayKey(now)];
    const rest = activeRest(d);
    const stale = [
      ...(d ? ['start'] : []),
      ...(!isOpen(d) ? ['end', 'lunch', 'break', 'rest', 'away'] : []),
      ...(rest ? ['lunch', 'break', 'end'] : ['rest']),
      ...(d?.rests.some((r) => r.type === 'lunch') ? ['lunch'] : []),
    ];
    for (const name of new Set(stale))
      await Promise.resolve(this.api.notifications.clear(NOTE + name)).catch(() => {});
  }
  private async allowed() {
    return (
      !!this.api.notifications &&
      (await this.api.permissions.contains({ permissions: ['notifications'] }))
    );
  }
  private note(reminder: WorkdayReminder, settings: WorkdaySettings): [string, Note] {
    switch (reminder.kind) {
      case 'start':
        return [
          'start',
          {
            title: t('Time to start the work day'),
            message: t('Your day is planned from {0} to {1}.', [settings.startTime, settings.endTime]),
            buttons: [t('Start day')],
          },
        ];
      case 'end':
        return [
          'end',
          {
            title: t('The work day is done'),
            message: t('You have worked your planned hours. Anything more is overtime.'),
            buttons: [t('End day')],
          },
        ];
      case 'lunch':
        return [
          'lunch',
          {
            title: t('Time for lunch'),
            message: t('{0} minutes are set aside for it.', [String(settings.lunch.minutes)]),
            buttons: [t('Start lunch'), t('Skip today')],
          },
        ];
      case 'break':
        return [
          'break',
          {
            title: t('Time for a break'),
            message: t('You have worked {0} minutes without one.', [
              String(settings.breaks.everyMinutes),
            ]),
            buttons: [t('Start break'), t('Skip today')],
          },
        ];
      case 'restDone':
        return [
          'rest',
          {
            title: t(reminder.rest.type === 'lunch' ? 'Lunch is over' : 'The break is over'),
            message: t('{0} minutes have passed.', [String(reminder.rest.planned)]),
            buttons: [t('Back to work'), t('Mute')],
          },
        ];
    }
  }
  private async show(name: string, note: Note) {
    await this.api.notifications!.create(NOTE + name, {
      type: 'basic',
      iconUrl: 'icons/icon-128.png',
      title: note.title,
      message: note.message,
      buttons: note.buttons.map((title) => ({ title })),
      requireInteraction: true,
    });
  }
  /** Closes a day left open past midnight, shows what has come due and keeps the alarms set. */
  tick(): Promise<void> {
    return this.serial(async () => {
      const settings = await this.settings();
      const now = this.clock();
      const stored = await this.read();
      let store = normalizeWorkday(stored, now);
      if (store !== stored) await this.write(store);
      const due = dueReminders(settings, store, now);
      if (due.length) {
        const allowed = await this.allowed();
        if (allowed) await languageReady();
        const fresh: string[] = [];
        for (const reminder of due) {
          if (reminder.kind === 'restDone' && !reminder.first) continue;
          fresh.push(reminder.key);
          if (reminder.kind === 'break' && settings.breaks.autoStart) {
            store = applyWorkdayCommand(store, settings, { type: 'workdayRestStart', rest: 'break' }, now);
            continue;
          }
          if (allowed) {
            const [name, note] = this.note(reminder, settings);
            await this.show(name, note).catch((e) => console.error('Work day reminder:', e));
          }
        }
        // Marked even without permission: the panel still shows what is due, and the same
        // reminder must not come back on every tick.
        if (fresh.length)
          store = applyWorkdayCommand(store, settings, { type: 'workdayShown', keys: fresh }, now);
        await this.write(store);
        if (settings.sound.kind !== 'off' && settings.sound.volume > 0)
          await Promise.resolve(this.play(settings.sound.kind, settings.sound.volume)).catch((e) =>
            console.error('Work day sound:', e),
          );
      }
      await this.schedule(store, settings, now);
    });
  }
  /** A button on a reminder: the first does what it asks, the second puts it off. */
  async button(notificationId: string, index: number) {
    if (!notificationId.startsWith(NOTE)) return;
    const name = notificationId.slice(NOTE.length);
    const away = readAway((await this.api.storage.local.get(WORKDAY_AWAY_KEY))[WORKDAY_AWAY_KEY]);
    const commands: Record<string, (WorkdayCommand | undefined)[]> = {
      start: [{ type: 'workdayStart' }],
      end: [{ type: 'workdayEnd' }],
      lunch: [
        { type: 'workdayRestStart', rest: 'lunch' },
        { type: 'workdayRestSkip', rest: 'lunch' },
      ],
      break: [
        { type: 'workdayRestStart', rest: 'break' },
        { type: 'workdayRestSkip', rest: 'break' },
      ],
      rest: [{ type: 'workdayRestFinish' }, { type: 'workdayRestMute', muted: true }],
      away: away
        ? [
            { type: 'workdayAway', ...away, as: 'break' },
            { type: 'workdayAway', ...away, as: 'off' },
          ]
        : [],
    };
    const command = commands[name]?.[index];
    if (command)
      await this.command(command).catch((e) => console.error('Work day reminder:', e));
    await this.api.notifications?.clear(notificationId);
  }
  /**
   * The computer went idle or was locked, or the user came back. Time away longer than the
   * chosen threshold waits for a decision: keep it as work, count it as a break or take it off.
   */
  async idle(state: 'active' | 'idle' | 'locked') {
    const settings = await this.settings();
    const now = this.clock();
    if (state !== 'active') {
      const d = (await this.read()).days[dayKey(now)];
      const stored = await this.api.storage.session.get(AWAY_SINCE);
      if (settings.enabled && settings.idle.enabled && isOpen(d) && !activeRest(d) && !stored[AWAY_SINCE])
        await this.api.storage.session.set({ [AWAY_SINCE]: now });
      return;
    }
    const since = (await this.api.storage.session.get(AWAY_SINCE))[AWAY_SINCE];
    await this.api.storage.session.remove(AWAY_SINCE);
    if (typeof since !== 'number' || !settings.enabled || !settings.idle.enabled) return;
    const d = (await this.read()).days[dayKey(now)];
    if (!isOpen(d) || activeRest(d) || now - since < settings.idle.minutes * MINUTE) return;
    // Away over midnight: yesterday already ended at midnight, only today's part is in question.
    const from = Math.max(since, d!.sessions[d!.sessions.length - 1]!.start);
    if (now - from < MINUTE) return;
    await this.api.storage.local.set({ [WORKDAY_AWAY_KEY]: { from, to: now } satisfies Away });
    if (await this.allowed()) {
      await languageReady();
      await this.show('away', {
        title: t('You were away for {0} minutes', [minutesText(now - from)]),
        message: t('It still counts as work unless you say otherwise.'),
        buttons: [t('Count as a break'), t('Take it off the day')],
      }).catch((e) => console.error('Work day reminder:', e));
    }
  }
  /** Wires the alarms, the notification buttons, idle changes and the settings. Call once at start. */
  start() {
    const run = () =>
      void this.tick()
        .then(() => this.rollup())
        .catch((e) => console.error('Work day:', e));
    this.api.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === WORKDAY_ALARM || alarm.name === WORKDAY_REST_ALARM) run();
    });
    this.api.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && WORKDAY_SETTINGS_KEY in changes) run();
    });
    this.api.idle?.onStateChanged.addListener((state) => {
      void this.idle(state).catch((e) => console.error('Work day:', e));
    });
    // notifications is an optional permission: attach its handlers once it exists.
    let attached = false;
    const attach = () => {
      if (attached || !this.api.notifications) return;
      attached = true;
      this.api.notifications.onButtonClicked.addListener((id, index) => {
        void this.button(id, index).catch((e) => console.error('Work day reminder:', e));
      });
      this.api.notifications.onClicked.addListener((id) => {
        if (id.startsWith(NOTE)) void this.api.notifications?.clear(id);
      });
    };
    attach();
    this.api.permissions.onAdded.addListener(attach);
    run();
  }
}
