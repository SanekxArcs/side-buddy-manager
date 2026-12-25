import {
  applyTaskCommand,
  dayKey,
  habitGoal,
  parseTaskStore,
  reminders,
  TASKS_KEY,
  type Task,
  type TaskCommand,
  type TaskStore,
  taskStoreSchema,
} from './tasks';
import {
  HABIT_WALL_ALARM,
  HABIT_WALL_DELAY,
  HABIT_WALL_LAST,
  HABIT_WALL_NOW,
  HABIT_WALL_ORIGINS,
  HABIT_WALL_STATUS,
  HABIT_WALL_SYNC,
  callHabitWall,
  failure,
  readHabitWallSync,
  remindersMuted,
  syncError,
  type HabitWallStatus,
} from './habit-wall-sync';
import { t } from '../lib/i18n-core';
import { languageReady } from '../lib/worker-language';

/** The feature switch; off by default. With it off nothing is scheduled or shown. */
export const TASKS_ENABLED = 'tasksEnabled';
/** Where today's tasks are listed in the tabs view: 'off', 'before' or 'after' the pinned tabs. */
export const TASKS_PLACE = 'tasksInTree';
/** How many rows today's tasks show before the list scrolls inside. */
export const TASKS_ROWS = 'tasksInTreeRows';
export const TASK_ROW_CHOICES = [3, 4, 5, 6, 7, 8, 10, 12, 15, 20] as const;
export const DEFAULT_TASK_ROWS = 8;
/** A stored row count, or the default when missing or out of range. */
export const readTaskRows = (raw: unknown): number =>
  typeof raw === 'number' && Number.isInteger(raw) && raw >= 3 && raw <= 20
    ? raw
    : DEFAULT_TASK_ROWS;
/** How long the second button on a reminder puts it off, in minutes; a day means tomorrow. */
export const TASKS_SNOOZE = 'taskSnoozeMinutes';
export const SNOOZE_CHOICES = [15, 30, 60, 180, 1440] as const;
export const DEFAULT_SNOOZE = 60;
const DAY_MINUTES = 1440;
/** A stored snooze length, or the default when missing or not one of the choices. */
export const readSnooze = (raw: unknown): number =>
  (SNOOZE_CHOICES as readonly unknown[]).includes(raw) ? (raw as number) : DEFAULT_SNOOZE;
/** The snooze button's label for a length, in English; pass it through `t`. */
export const snoozeButton = (minutes: number) =>
  ({
    15: 'Snooze 15 minutes',
    30: 'Snooze 30 minutes',
    60: 'Snooze 1 hour',
    180: 'Snooze 3 hours',
    [DAY_MINUTES]: 'Snooze until tomorrow',
  })[minutes] ?? 'Snooze 1 hour';
/** The language dictation listens for: 'auto' follows the interface, or 'en', 'uk', 'pl'. */
export const VOICE_LANGUAGE = 'taskVoiceLanguage';
/** Session storage: a task picked in search, for the side panel to open in its editor. */
export const SHOW_TASK = 'sideBuddyShowTask';
export const TASK_ALARM = 'task-reminder';
const NOTE = 'task:';
/** Uploaded pictures: `taskIcon:<id>` in storage, `img:<id>` in the task. */
export const ICON_KEY = 'taskIcon:';
export const ICON_REF = 'img:';

type Api = Pick<typeof chrome, 'storage' | 'alarms' | 'permissions'> & {
  notifications?: typeof chrome.notifications;
};

/**
 * Background side of tasks: the only writer of the task store, so two panels cannot overwrite
 * each other, and the owner of the single alarm that wakes the worker for the next reminder.
 */
export class TaskService {
  private queue: Promise<unknown> = Promise.resolve();
  private syncTimer: ReturnType<typeof setTimeout> | undefined;
  constructor(
    private api: Api = chrome,
    private clock: () => number = Date.now,
    private fetcher: typeof fetch = (input, init) => fetch(input, init),
  ) {}

  async read(): Promise<TaskStore> {
    return parseTaskStore((await this.api.storage.local.get(TASKS_KEY))[TASKS_KEY]);
  }
  private serial<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work, work);
    this.queue = run.catch(() => {});
    return run;
  }
  /** Applies a command and reschedules the reminder alarm. */
  command(raw: TaskCommand): Promise<TaskStore> {
    return this.serial(async () => {
      const next = applyTaskCommand(await this.read(), raw, this.clock());
      await this.api.storage.local.set({ [TASKS_KEY]: next });
      await this.schedule(next);
      if (['taskDelete', 'taskEdit', 'taskClearDone'].includes(raw.type))
        await this.dropUnusedIcons(next).catch((e) => console.error('Task icons:', e));
      if (raw.type !== 'taskNotified' && raw.type !== 'taskSnooze') this.syncSoon();
      return next;
    });
  }
  /**
   * Removes uploaded pictures no task uses any more. A fresh upload is kept for an hour: the
   * panel stores the picture first and names it in the task a moment later.
   */
  private async dropUnusedIcons(store: TaskStore) {
    const used = new Set(store.tasks.map((task) => task.icon));
    const all = await this.api.storage.local.get(null);
    const stale = Object.entries(all)
      .filter(
        ([key, value]) =>
          key.startsWith(ICON_KEY) &&
          !used.has(ICON_REF + key.slice(ICON_KEY.length)) &&
          this.clock() - ((value as { at?: number })?.at ?? 0) > 3600000,
      )
      .map(([key]) => key);
    if (stale.length) await this.api.storage.local.remove(stale);
  }
  /** Replaces everything, for a backup restore. */
  replace(store: TaskStore): Promise<void> {
    return this.serial(async () => {
      await this.api.storage.local.set({ [TASKS_KEY]: parseTaskStore(store) });
      await this.schedule(await this.read());
      this.syncSoon();
    });
  }
  /** Syncs with Habit Wall a moment after a change, so a burst of changes goes in one request. */
  private syncSoon() {
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(
      () => void this.syncHabitWall().catch((e) => console.error('Habit Wall sync:', e)),
      HABIT_WALL_DELAY,
    );
  }
  /**
   * Sends the task list to Habit Wall and stores the merged list it answers with. Habit Wall
   * merges against the list both had after the last sync, named by the id kept here, so a
   * deletion on either side carries over and a day ticked on each side both stay.
   */
  async syncHabitWall(): Promise<HabitWallStatus> {
    const stored = await this.api.storage.local.get([HABIT_WALL_SYNC]);
    const settings = readHabitWallSync(stored[HABIT_WALL_SYNC]);
    if (!settings.enabled || !settings.code) return {};
    if (!(await this.api.permissions.contains(HABIT_WALL_ORIGINS)))
      return this.report({
        error: 'Allow Side Buddy to connect to Habit Wall: turn the setting off and on again.',
      });
    return this.serial(async () => {
      const store = await this.read();
      // Read in turn, not before: a sync that waited for another must send the id that one stored.
      const last = (await this.api.storage.local.get(HABIT_WALL_LAST))[HABIT_WALL_LAST];
      const lastSync = typeof last === 'string' ? last : undefined;
      let response: Response;
      try {
        response = await callHabitWall(this.fetcher, '/sync', settings.code, {
          ...store,
          lastSync,
        });
      } catch (e) {
        return this.report({ error: syncError(failure(e)) });
      }
      if (!response.ok) return this.report({ error: syncError(response.status) });
      const reply = (await response.json().catch(() => ({}))) as {
        id?: unknown;
        tasks?: unknown;
        changed?: unknown;
      };
      if (typeof reply.id !== 'string') return this.report({ error: syncError(500) });
      if (reply.changed === true) {
        // All or nothing: a task left out here would look deleted to Habit Wall next time.
        const next = taskStoreSchema.safeParse({ version: 1, tasks: reply.tasks });
        if (!next.success)
          return this.report({
            error: 'Some tasks from Habit Wall could not be read, so nothing was changed.',
          });
        // Habit Wall drops the day a monthly task returns to; it holds while the schedule does.
        const local = new Map(store.tasks.map((task) => [task.id, task]));
        for (const task of next.data.tasks) {
          const mine = local.get(task.id);
          if (
            mine?.dueDay &&
            !task.dueDay &&
            mine.due === task.due &&
            mine.repeat?.unit === task.repeat?.unit &&
            mine.repeat?.every === task.repeat?.every
          )
            task.dueDay = mine.dueDay;
        }
        await this.api.storage.local.set({ [TASKS_KEY]: next.data });
        await this.schedule(next.data);
      }
      await this.api.storage.local.set({ [HABIT_WALL_LAST]: reply.id });
      return this.report({ at: this.clock() });
    });
  }
  private async report(status: HabitWallStatus) {
    await this.api.storage.local.set({ [HABIT_WALL_STATUS]: status });
    return status;
  }
  /** Every minute while sync is on, so changes made in Habit Wall arrive without a click. */
  private async scheduleSync(sync: boolean) {
    const on = readHabitWallSync(
      (await this.api.storage.local.get(HABIT_WALL_SYNC))[HABIT_WALL_SYNC],
    );
    if (on.enabled && on.code) {
      await this.api.alarms.create(HABIT_WALL_ALARM, { periodInMinutes: 1 });
      if (sync) await this.syncHabitWall();
    } else await this.api.alarms.clear(HABIT_WALL_ALARM);
  }
  private async snooze() {
    return readSnooze((await this.api.storage.local.get(TASKS_SNOOZE))[TASKS_SNOOZE]);
  }
  private async enabled() {
    return (await this.api.storage.local.get(TASKS_ENABLED))[TASKS_ENABLED] === true;
  }
  private async schedule(store: TaskStore) {
    const next = (await this.enabled()) ? reminders(store, this.clock()).next : undefined;
    if (next === undefined) await this.api.alarms.clear(TASK_ALARM);
    else await this.api.alarms.create(TASK_ALARM, { when: next });
  }
  /** Shows every reminder that has come due and sets the alarm for the next one. */
  tick(): Promise<void> {
    return this.serial(async () => {
      let store = await this.read();
      if (!(await this.enabled())) {
        await this.api.alarms.clear(TASK_ALARM);
        return;
      }
      const now = this.clock();
      const { due } = reminders(store, now);
      if (due.length) {
        // Habit Wall shows its own reminders; when asked, Chrome stays quiet so none rings twice.
        const muted = remindersMuted(
          readHabitWallSync((await this.api.storage.local.get(HABIT_WALL_SYNC))[HABIT_WALL_SYNC]),
        );
        const allowed =
          !muted &&
          !!this.api.notifications &&
          (await this.api.permissions.contains({ permissions: ['notifications'] }));
        if (allowed) {
          await languageReady();
          const snooze = await this.snooze();
          for (const reminder of due) {
            const task = store.tasks.find((x) => x.id === reminder.id);
            if (task)
              await this.show(task, snooze).catch((e) => console.error('Task reminder:', e));
          }
        }
        // Marked even without permission: the panel still shows what is due, and the same
        // reminder must not come back on every worker start.
        store = applyTaskCommand(
          store,
          { type: 'taskNotified', marks: due.map((r) => ({ id: r.id, key: r.key })) },
          now,
        );
        await this.api.storage.local.set({ [TASKS_KEY]: store });
      }
      await this.schedule(store);
    });
  }
  private async show(task: Task, snooze: number) {
    const habit = task.kind === 'habit';
    const when = task.due ? `${task.due}${task.dueTime ? ' ' + task.dueTime : ''}` : '';
    await this.api.notifications!.create(NOTE + task.id, {
      type: 'basic',
      iconUrl: 'icons/icon-128.png',
      title: task.title,
      message: habit
        ? (task.remindText ?? t('Did you do it today?'))
        : when
          ? t('Due {0}', [when])
          : t('Task reminder'),
      buttons: [{ title: t('Done') }, { title: t(snoozeButton(snooze)) }],
      requireInteraction: true,
    });
  }
  /**
   * A button on a reminder: 0 marks it done, 1 snoozes it for the chosen length. Until tomorrow,
   * a reminder that rings every day (a habit, or a task's daily alarm) just waits for its next
   * day, so it does not ring twice; any other is put off by a day.
   */
  async button(notificationId: string, index: number) {
    if (!notificationId.startsWith(NOTE)) return;
    const id = notificationId.slice(NOTE.length);
    const task = (await this.read()).tasks.find((x) => x.id === id);
    if (task) {
      if (index === 1) {
        const minutes = await this.snooze();
        const daily = task.kind === 'habit' || (!!task.alarm && !task.alarm.day);
        if (minutes !== DAY_MINUTES || !daily)
          await this.command({ type: 'taskSnooze', id, minutes });
      } else if (task.kind === 'habit')
        await this.command({
          type: 'habitLog',
          id,
          day: dayKey(this.clock()),
          value: habitGoal(task),
        });
      else await this.command({ type: 'taskDone', id, done: true });
    }
    await this.api.notifications?.clear(notificationId);
  }
  /** Wires the alarm, the notification buttons and the feature switch. Call once at start. */
  start() {
    const run = () => void this.tick().catch((e) => console.error('Tasks:', e));
    const sync = (now: boolean) =>
      void this.scheduleSync(now).catch((e) => console.error('Habit Wall sync:', e));
    this.api.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === TASK_ALARM) run();
      if (alarm.name === HABIT_WALL_ALARM)
        void this.syncHabitWall().catch((e) => console.error('Habit Wall sync:', e));
    });
    this.api.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && TASKS_ENABLED in changes) run();
      if (area === 'local' && (HABIT_WALL_SYNC in changes || HABIT_WALL_NOW in changes)) sync(true);
    });
    sync(true);
    // notifications is an optional permission: attach its handlers once it exists.
    let attached = false;
    const attach = () => {
      if (attached || !this.api.notifications) return;
      attached = true;
      this.api.notifications.onButtonClicked.addListener((id, index) => {
        void this.button(id, index).catch((e) => console.error('Task reminder:', e));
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
