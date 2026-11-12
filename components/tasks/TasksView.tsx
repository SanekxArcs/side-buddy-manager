import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  ChevronRight,
  Flame,
  Link2,
  Mic,
  Minus,
  Pencil,
  Plus,
  Repeat,
  SkipForward,
} from 'lucide-react';
import { errorOf, t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { COLOR_HEX, type PanelState, type TreeNode } from '../../core/model';
import {
  dayKey,
  dueState,
  groupTasks,
  HABIT_RANGES,
  habitGoal,
  habitPending,
  habitStats,
  SKIPPED,
  TASK_GROUPS,
  type DueState,
  type HabitRange,
  type Task,
  type TaskCommand,
  type TaskGroup,
} from '../../core/tasks';
import { taskRequest, useNow, useTaskStore } from '../../lib/use-tasks';
import { useTaskIcons } from '../../lib/task-icons';
import { CompactSelect, IconButton } from '../CompactControls';
import { containerItems, SearchSelect } from '../SearchSelect';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Pill } from '../motion';
import { HabitGrid } from './HabitGrid';
import { TaskEditor, type TaskDraft } from './TaskEditor';
import { TaskIcon } from './TaskIcon';
import { VoiceTask } from './VoiceTask';
import { alarmLabel, dueLabel, repeatLabel } from './format';

const ALL = 'all';
const NONE = 'none';
export const PRIORITY_COLOR = ['', COLOR_HEX.grey, COLOR_HEX.blue, COLOR_HEX.orange, COLOR_HEX.red];
const priorityName = (priority: number) =>
  priority === 4
    ? t('Urgent')
    : priority === 3
      ? t('High')
      : priority === 2
        ? t('Normal')
        : t('Low');
const groupName = (group: TaskGroup) =>
  group === 'overdue'
    ? t('Overdue')
    : group === 'today'
      ? t('Today')
      : group === 'upcoming'
        ? t('Upcoming')
        : group === 'undated'
          ? t('No deadline')
          : t('Completed');
export const dueClass = (state: DueState) =>
  state === 'overdue'
    ? 'bg-destructive/15 text-destructive-text'
    : state === 'today'
      ? 'bg-warning/15 text-warning-text'
      : state === 'soon'
        ? 'bg-warning/10 text-warning-text'
        : 'bg-muted text-muted-foreground';

/** Opens the pages linked to a task, switching to ones that are already open. */
export async function openTaskLinks(task: Task) {
  for (const link of task.links ?? []) {
    const [open] = await chrome.tabs.query({ url: link.url.split('#')[0] }).catch(() => []);
    if (open?.id != null) {
      await chrome.tabs.update(open.id, { active: true });
      if (open.windowId != null) await chrome.windows.update(open.windowId, { focused: true });
    } else await chrome.tabs.create({ url: link.url, active: false });
  }
}

/** The round tick of a task, ringed in its priority colour. */
export function TaskCheck({
  task,
  onToggle,
  className,
}: {
  task: Task;
  onToggle: () => void;
  className?: string;
}) {
  const color = task.priority ? PRIORITY_COLOR[task.priority] : undefined;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={!!task.doneAt}
      aria-label={
        task.doneAt ? t('Mark {0} not done', [task.title]) : t('Complete {0}', [task.title])
      }
      className={cn(
        'flex size-4 shrink-0 items-center justify-center rounded-full border-[1.5px] border-muted-foreground/60 transition-colors hover:border-primary hover:bg-primary/15 aria-checked:border-primary aria-checked:bg-primary aria-checked:text-primary-foreground',
        className,
      )}
      style={color && !task.doneAt ? { borderColor: color } : undefined}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      {task.doneAt ? <Check className="size-2.5" strokeWidth={3.5} /> : null}
    </button>
  );
}

function TaskRow({
  task,
  node,
  now,
  icons,
  showProject,
  act,
  onEdit,
}: {
  task: Task;
  node?: TreeNode;
  now: number;
  icons: Record<string, string>;
  showProject: boolean;
  act: (command: TaskCommand) => void;
  onEdit: () => void;
}) {
  const state = task.doneAt ? 'none' : dueState(task, now);
  return (
    <li
      data-task-id={task.id}
      className="group/task flex cursor-default items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-card"
      onClick={onEdit}
    >
      <TaskCheck
        task={task}
        className="mt-0.5"
        onToggle={() => act({ type: 'taskDone', id: task.id, done: !task.doneAt })}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <TaskIcon icon={task.icon} icons={icons} className="size-4 text-sm" />
          <button
            type="button"
            className={cn(
              'min-w-0 truncate text-left text-xs',
              task.doneAt && 'text-muted-foreground line-through',
            )}
            title={task.title}
          >
            {task.title}
          </button>
        </div>
        {(task.due || node || task.repeat || task.priority || task.links?.length || task.alarm) && (
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-muted-foreground">
            {task.due && (
              <span
                data-due={state}
                className={cn('rounded px-1 py-px font-medium tabular-nums', dueClass(state))}
              >
                {dueLabel(task, now)}
              </span>
            )}
            {task.alarm && !task.doneAt ? (
              <span
                className="inline-flex items-center gap-0.5 tabular-nums"
                title={t('Reminder set')}
                data-task-alarm-label
              >
                <Bell className="size-2.5" aria-hidden="true" />
                {alarmLabel(task.alarm, now)}
              </span>
            ) : (
              task.remind !== undefined &&
              task.due &&
              !task.doneAt && <Bell className="size-2.5" aria-label={t('Reminder set')} />
            )}
            {task.repeat && (
              <span className="inline-flex items-center gap-0.5" title={repeatLabel(task.repeat)}>
                <Repeat className="size-2.5" aria-hidden="true" />
                {repeatLabel(task.repeat)}
              </span>
            )}
            {task.priority && !task.doneAt && (
              <span style={{ color: PRIORITY_COLOR[task.priority] }}>
                {priorityName(task.priority)}
              </span>
            )}
            {showProject && node && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: COLOR_HEX[node.color] }}
                />
                <span className="truncate">{node.customTitle || node.title}</span>
              </span>
            )}
            {!!task.links?.length && (
              <button
                type="button"
                className="inline-flex items-center gap-0.5 rounded hover:text-foreground"
                title={t('Open linked pages')}
                onClick={(event) => {
                  event.stopPropagation();
                  void openTaskLinks(task);
                }}
              >
                <Link2 className="size-2.5" aria-hidden="true" />
                {task.links.length}
              </button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function HabitCard({
  task,
  range,
  today,
  icons,
  act,
  onEdit,
}: {
  task: Task;
  range: HabitRange;
  today: string;
  icons: Record<string, string>;
  act: (command: TaskCommand) => void;
  onEdit: () => void;
}) {
  const stats = habitStats(task, range, today);
  const goal = habitGoal(task);
  const value = task.log?.[today] ?? 0;
  const skipped = value === SKIPPED;
  const amount = skipped ? 0 : value;
  const color = task.color ? COLOR_HEX[task.color] : 'var(--primary)';
  const log = (day: string, next: number) =>
    act({ type: 'habitLog', id: task.id, day, value: next });
  return (
    <li data-task-id={task.id} className="panel-card space-y-2 p-2.5">
      <div className="flex items-center gap-2">
        <TaskIcon icon={task.icon} icons={icons} className="size-7 text-xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium" title={task.title}>
            {task.title}
          </p>
          <p className="flex flex-wrap items-center gap-x-2 text-[10px] text-muted-foreground">
            <span
              className={cn('inline-flex items-center gap-0.5', stats.streak > 0 && 'text-warning')}
              title={stats.streakUnit === 'week' ? t('Weeks in a row') : t('Days in a row')}
            >
              <Flame className="size-2.5" aria-hidden="true" />
              <span className="tabular-nums">{stats.streak}</span>
              <span className="sr-only">
                {stats.streakUnit === 'week' ? t('Weeks in a row') : t('Days in a row')}
              </span>
            </span>
            <span className="tabular-nums" title={t('Done in this period')}>
              {stats.rate}%
            </span>
            {task.weekly && (
              <span className="tabular-nums">
                {t('{0} of {1} this week', [stats.weekDone, task.weekly])}
              </span>
            )}
            {task.remindAt && (
              <span className="inline-flex items-center gap-0.5 tabular-nums">
                <Bell className="size-2.5" aria-hidden="true" />
                {task.remindAt}
              </span>
            )}
          </p>
        </div>
        <IconButton label={t('Edit')} onClick={onEdit}>
          <Pencil className="size-3" />
        </IconButton>
        {!stats.doneToday && (
          <IconButton
            label={skipped ? t('Undo skip') : t('Skip today')}
            className={skipped ? 'text-foreground' : undefined}
            onClick={() => log(today, skipped ? 0 : SKIPPED)}
          >
            <SkipForward className="size-3" />
          </IconButton>
        )}
        {goal > 1 && amount > 0 && (
          <IconButton label={t('One less')} onClick={() => log(today, amount - 1)}>
            <Minus className="size-3" />
          </IconButton>
        )}
        <button
          type="button"
          data-habit-check
          aria-pressed={stats.doneToday}
          aria-label={
            goal > 1
              ? t('Add one to {0}', [task.title])
              : stats.doneToday
                ? t('Mark {0} not done', [task.title])
                : t('Complete {0}', [task.title])
          }
          className="flex h-7 min-w-7 shrink-0 items-center justify-center gap-1 rounded-full border-[1.5px] px-1.5 text-[11px] font-medium tabular-nums transition-colors aria-pressed:text-white"
          style={{
            borderColor: color,
            ...(stats.doneToday ? { backgroundColor: color } : { color }),
          }}
          onClick={() =>
            log(today, goal > 1 ? (amount >= goal ? 0 : amount + 1) : stats.doneToday ? 0 : 1)
          }
        >
          {goal > 1 ? (
            <>
              {amount}/{goal}
              {task.unit ? <span className="font-normal">{task.unit}</span> : null}
            </>
          ) : stats.doneToday ? (
            <Check className="size-3.5" strokeWidth={3} />
          ) : (
            <Plus className="size-3.5" />
          )}
        </button>
      </div>
      <HabitGrid task={task} range={range} today={today} stats={stats} onLog={log} />
    </li>
  );
}

/** The Tasks view: tasks grouped by deadline, and habits with their day grids. */
export function TasksView({
  state,
  request,
  workspaceId,
}: {
  state: PanelState;
  /** The open workspace: a project created while dictating goes there. */
  workspaceId?: string;
  /** Asks the view to open the editor for a new task, e.g. from a folder's menu. */
  request?: { draft: TaskDraft; at: number };
}) {
  const store = useTaskStore();
  const now = useNow();
  const today = dayKey(now);
  const icons = useTaskIcons(store.tasks);
  const [mode, setMode] = useState<'tasks' | 'habits'>(() =>
    localStorage.getItem('nested-tasks-mode') === 'habits' ? 'habits' : 'tasks',
  );
  useEffect(() => localStorage.setItem('nested-tasks-mode', mode), [mode]);
  const [range, setRange] = useState<HabitRange>(() => {
    const saved = Number(localStorage.getItem('nested-habit-range'));
    return HABIT_RANGES.includes(saved as HabitRange) ? (saved as HabitRange) : 90;
  });
  useEffect(() => localStorage.setItem('nested-habit-range', String(range)), [range]);
  const [filter, setFilter] = useState(ALL);
  const [quick, setQuick] = useState('');
  const [draft, setDraft] = useState<TaskDraft>();
  const [voice, setVoice] = useState(false);
  const [error, setError] = useState('');
  const [closed, setClosed] = useState<Record<string, boolean>>({ done: true });
  useEffect(() => {
    if (!request) return;
    setMode(request.draft.kind === 'habit' ? 'habits' : 'tasks');
    setDraft(request.draft);
  }, [request?.at]);
  const nodes = useMemo(() => new Map(state.nodes.map((n) => [n.id, n])), [state.nodes]);
  const act = (command: TaskCommand) => {
    setError('');
    void taskRequest(command).catch((e) => setError(errorOf(e)));
  };
  const tasks = store.tasks.filter((task) => task.kind === 'task');
  const habits = store.tasks
    .filter((task) => task.kind === 'habit')
    .sort((a, b) => a.createdAt - b.createdAt);
  // Only projects that hold tasks are offered, so the list stays short.
  const owners = [
    ...new Set(tasks.flatMap((task) => (nodes.has(task.nodeId!) ? task.nodeId! : []))),
  ];
  const filters = [
    { id: ALL, label: t('All projects') },
    { id: NONE, label: t('No project') },
    ...owners.flatMap((id) => {
      const node = nodes.get(id)!;
      return node.type === 'tab' ? [{ id, label: node.customTitle || node.title }] : [];
    }),
    ...containerItems(
      state,
      owners.map((id) => nodes.get(id)!).filter((node) => node.type !== 'tab'),
    ).map((item) => ({ ...item, label: item.name ?? item.label })),
  ];
  const activeFilter = filters.some((f) => f.id === filter) ? filter : ALL;
  const shown = tasks.filter((task) =>
    activeFilter === ALL
      ? true
      : activeFilter === NONE
        ? !nodes.has(task.nodeId!)
        : task.nodeId === activeFilter,
  );
  const groups = groupTasks(shown, now);
  const open = shown.filter((task) => !task.doneAt).length;
  const pending = habits.filter((habit) => habitPending(habit, today)).length;
  const add = () => {
    const title = quick.trim();
    if (!title) return;
    setQuick('');
    act({
      type: 'taskCreate',
      task: {
        kind: 'task',
        title,
        ...(activeFilter !== ALL && activeFilter !== NONE ? { nodeId: activeFilter } : {}),
      },
    });
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-tasks-view>
      <div className="flex shrink-0 items-center gap-1 border-b px-2 py-1.5">
        <div className="flex items-center gap-0.5 rounded-lg bg-muted p-0.5" role="tablist">
          {(
            [
              ['tasks', t('Tasks'), open],
              ['habits', t('Habits'), pending],
            ] as const
          ).map(([value, name, count]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              className="relative isolate flex h-6 items-center gap-1 rounded-md px-2 text-[11px] text-muted-foreground aria-selected:text-foreground"
              onClick={() => setMode(value)}
            >
              {mode === value && <Pill id="tasks-mode" />}
              {name}
              {count > 0 && <span className="text-[10px] tabular-nums opacity-70">{count}</span>}
            </button>
          ))}
        </div>
        {mode === 'tasks' ? (
          <SearchSelect
            label={t('Project')}
            value={activeFilter}
            onChange={setFilter}
            items={filters}
            align="end"
            className="ml-auto h-6 max-w-32 border-transparent bg-transparent text-[11px] dark:bg-transparent"
          />
        ) : (
          <CompactSelect
            label={t('Period')}
            value={String(range)}
            onChange={(value) => setRange(Number(value) as HabitRange)}
            items={HABIT_RANGES.map((days) => ({
              id: String(days),
              label: days === 365 ? t('1 year') : t('{0} days', [days]),
            }))}
            className="ml-auto h-6! border-transparent bg-transparent text-[11px]!"
          />
        )}
        <IconButton label={t('Dictate a task')} onClick={() => setVoice(true)}>
          <Mic className="size-3.5" />
        </IconButton>
        <IconButton
          label={mode === 'habits' ? t('New habit') : t('New task')}
          onClick={() =>
            setDraft({
              kind: mode === 'habits' ? 'habit' : 'task',
              ...(mode === 'tasks' && activeFilter !== ALL && activeFilter !== NONE
                ? { nodeId: activeFilter }
                : {}),
              title: quick.trim() || undefined,
            })
          }
        >
          <Plus className="size-3.5" />
        </IconButton>
      </div>
      {error && (
        <p role="alert" className="shrink-0 px-3 pt-1.5 text-[11px] text-destructive">
          {error}
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto px-1.5 py-1.5">
        {mode === 'tasks' ? (
          <>
            <form
              className="px-0.5 pb-1.5"
              onSubmit={(event) => {
                event.preventDefault();
                add();
              }}
            >
              <Input
                value={quick}
                maxLength={500}
                aria-label={t('Add a task')}
                placeholder={t('Add a task and press Enter')}
                onChange={(event) => setQuick(event.target.value)}
              />
            </form>
            {shown.length === 0 && (
              <p className="px-3 py-8 text-center text-[11px] leading-relaxed text-muted-foreground">
                {t('No tasks yet. Type one above, or use + for a deadline, reminder and project.')}
              </p>
            )}
            {TASK_GROUPS.map((group) => {
              const list = groups[group];
              if (!list.length) return null;
              const isClosed = !!closed[group];
              return (
                <section key={group} aria-label={groupName(group)} className="pb-1">
                  <div className="flex items-center">
                    <button
                      type="button"
                      aria-expanded={!isClosed}
                      className={cn(
                        'flex min-w-0 flex-1 items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-semibold tracking-wide uppercase',
                        group === 'overdue' ? 'text-destructive' : 'text-muted-foreground',
                      )}
                      onClick={() => setClosed((old) => ({ ...old, [group]: !isClosed }))}
                    >
                      <ChevronRight
                        className={cn('size-3 transition-transform', !isClosed && 'rotate-90')}
                      />
                      {groupName(group)}
                      <span className="font-normal tabular-nums opacity-70">{list.length}</span>
                    </button>
                    {group === 'done' && !isClosed && (
                      <Button
                        size="xs"
                        variant="ghost"
                        className="h-5 px-1.5 text-[10px] text-muted-foreground"
                        onClick={() => act({ type: 'taskClearDone' })}
                      >
                        {t('Clear completed')}
                      </Button>
                    )}
                  </div>
                  {!isClosed && (
                    <ul>
                      {list.map((task) => (
                        <TaskRow
                          key={task.id}
                          task={task}
                          node={nodes.get(task.nodeId!)}
                          now={now}
                          icons={icons}
                          showProject={activeFilter === ALL}
                          act={act}
                          onEdit={() => setDraft({ kind: 'task', task })}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </>
        ) : habits.length === 0 ? (
          <p className="px-3 py-8 text-center text-[11px] leading-relaxed text-muted-foreground">
            {t('No habits yet. Use + to add something you want to do regularly.')}
          </p>
        ) : (
          <>
            <ul className="space-y-1.5 px-0.5">
              {habits.map((habit) => (
                <HabitCard
                  key={habit.id}
                  task={habit}
                  range={range}
                  today={today}
                  icons={icons}
                  act={act}
                  onEdit={() => setDraft({ kind: 'habit', task: habit })}
                />
              ))}
            </ul>
            <p className="px-2 pt-2 text-[10px] leading-snug text-muted-foreground">
              {t(
                'Click a square to mark that day. Right-click to skip it without breaking the streak.',
              )}
            </p>
          </>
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
          setMode(next.kind === 'habit' ? 'habits' : 'tasks');
          setDraft(next);
        }}
      />
    </div>
  );
}
