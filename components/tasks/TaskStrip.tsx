import { useMemo, useState } from 'react';
import { Check, ListTodo, Plus } from 'lucide-react';
import { errorOf, t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { COLOR_HEX, type PanelState } from '../../core/model';
import {
  compareTasks,
  dayKey,
  dueState,
  habitGoal,
  habitPending,
  type Task,
} from '../../core/tasks';
import { taskRequest, useNow, useTaskStore } from '../../lib/use-tasks';
import { useTaskIcons } from '../../lib/task-icons';
import { TaskIcon } from './TaskIcon';
import { dueClass, TaskCheck } from './TasksView';
import { dueLabel } from './format';

/** How many tasks the strip lists before "Show more"; overdue and today's are never cut. */
export const STRIP_LIMIT = 5;
const EXPANDED = 'nested-task-strip-all';

/** Ticks a habit for today: one more towards a counted goal, or done; a done one is undone. */
export function HabitTick({
  habit,
  today,
  onError,
}: {
  habit: Task;
  today: string;
  onError: (message: string) => void;
}) {
  const goal = habitGoal(habit);
  const value = Math.max(0, habit.log?.[today] ?? 0);
  const done = value >= goal;
  const color = habit.color ? COLOR_HEX[habit.color] : 'var(--primary)';
  return (
    <button
      type="button"
      aria-label={
        done
          ? t('Mark {0} not done', [habit.title])
          : goal > 1
            ? t('Add one to {0}', [habit.title])
            : t('Complete {0}', [habit.title])
      }
      aria-pressed={done}
      className="flex size-4 shrink-0 items-center justify-center rounded-[5px] border-[1.5px] hover:bg-primary/15"
      style={{ borderColor: color, color, ...(done ? { background: color } : {}) }}
      onClick={(event) => {
        event.stopPropagation();
        void taskRequest({
          type: 'habitLog',
          id: habit.id,
          day: today,
          value: done ? 0 : Math.min(goal, value + 1),
        }).catch((e) => onError(errorOf(e)));
      }}
    >
      {done ? (
        <Check className="size-2.5 text-white" strokeWidth={3.5} />
      ) : goal > 1 ? (
        <Plus className="size-2.5" />
      ) : (
        <Check className="size-2.5 opacity-0" />
      )}
    </button>
  );
}

/**
 * Work inside the tabs view: the open tasks of the open workspace (and tasks without a
 * project) with their dates, the overdue and today's first, plus habits not yet ticked.
 * Hidden when there is nothing to do.
 */
export function TaskStrip({
  state,
  workspaceId,
  onOpen,
  onError,
}: {
  state: PanelState;
  workspaceId: string;
  /** Switches to the Tasks view. */
  onOpen: () => void;
  onError: (message: string) => void;
}) {
  const store = useTaskStore();
  const now = useNow();
  const today = dayKey(now);
  const icons = useTaskIcons(store.tasks);
  const inWorkspace = useMemo(() => {
    const parents = new Map(state.nodes.map((n) => [n.id, n.parentId]));
    return (id?: string) => {
      if (!id || !parents.has(id)) return true;
      for (let at: string | null | undefined = id, guard = 0; at && guard < 200; guard++) {
        if (at === workspaceId) return true;
        at = parents.get(at);
      }
      return false;
    };
  }, [state.nodes, workspaceId]);
  const [expanded, setExpanded] = useState(() => localStorage.getItem(EXPANDED) === '1');
  // Earliest deadline first, so the overdue and today's lead and tasks without a date close.
  const open = store.tasks
    .filter((task) => task.kind === 'task' && !task.doneAt && inWorkspace(task.nodeId))
    .sort(compareTasks);
  const urgent = open.filter((task) => ['overdue', 'today'].includes(dueState(task, now))).length;
  const short = Math.max(urgent, STRIP_LIMIT);
  const tasks = expanded ? open : open.slice(0, short);
  const hidden = open.length - short;
  const habits = store.tasks.filter((task) => habitPending(task, today));
  if (!open.length && !habits.length) return null;
  const act = (command: Parameters<typeof taskRequest>[0]) =>
    void taskRequest(command).catch((e) => onError(errorOf(e)));
  return (
    <section aria-label={t('Today’s tasks')} data-task-strip className="mx-2 mb-1.5">
      <div className="panel-card px-1.5 py-1">
        <button
          type="button"
          className="flex w-full items-center gap-1.5 rounded-md px-1 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase hover:text-foreground"
          onClick={onOpen}
        >
          <ListTodo className="size-3" aria-hidden="true" />
          {t('Tasks')}
          <span className="font-normal tabular-nums opacity-70">{open.length + habits.length}</span>
        </button>
        <ul>
          {tasks.map((task) => {
            const due = dueState(task, now);
            return (
              <li
                key={task.id}
                data-strip-task={due}
                className="flex items-center gap-1.5 rounded-md px-1 py-1"
              >
                <TaskCheck
                  task={task}
                  onToggle={() => act({ type: 'taskDone', id: task.id, done: true })}
                />
                <TaskIcon icon={task.icon} icons={icons} className="size-3.5 text-xs" />
                <button
                  type="button"
                  className="min-w-0 flex-1 truncate text-left text-xs"
                  title={task.title}
                  onClick={onOpen}
                >
                  {task.title}
                </button>
                {task.due && (
                  <span
                    data-due={due}
                    className={cn(
                      'shrink-0 rounded px-1 py-px text-[10px] font-medium tabular-nums',
                      dueClass(due),
                    )}
                  >
                    {dueLabel(task, now)}
                  </span>
                )}
              </li>
            );
          })}
          {hidden > 0 && (
            <li>
              <button
                type="button"
                data-strip-more
                aria-expanded={expanded}
                className="w-full rounded-md px-1 py-0.5 text-left text-[10px] text-muted-foreground hover:text-foreground"
                onClick={() => {
                  localStorage.setItem(EXPANDED, expanded ? '0' : '1');
                  setExpanded(!expanded);
                }}
              >
                {expanded ? t('Show less') : t('Show {0} more', [hidden])}
              </button>
            </li>
          )}
          {habits.map((habit) => {
            const goal = habitGoal(habit);
            return (
              <li key={habit.id} className="flex items-center gap-1.5 rounded-md px-1 py-1">
                <HabitTick habit={habit} today={today} onError={onError} />
                <TaskIcon icon={habit.icon} icons={icons} className="size-3.5 text-xs" />
                <button
                  type="button"
                  className="min-w-0 flex-1 truncate text-left text-xs"
                  title={habit.title}
                  onClick={onOpen}
                >
                  {habit.title}
                </button>
                {goal > 1 && (
                  <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                    {Math.max(0, habit.log?.[today] ?? 0)}/{goal}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
