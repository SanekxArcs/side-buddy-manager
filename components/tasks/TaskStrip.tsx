import { useMemo, useState } from 'react';
import { Bell, Check, ChevronRight, Mic, Plus } from 'lucide-react';
import { errorOf, t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { COLOR_HEX, type PanelState } from '../../core/model';
import {
  compareTasks,
  dayKey,
  dueState,
  habitGoal,
  habitNext,
  habitPending,
  type Task,
} from '../../core/tasks';
import { taskRequest, useNow, useTaskListRows, useTaskStore } from '../../lib/use-tasks';
import { useTaskIcons } from '../../lib/task-icons';
import { IconButton } from '../CompactControls';
import { dueClass, TaskCheck } from './TasksView';
import { TaskEditor, type TaskDraft } from './TaskEditor';
import { VoiceTask } from './VoiceTask';
import { dueLabel, taskColor } from './format';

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
  const color = taskColor(habit.color) ?? 'var(--primary)';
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
          value: habitNext(habit, value),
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
 * With nothing to do only the heading is left, whose buttons add a task by hand or by voice.
 */
export function TaskStrip({
  state,
  workspaceId,
  onOpen,
  onError,
  afterPins,
}: {
  state: PanelState;
  workspaceId: string;
  /** Switches to the Tasks view. */
  onOpen: () => void;
  onError: (message: string) => void;
  /** Below the pinned tabs, whose section already leaves room above. */
  afterPins?: boolean;
}) {
  const store = useTaskStore();
  const now = useNow();
  const today = dayKey(now);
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
  const nodes = useMemo(() => new Map(state.nodes.map((n) => [n.id, n])), [state.nodes]);
  const icons = useTaskIcons(store.tasks);
  const rows = useTaskListRows();
  const [draft, setDraft] = useState<TaskDraft>();
  const [voice, setVoice] = useState(false);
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
  const act = (command: Parameters<typeof taskRequest>[0]) =>
    void taskRequest(command).catch((e) => onError(errorOf(e)));
  return (
    <section
      aria-label={t('Today’s tasks')}
      data-task-strip
      className={cn('mx-2', afterPins ? 'mb-2' : 'my-1.5')}
    >
      <div className="panel-card px-1.5 py-1">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label={t('Open Tasks')}
            className="flex h-6 min-w-0 flex-1 items-center gap-1 rounded-md px-1 text-2xs font-medium text-muted-foreground hover:text-foreground"
            onClick={onOpen}
          >
            {t('Tasks')}
            <ChevronRight className="size-3" aria-hidden="true" />
          </button>
          <IconButton label={t('Dictate a task')} onClick={() => setVoice(true)}>
            <Mic className="size-3.5" />
          </IconButton>
          <IconButton label={t('New task')} onClick={() => setDraft({ kind: 'task' })}>
            <Plus className="size-3.5" />
          </IconButton>
        </div>
        {(open.length > 0 || habits.length > 0) && (
          // Every row is 1.5rem tall, so the list shows exactly the chosen number before it scrolls.
          <ul
            data-strip-list
            className="scroll-py-1 overflow-y-auto overscroll-contain"
            style={{ maxHeight: `${rows * 1.5}rem` }}
          >
            {tasks.map((task) => {
              const due = dueState(task, now);
              // The open workspace itself says nothing, so only a project inside it is named.
              const node = task.nodeId !== workspaceId ? nodes.get(task.nodeId!) : undefined;
              const project = node && (node.customTitle || node.title);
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
                  <button
                    type="button"
                    className="min-w-0 flex-1 truncate text-left text-xs"
                    title={project ? `${task.title} · ${project}` : task.title}
                    onClick={onOpen}
                  >
                    {task.title}
                  </button>
                  {project && (
                    <span
                      data-strip-project
                      className="inline-flex max-w-[40%] min-w-0 shrink items-center gap-1 text-[10px] text-muted-foreground"
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: COLOR_HEX[node.color] }}
                      />
                      <span className="truncate">{project}</span>
                    </span>
                  )}
                  {task.due && (
                    <span
                      data-due={due}
                      className={cn(
                        'inline-flex shrink-0 items-center gap-0.5 rounded px-1 text-[10px] leading-4 font-medium tabular-nums',
                        dueClass(due),
                      )}
                    >
                      {dueLabel(task, now)}
                      {task.remind !== undefined && !task.alarm && (
                        <Bell className="size-2.5" aria-label={t('Reminder set')} />
                      )}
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
                  className="min-h-6 w-full rounded-md px-1 py-1 text-left text-[10px] text-muted-foreground hover:text-foreground"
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
        )}
      </div>
      <TaskEditor draft={draft} state={state} icons={icons} onClose={() => setDraft(undefined)} />
      <VoiceTask
        open={voice}
        state={state}
        workspaceId={workspaceId}
        onClose={() => setVoice(false)}
        onMore={(next) => {
          setVoice(false);
          setDraft(next);
        }}
      />
    </section>
  );
}
