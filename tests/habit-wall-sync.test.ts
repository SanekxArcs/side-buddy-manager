import { describe, expect, it, vi } from 'vitest';
import { TaskService } from '../core/task-service';
import { TASKS_KEY, type Task, type TaskStore } from '../core/tasks';
import {
  HABIT_WALL_LAST,
  HABIT_WALL_STATUS,
  HABIT_WALL_SYNC,
  readHabitWallSync,
} from '../core/habit-wall-sync';

const NOW = new Date(2026, 10, 12, 10, 0).getTime();
const task = (id: string, title: string): Task => ({
  id,
  kind: 'task',
  title,
  createdAt: NOW,
  updatedAt: NOW,
});

function setup(stored: Record<string, unknown>, reply: () => Promise<Response>, allowed = true) {
  const get = async (keys: string | string[] | null) => {
    if (keys === null) return { ...stored };
    const list = Array.isArray(keys) ? keys : [keys];
    return Object.fromEntries(list.filter((k) => k in stored).map((k) => [k, stored[k]]));
  };
  const api = {
    storage: {
      local: {
        get,
        set: async (next: Record<string, unknown>) => void Object.assign(stored, structuredClone(next)),
        remove: async () => {},
      },
    },
    alarms: { create: vi.fn(async () => {}), clear: vi.fn(async () => true) },
    permissions: { contains: async () => allowed },
  };
  const fetcher = vi.fn(reply);
  const service = new TaskService(api as never, () => NOW, fetcher as never);
  return { service, stored, fetcher };
}

const on = { [HABIT_WALL_SYNC]: { enabled: true, code: 'ABCDE-23456' } };
const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('Habit Wall sync', () => {
  it('sends the list with the code and the last sync id, and stores the merged list', async () => {
    const x = setup(
      { ...on, [TASKS_KEY]: { version: 1, tasks: [task('a', 'Mine')] }, [HABIT_WALL_LAST]: 'old' },
      () => json(200, { id: 'new', changed: true, tasks: [task('a', 'Mine'), task('b', 'From Habit Wall')] }),
    );
    const status = await x.service.syncHabitWall();
    expect(status.at).toBe(NOW);
    const [url, init] = x.fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:47613/sync');
    expect((init.headers as Record<string, string>)['X-Habit-Wall-Code']).toBe('ABCDE-23456');
    expect(JSON.parse(init.body as string).lastSync).toBe('old');
    expect((x.stored[TASKS_KEY] as TaskStore).tasks.map((t) => t.title)).toEqual(['Mine', 'From Habit Wall']);
    expect(x.stored[HABIT_WALL_LAST]).toBe('new');
  });

  it('keeps the day a monthly task returns to unless Habit Wall moved the task', async () => {
    const month = { unit: 'month', every: 1 } as const;
    const local = (id: string): Task => ({
      ...task(id, 'Rent'),
      due: '2026-11-30',
      repeat: month,
      dueDay: 31,
    });
    // Habit Wall answers without the field it does not know.
    const answer = (id: string, extra: Partial<Task> = {}) => ({
      ...task(id, 'Renamed'),
      due: '2026-11-30',
      repeat: month,
      ...extra,
    });
    const x = setup(
      { ...on, [TASKS_KEY]: { version: 1, tasks: ['same', 'due', 'repeat', 'none'].map(local) } },
      () =>
        json(200, {
          id: 'new',
          changed: true,
          tasks: [
            answer('same'),
            answer('due', { due: '2026-12-30' }),
            answer('repeat', { repeat: { unit: 'month', every: 2 } }),
            answer('none', { repeat: undefined }),
            answer('new'),
          ],
        }),
    );
    await x.service.syncHabitWall();
    const { tasks } = x.stored[TASKS_KEY] as TaskStore;
    expect(tasks.map((t) => [t.id, t.title, t.dueDay])).toEqual([
      ['same', 'Renamed', 31],
      ['due', 'Renamed', undefined],
      ['repeat', 'Renamed', undefined],
      ['none', 'Renamed', undefined],
      ['new', 'Renamed', undefined],
    ]);
  });

  it('changes nothing when a task from Habit Wall can not be read', async () => {
    const x = setup(
      { ...on, [TASKS_KEY]: { version: 1, tasks: [task('a', 'Mine')] }, [HABIT_WALL_LAST]: 'old' },
      () => json(200, { id: 'new', changed: true, tasks: [task('a', 'Mine'), { id: 'b' }] }),
    );
    const status = await x.service.syncHabitWall();
    expect(status.error).toMatch(/could not be read/);
    expect((x.stored[TASKS_KEY] as TaskStore).tasks).toHaveLength(1);
    // Not confirmed, so Habit Wall still merges against the older list next time.
    expect(x.stored[HABIT_WALL_LAST]).toBe('old');
  });

  it('reports a wrong code and a closed Habit Wall', async () => {
    const wrong = setup({ ...on }, () => json(401, { error: 'no' }));
    expect((await wrong.service.syncHabitWall()).error).toMatch(/pairing code/);
    const closed = setup({ ...on }, () => Promise.reject(new TypeError('Failed to fetch')));
    expect((await closed.service.syncHabitWall()).error).toMatch(/not running/);
    expect(closed.stored[HABIT_WALL_STATUS]).toEqual({ error: expect.stringMatching(/not running/) });
  });

  it('gives up and says so when Habit Wall never answers', async () => {
    vi.useFakeTimers();
    try {
      const x = setup({ ...on }, () => new Promise<Response>(() => {}));
      const pending = x.service.syncHabitWall();
      await vi.advanceTimersByTimeAsync(13000);
      expect((await pending).error).toMatch(/did not answer/);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does nothing while off, without a code or without access', async () => {
    const off = setup({}, () => json(200, {}));
    await off.service.syncHabitWall();
    const noAccess = setup({ ...on }, () => json(200, {}), false);
    expect((await noAccess.service.syncHabitWall()).error).toMatch(/Allow Side Buddy/);
    expect(off.fetcher).not.toHaveBeenCalled();
    expect(noAccess.fetcher).not.toHaveBeenCalled();
    expect(readHabitWallSync({ enabled: true, code: ' abcde-23456 ' }).code).toBe('ABCDE-23456');
  });

  it('keeps habits to quit from Habit Wall but leaves them out of what is pending', async () => {
    const quit: Task = { ...task('q', 'No sugar'), kind: 'habit', quit: true, slips: ['2026-11-10'] };
    const x = setup({ ...on, [TASKS_KEY]: { version: 1, tasks: [] } }, () =>
      json(200, { id: 'n', changed: true, tasks: [quit] }),
    );
    await x.service.syncHabitWall();
    const stored = (x.stored[TASKS_KEY] as TaskStore).tasks[0]!;
    expect(stored.quit).toBe(true);
    expect(stored.slips).toEqual(['2026-11-10']);
    const { habitPending } = await import('../core/tasks');
    expect(habitPending(stored, '2026-11-12')).toBe(false);
  });
});
