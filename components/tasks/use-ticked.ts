import { useEffect, useRef, useState } from 'react';
import { errorOf } from '../../lib/i18n';
import { taskRequest } from '../../lib/use-tasks';
import type { Task } from '../../core/tasks';
import type { Leaving } from './Countdown';

/** How long a ticked task or habit stays in the list, so a stray click can be taken back. */
const DONE_LINGER = 5000;

/** Tasks and habits ticked a moment ago, as they were before; another click puts them back. */
export function useTicked(onError: (message: string) => void) {
  const [ticked, setTicked] = useState<Map<string, Leaving & { task: Task }>>(new Map());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const release = (id: string) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setTicked((old) => {
      const next = new Map(old);
      next.delete(id);
      return next;
    });
  };
  /** Keeps a ticked entry in the list for a moment; `request` is the tick itself. */
  const hold = (task: Task, request: Promise<unknown>) => {
    const from = Date.now();
    setTicked((old) => new Map(old).set(task.id, { task, from, until: from + DONE_LINGER }));
    timers.current.set(
      task.id,
      setTimeout(() => release(task.id), DONE_LINGER),
    );
    void request.catch((e) => {
      release(task.id);
      onError(errorOf(e));
    });
  };
  /** Ticks an open task, or takes the tick back while it lingers. */
  const toggleTask = (task: Task) => {
    const before = ticked.get(task.id)?.task;
    if (before) {
      release(task.id);
      void taskRequest({ type: 'taskPut', task: before }).catch((e) => onError(errorOf(e)));
    } else hold(task, taskRequest({ type: 'taskDone', id: task.id, done: true }));
  };
  return { ticked, release, hold, toggleTask };
}
