import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Bell, Check, ChevronRight, Mic, Plus } from 'lucide-react';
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
import { AnimatePresence, Collapse, ListRow } from '../motion';
import { Countdown, type Leaving } from './Countdown';
import { dueClass, TaskCheck } from './TasksView';
import { TaskEditor, type TaskDraft } from './TaskEditor';
import { VoiceTask } from './VoiceTask';
import { dueLabel, taskColor } from './format';

/** How many tasks the strip lists before "Show more"; overdue and today's are never cut. */
export const STRIP_LIMIT = 5;
const EXPANDED = 'nested-task-strip-all';
const FOLDED = 'nested-task-strip-folded';
const TAB = 'nested-task-strip-tab';
/** Which list the Tasks view opens on; TasksView reads it when it mounts. */
const VIEW_MODE = 'nested-tasks-mode';
/** How long a task or habit ticked here stays in the list, so a stray click can be taken back. */
const DONE_LINGER = 5000;

/** The next mark of a habit for today: one more towards a counted goal, done, or undone. */
const tickHabit = (habit: Task, today: string) =>
  taskRequest({
    type: 'habitLog',
    id: habit.id,
    day: today,
    value: habitNext(habit, Math.max(0, habit.log?.[today] ?? 0)),
  });

/** Ticks a habit for today: one more towards a counted goal, or done; a done one is undone. */
export function HabitTick({
  habit,
  today,
  onError,
  onToggle,
  leaving,
}: {
  habit: Task;
  today: string;
  onError: (message: string) => void;
  /** Replaces the plain mark. */
  onToggle?: () => void;
  /** Shows how long the done habit stays in the list. */
  leaving?: Leaving;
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
      className="relative flex size-4 shrink-0 items-center justify-center rounded-[5px] border-[1.5px] group-hover/tick:bg-primary/15 hover:bg-primary/15"
      style={{ borderColor: color, color, ...(done ? { background: color } : {}) }}
      onClick={(event) => {
        event.stopPropagation();
        if (onToggle) onToggle();
        else void tickHabit(habit, today).catch((e) => onError(errorOf(e)));
      }}
    >
      {done ? (
        <Check className="size-2.5 text-white" strokeWidth={3.5} />
      ) : goal > 1 ? (
        <Plus className="size-2.5" />
      ) : (
        <Check className="size-2.5 opacity-0" />
      )}
      {leaving && <Countdown leaving={leaving} color={color} square />}
    </button>
  );
}

/** On a row just ticked: a click takes the tick back while the ring runs out. */
const UndoLabel = () => (
  <span aria-hidden="true" className="shrink-0 text-2xs font-medium text-primary">
    {t('Undo')}
  </span>
);

/**
 * Work inside the tabs view, switched at the top between two lists: the open tasks of the
 * open workspace (and tasks without a project), the overdue and today's first, and today's
 * habits still to do. A click anywhere on a row ticks it; the row then stays a moment while a
 * ring around its box runs out, and another click takes the tick back. The card folds to its heading, whose buttons
 * add an entry by hand or by voice and open the full Tasks view.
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
  /** Switches to the Tasks view, on the list chosen here. */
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
  const [folded, setFolded] = useState(() => localStorage.getItem(FOLDED) === '1');
  const [tab, setTab] = useState<'tasks' | 'habits'>(() =>
    localStorage.getItem(TAB) === 'habits' ? 'habits' : 'tasks',
  );
  const fold = (value: boolean) => {
    localStorage.setItem(FOLDED, value ? '1' : '0');
    setFolded(value);
  };
  /** Tasks and habits ticked a moment ago, as they were before; another click puts them back. */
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
  const toggleTask = (task: Task) => {
    const before = ticked.get(task.id)?.task;
    if (before) {
      release(task.id);
      act({ type: 'taskPut', task: before });
    } else hold(task, taskRequest({ type: 'taskDone', id: task.id, done: true }));
  };
  const toggleHabit = (habit: Task) => {
    const before = ticked.get(habit.id)?.task;
    if (before) {
      release(habit.id);
      const value = Math.max(0, before.log?.[today] ?? 0);
      act({ type: 'habitLog', id: habit.id, day: today, value });
      return;
    }
    const request = tickHabit(habit, today);
    const next = habitNext(habit, Math.max(0, habit.log?.[today] ?? 0));
    if (next >= habitGoal(habit)) hold(habit, request);
    else void request.catch((e) => onError(errorOf(e)));
  };
  const openAll = () => {
    localStorage.setItem(VIEW_MODE, tab);
    onOpen();
  };
  // Earliest deadline first, so the overdue and today's lead and tasks without a date close.
  // A task just ticked keeps its place, also a repeating one that already moved on.
  const open = store.tasks
    .filter(
      (task) =>
        task.kind === 'task' && (!task.doneAt || ticked.has(task.id)) && inWorkspace(task.nodeId),
    )
    .map((task) => ticked.get(task.id)?.task ?? task)
    .sort(compareTasks);
  const left = open.filter((task) => !ticked.has(task.id)).length;
  const urgent = open.filter((task) => ['overdue', 'today'].includes(dueState(task, now))).length;
  const short = Math.max(urgent, STRIP_LIMIT);
  const tasks = expanded ? open : open.slice(0, short);
  const hidden = open.length - short;
  // Today's habits still waiting for a mark, and the ones finished here a moment ago.
  const habits = store.tasks.filter(
    (task) => habitPending(task, today) || (task.kind === 'habit' && ticked.has(task.id)),
  );
  const habitsLeft = habits.filter((habit) => !ticked.has(habit.id)).length;
  const lists = [
    ['tasks', t('Tasks'), left],
    ['habits', t('Habits'), habitsLeft],
  ] as const;
  const undo = t('Leaves the list in a moment. Click to take it back.');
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
            data-strip-fold
            aria-label={folded ? t('Expand') : t('Collapse')}
            aria-expanded={!folded}
            className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground hover:text-foreground"
            onClick={() => fold(!folded)}
          >
            <ChevronRight
              aria-hidden="true"
              className={cn('size-3 transition-transform duration-200', !folded && 'rotate-90')}
            />
          </button>
          <div role="tablist" className="flex min-w-0 flex-1 items-center gap-0.5">
            {lists.map(([value, name, count]) => (
              <button
                key={value}
                type="button"
                role="tab"
                data-strip-tab={value}
                aria-selected={tab === value}
                className="flex h-6 min-w-0 items-center gap-1 rounded-md px-1.5 text-2xs font-medium text-muted-foreground hover:text-foreground aria-selected:active-fill aria-selected:text-foreground"
                onClick={() => {
                  localStorage.setItem(TAB, value);
                  setTab(value);
                  if (folded) fold(false);
                }}
              >
                <span className="truncate">{name}</span>
                {count > 0 && <span className="text-[10px] tabular-nums">{count}</span>}
              </button>
            ))}
          </div>
          <IconButton
            label={tab === 'habits' ? t('Dictate a task or habit') : t('Dictate a task')}
            onClick={() => setVoice(true)}
          >
            <Mic className="size-3.5" />
          </IconButton>
          <IconButton
            label={tab === 'habits' ? t('New habit') : t('New task')}
            onClick={() => setDraft({ kind: tab === 'habits' ? 'habit' : 'task' })}
          >
            <Plus className="size-3.5" />
          </IconButton>
          <IconButton
            label={tab === 'habits' ? t('Open all habits') : t('Open all tasks')}
            onClick={openAll}
          >
            <ArrowUpRight className="size-3.5" />
          </IconButton>
        </div>
        <Collapse open={!folded && (tab === 'habits' ? habits : open).length > 0}>
          {/* Every row is 1.5rem tall, so the list shows exactly the chosen number before it scrolls. */}
          <ul
            data-strip-list
            className="scroll-py-1 overflow-y-auto overscroll-contain"
            style={{ maxHeight: `${rows * 1.5}rem` }}
          >
            {tab === 'tasks' && (
              <AnimatePresence initial={false}>
                {tasks.map((task) => {
                  const leaving = ticked.get(task.id);
                  const done = !!leaving;
                  const due = dueState(task, now);
                  // The open workspace itself says nothing, so only a project inside it is named.
                  const node = task.nodeId !== workspaceId ? nodes.get(task.nodeId!) : undefined;
                  const project = node && (node.customTitle || node.title);
                  return (
                    <ListRow key={task.id} data-strip-task={due}>
                      <div
                        className="group/tick flex cursor-pointer items-center gap-1.5 rounded-md px-1 py-1 hover:bg-muted/60"
                        onClick={() => toggleTask(task)}
                      >
                        <TaskCheck
                          task={done ? { ...task, doneAt: now } : task}
                          onToggle={() => toggleTask(task)}
                          leaving={leaving}
                        />
                        <span
                          className={cn(
                            'min-w-0 flex-1 truncate text-xs',
                            done && 'text-muted-foreground line-through',
                          )}
                          title={done ? undo : project ? `${task.title} · ${project}` : task.title}
                        >
                          {task.title}
                        </span>
                        {done && <UndoLabel />}
                        {!done && project && (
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
                        {!done && task.due && (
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
                      </div>
                    </ListRow>
                  );
                })}
              </AnimatePresence>
            )}
            {tab === 'tasks' && hidden > 0 && (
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
            {tab === 'habits' && (
              <AnimatePresence initial={false}>
                {habits.map((habit) => {
                  const goal = habitGoal(habit);
                  const leaving = ticked.get(habit.id);
                  const done = !!leaving;
                  const value = done ? goal : Math.max(0, habit.log?.[today] ?? 0);
                  return (
                    <ListRow key={habit.id} data-strip-habit>
                      <div
                        className="group/tick flex cursor-pointer items-center gap-1.5 rounded-md px-1 py-1 hover:bg-muted/60"
                        onClick={() => toggleHabit(habit)}
                      >
                        <HabitTick
                          habit={{ ...habit, log: { ...habit.log, [today]: value } }}
                          today={today}
                          onError={onError}
                          onToggle={() => toggleHabit(habit)}
                          leaving={leaving}
                        />
                        <span
                          className={cn(
                            'min-w-0 flex-1 truncate text-xs',
                            done && 'text-muted-foreground line-through',
                          )}
                          title={done ? undo : habit.title}
                        >
                          {habit.title}
                        </span>
                        {done && <UndoLabel />}
                        {!done && goal > 1 && (
                          <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
                            {value}/{goal}
                          </span>
                        )}
                      </div>
                    </ListRow>
                  );
                })}
              </AnimatePresence>
            )}
          </ul>
        </Collapse>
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
