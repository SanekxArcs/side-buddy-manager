import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronRight,
  Flag,
  Link2,
  Mic,
  Plus,
  Repeat,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { errorOf, t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { COLOR_HEX, type PanelState, type TreeNode } from '../../core/model';
import {
  dayKey,
  dueState,
  groupTasks,
  HABIT_RANGES,
  TASK_GROUPS,
  type DueState,
  type HabitRange,
  type Task,
  type TaskCommand,
  type TaskGroup,
} from '../../core/tasks';
import {
  arrangeHabits,
  dayPartAt,
  groupHabits,
  HABIT_FILTERS,
  HABIT_SORTS,
  todayProgress,
  type DayPart,
} from '../../core/habit-view';
import { setHabitView, taskRequest, useHabitView, useNow, useTaskStore } from '../../lib/use-tasks';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { useTaskIcons } from '../../lib/task-icons';
import { CompactSelect, IconButton } from '../CompactControls';
import { GuideButton } from '../guide/GuideDialog';
import { containerItems, SearchSelect } from '../SearchSelect';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { arrowTabs } from '../arrow-tabs';
import { Pill } from '../motion';
import {
  DayPicker,
  filterName,
  HabitCard,
  HabitRow,
  HabitViewOptions,
  partName,
  ProgressRing,
  sortName,
} from './HabitViews';
import { HabitPixelImport } from './HabitPixelImport';
import { TaskEditor, type TaskDraft } from './TaskEditor';
import { Countdown, type Leaving } from './Countdown';
import { TaskIcon } from './TaskIcon';
import { VoiceTask } from './VoiceTask';
import { fadeMask, useEdgeFade } from '../edge-fade';
import { useTicked } from './use-ticked';
import { alarmLabel, categoryLabel, dueLabel, repeatLabel } from './format';

const ALL = 'all';
const NONE = 'none';
export const PRIORITY_COLOR = ['', COLOR_HEX.grey, COLOR_HEX.blue, COLOR_HEX.orange, COLOR_HEX.red];
/** Pulled towards the text colour, so the thin ring and the flag reach 3:1 on every theme. */
const priorityTone = (priority: number) =>
  `color-mix(in oklab, ${PRIORITY_COLOR[priority]} 60%, var(--foreground))`;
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
  leaving,
  className,
}: {
  task: Task;
  onToggle: () => void;
  /** Shows how long the ticked task stays in the list. */
  leaving?: Leaving;
  className?: string;
}) {
  const color = task.priority && task.priority >= 3 ? priorityTone(task.priority) : undefined;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={!!task.doneAt}
      aria-label={
        task.doneAt ? t('Mark {0} not done', [task.title]) : t('Complete {0}', [task.title])
      }
      className={cn(
        'relative flex size-4 shrink-0 items-center justify-center rounded-full border-[1.5px] border-muted-foreground/80 transition-colors group-hover/tick:border-primary group-hover/tick:bg-primary/15 hover:border-primary hover:bg-primary/15 aria-checked:border-primary aria-checked:bg-primary aria-checked:text-primary-foreground',
        className,
      )}
      style={color && !task.doneAt ? { borderColor: color } : undefined}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      {task.doneAt ? <Check className="size-2.5" strokeWidth={3.5} /> : null}
      {leaving && <Countdown leaving={leaving} color="var(--primary)" />}
    </button>
  );
}

function TaskRow({
  task,
  node,
  now,
  icons,
  showProject,
  inToday,
  leaving,
  onToggle,
  onEdit,
}: {
  task: Task;
  node?: TreeNode;
  now: number;
  icons: Record<string, string>;
  showProject: boolean;
  /** Listed under Today, so the chip needs only the time. */
  inToday?: boolean;
  /** Just ticked: the row stays a moment and the tick can be taken back. */
  leaving?: Leaving;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const state = task.doneAt ? 'none' : dueState(task, now);
  return (
    <li
      data-task-id={task.id}
      data-due={state}
      className="group/task flex cursor-default items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-hover"
      onClick={onEdit}
    >
      <TaskCheck
        task={leaving ? { ...task, doneAt: now } : task}
        onToggle={onToggle}
        leaving={leaving}
      />
      <TaskIcon icon={task.icon} icons={icons} className="size-4 text-sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className={cn(
              'min-w-0 truncate text-left text-xs',
              (task.doneAt || leaving) && 'text-muted-foreground line-through',
            )}
            title={task.title}
          >
            {task.title}
          </button>
          {leaving && (
            <button
              type="button"
              className="-my-1 ml-auto h-6 shrink-0 rounded px-1 text-2xs font-medium text-primary hover:underline"
              onClick={(event) => {
                event.stopPropagation();
                onToggle();
              }}
            >
              {t('Undo')}
            </button>
          )}
          {!leaving && !!task.priority && task.priority >= 3 && !task.doneAt && (
            <span
              role="img"
              aria-label={priorityName(task.priority)}
              title={priorityName(task.priority)}
              className="ml-auto shrink-0"
            >
              <Flag
                className="size-3"
                style={{ color: priorityTone(task.priority) }}
                fill={task.priority === 4 ? 'currentColor' : 'none'}
              />
            </span>
          )}
          {!leaving && !!task.links?.length && (
            <button
              type="button"
              className={cn(
                '-my-1 inline-flex h-6 shrink-0 items-center gap-0.5 rounded px-1 text-[10px] text-muted-foreground tabular-nums hover:text-foreground',
                !(task.priority && task.priority >= 3 && !task.doneAt) && 'ml-auto',
              )}
              aria-label={t('Open linked pages')}
              title={t('Open linked pages')}
              onClick={(event) => {
                event.stopPropagation();
                void openTaskLinks(task);
              }}
            >
              <Link2 className="size-3" aria-hidden="true" />
              {task.links.length > 1 && task.links.length}
            </button>
          )}
        </div>
        {((task.due && (!inToday || task.dueTime)) ||
          (showProject && node) ||
          task.repeat ||
          task.alarm ||
          (inToday && task.remind !== undefined)) && (
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-muted-foreground">
            {task.due && (!inToday || task.dueTime) && (
              <span
                data-due={state}
                className={cn(
                  'inline-flex items-center gap-0.5 rounded px-1 py-px font-medium tabular-nums',
                  dueClass(state),
                )}
              >
                {inToday ? task.dueTime : dueLabel(task, now)}
                {task.remind !== undefined && !task.alarm && !task.doneAt && (
                  <Bell className="size-2.5" aria-label={t('Reminder set')} />
                )}
              </span>
            )}
            {inToday &&
              !task.dueTime &&
              task.remind !== undefined &&
              !task.alarm &&
              !task.doneAt && <Bell className="size-2.5" aria-label={t('Reminder set')} />}
            {task.alarm && !task.doneAt && (
              <span
                className="inline-flex items-center gap-0.5 tabular-nums"
                title={t('Reminder set')}
                data-task-alarm-label
              >
                <Bell className="size-2.5" aria-hidden="true" />
                {alarmLabel(task.alarm, now)}
              </span>
            )}
            {task.repeat && (
              <span className="inline-flex items-center gap-0.5" title={repeatLabel(task.repeat)}>
                <Repeat className="size-2.5" aria-hidden="true" />
                {repeatLabel(task.repeat)}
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
          </div>
        )}
      </div>
    </li>
  );
}

/** The Tasks view: tasks grouped by deadline, and habits with their day grids. */
export function TasksView({
  state,
  request,
  workspaceId,
  onAddKey,
}: {
  state: PanelState;
  /** The open workspace: a project created while dictating goes there. */
  workspaceId?: string;
  /** Asks the view to open the editor for a new task, e.g. from a folder's menu. */
  request?: { draft: TaskDraft; at: number };
  /** Opens Settings → AI. */
  onAddKey: () => void;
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
  const view = useHabitView();
  const [habitText, setHabitText] = useState('');
  /** Only habits of this category, `''` for those without one; `undefined` shows every habit. */
  const [category, setCategory] = useState<string>();
  const [markDay, setMarkDay] = useState(today);
  // The picked day follows midnight, and returns to today once the row is hidden.
  useEffect(() => setMarkDay(today), [today, view.dayPicker]);
  const [filter, setFilter] = useState(ALL);
  const [quick, setQuick] = useState('');
  const [draft, setDraft] = useState<TaskDraft>();
  const [voice, setVoice] = useState(false);
  const [error, setError] = useState('');
  const { ticked, toggleTask } = useTicked(setError);
  /** The finished tasks a second click deletes. */
  const [clearing, setClearing] = useState(false);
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
  // Habits to quit come from Habit Wall, which shows them; Side Buddy has no view for them.
  const habits = store.tasks.filter((task) => task.kind === 'habit' && !task.quit);
  const part: DayPart = dayPartAt(view.dayParts, now);
  const categoryOrder = (name: string) => {
    const i = view.categories.findIndex((c) => c.name === name);
    return i < 0 ? Infinity : i;
  };
  const usedCategories = [...new Set(habits.flatMap((h) => (h.category ? [h.category] : [])))].sort(
    (a, b) => categoryOrder(a) - categoryOrder(b) || a.localeCompare(b),
  );
  const activeCategory =
    category === undefined || category === '' || usedCategories.includes(category)
      ? category
      : undefined;
  const shownHabits = arrangeHabits(
    habits,
    {
      sort: view.sort,
      filter: view.filter,
      text: view.showSearch ? habitText : '',
      part,
      ...(view.showCategories && activeCategory !== undefined ? { category: activeCategory } : {}),
    },
    today,
    range,
  );
  const sections = groupHabits(shownHabits, view.group, view.categories);
  const progress = todayProgress(habits, today);
  const day = view.dayPicker ? markDay : today;
  const [chipsRef, chipsFade] = useEdgeFade<HTMLDivElement>([usedCategories.join(), mode]);
  const sectionName = (key: string) =>
    view.group === 'timeOfDay'
      ? key
        ? partName(key as DayPart)
        : t('Any time')
      : key
        ? categoryLabel(key)
        : t('No category');
  // Only projects that hold tasks are offered, so the list stays short.
  const owners = [
    ...new Set(tasks.flatMap((task) => (nodes.has(task.nodeId!) ? task.nodeId! : []))),
  ];
  const filters = [
    { id: ALL, label: t('All') },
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
  // A task just ticked keeps its place until the tick can no longer be taken back.
  const groups = groupTasks(
    shown.map((task) => ticked.get(task.id)?.task ?? task),
    now,
  );
  const open = shown.filter((task) => !task.doneAt).length;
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
        <div
          className="flex items-center gap-0.5 rounded-lg bg-muted p-0.5"
          role="tablist"
          onKeyDown={arrowTabs}
        >
          {(
            [
              ['tasks', t('Tasks'), ''],
              ['habits', t('Habits'), progress.total ? `${progress.done}/${progress.total}` : ''],
            ] as const
          ).map(([value, name, count]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              tabIndex={mode === value ? 0 : -1}
              title={
                value === 'habits' && progress.total
                  ? t('{0} of {1} done today', [progress.done, progress.total])
                  : undefined
              }
              className="relative isolate flex h-6 items-center gap-1 rounded-md px-2 text-[11px] whitespace-nowrap text-muted-foreground aria-selected:text-foreground"
              onClick={() => setMode(value)}
            >
              {mode === value && <Pill id="tasks-mode" />}
              {name}
              {value === 'habits' && view.progressRing && progress.total > 0 && (
                <ProgressRing done={progress.done} total={progress.total} />
              )}
              {count && (
                <span className="text-[10px] tabular-nums">
                  {count}
                  {value === 'habits' && (
                    <span className="sr-only">
                      {' '}
                      {t('{0} of {1} done today', [progress.done, progress.total])}
                    </span>
                  )}
                </span>
              )}
            </button>
          ))}
        </div>
        {mode === 'tasks' && !owners.length ? (
          <span className="ml-auto" />
        ) : mode === 'tasks' ? (
          <SearchSelect
            label={t('Project')}
            value={activeFilter}
            onChange={setFilter}
            items={filters}
            align="end"
            className="ml-auto h-6 max-w-32 gap-1 border-transparent bg-transparent px-1.5 text-[11px] dark:bg-transparent"
          />
        ) : habits.length === 0 ? (
          <span className="ml-auto" />
        ) : (
          <>
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={t('Habit view options')}
                  title={t('Habit view options')}
                  data-habit-options-button
                  className="ml-auto inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <SlidersHorizontal className="size-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                collisionPadding={8}
                className="max-h-[min(75vh,var(--radix-popover-content-available-height))] w-72 overflow-y-auto overscroll-contain p-3 pb-0 [scrollbar-color:color-mix(in_oklab,var(--muted-foreground)_50%,transparent)_transparent] [scrollbar-width:thin]"
              >
                <HabitViewOptions view={view} onError={setError} range={range} onRange={setRange} />
                <div
                  aria-hidden="true"
                  className="pointer-events-none sticky bottom-0 -mx-3 h-8 bg-gradient-to-t from-popover to-transparent"
                />
              </PopoverContent>
            </Popover>
          </>
        )}
        <IconButton
          label={mode === 'habits' ? t('Dictate a task or habit') : t('Dictate a task')}
          onClick={() => setVoice(true)}
        >
          <Mic className="size-3.5" />
        </IconButton>
        {/* With no habits yet, the empty state's button is the one way to add. */}
        {!(mode === 'habits' && habits.length === 0) && (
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
        )}
        <GuideButton guide="tasks" />
      </div>
      {error && (
        <p role="alert" className="shrink-0 px-3 pt-1.5 text-[11px] text-destructive-text">
          {error}
        </p>
      )}
      <div className="relative min-h-0 flex-1 overflow-y-auto px-1.5 py-1.5">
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
                        'flex min-w-0 flex-1 items-center gap-1 rounded-md px-1.5 py-1 text-2xs font-medium',
                        group === 'overdue' ? 'text-destructive-text' : 'text-muted-foreground',
                      )}
                      onClick={() => setClosed((old) => ({ ...old, [group]: !isClosed }))}
                    >
                      <ChevronRight
                        className={cn('size-3 transition-transform', !isClosed && 'rotate-90')}
                      />
                      {groupName(group)}
                      <span className="font-normal tabular-nums">{list.length}</span>
                    </button>
                    {group === 'done' && !isClosed && (
                      <Button
                        size="xs"
                        variant="ghost"
                        className={cn(
                          'h-6 px-1.5 text-2xs',
                          clearing
                            ? 'bg-destructive/15 text-destructive-text hover:bg-destructive/25 hover:text-destructive-text'
                            : 'text-muted-foreground hover:text-destructive-text',
                        )}
                        onBlur={() => setClearing(false)}
                        onClick={() => {
                          if (!clearing) return setClearing(true);
                          setClearing(false);
                          act({ type: 'taskClearDone', ids: list.map((task) => task.id) });
                        }}
                      >
                        {clearing
                          ? t('Delete for good? ({0})', [list.length])
                          : t('Clear completed')}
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
                          inToday={group === 'today'}
                          leaving={ticked.get(task.id)}
                          onToggle={() =>
                            task.doneAt
                              ? act({ type: 'taskDone', id: task.id, done: false })
                              : toggleTask(task)
                          }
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
          <div
            className="flex flex-col items-center gap-2 px-6 py-12 text-center"
            data-habits-empty
          >
            <p className="text-sm font-medium">{t('No habits yet')}</p>
            <p className="text-[11px] leading-relaxed text-balance text-muted-foreground">
              {t('Add something you want to do regularly, and tick it off day by day.')}
            </p>
            <Button
              size="sm"
              className="mt-1 h-7 gap-1 px-3 text-xs"
              onClick={() => setDraft({ kind: 'habit' })}
            >
              <Plus className="size-3.5" />
              {t('New habit')}
            </Button>
            <HabitPixelImport className="flex flex-col items-center" />
          </div>
        ) : (
          <>
            {(view.showSearch || view.showSort || view.showFilter) && (
              <div className="flex flex-wrap items-center gap-1 px-0.5 pb-1.5">
                {view.showSearch && (
                  <div className="relative w-full min-w-0">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      value={habitText}
                      aria-label={t('Search habits')}
                      placeholder={t('Search habits')}
                      className="h-7 pl-6 text-xs"
                      onChange={(event) => setHabitText(event.target.value)}
                    />
                  </div>
                )}
                {view.showSort && (
                  <CompactSelect
                    label={t('Order')}
                    value={view.sort}
                    onChange={(sort) =>
                      void setHabitView({ sort: sort as typeof view.sort }).catch((e) =>
                        setError(errorOf(e)),
                      )
                    }
                    items={HABIT_SORTS.map((id) => ({ id, label: sortName(id) }))}
                    className="h-7! min-w-0 flex-1 text-[11px]!"
                  />
                )}
                {view.showFilter && (
                  <CompactSelect
                    label={t('Show')}
                    value={view.filter}
                    onChange={(value) =>
                      void setHabitView({ filter: value as typeof view.filter }).catch((e) =>
                        setError(errorOf(e)),
                      )
                    }
                    items={HABIT_FILTERS.map((id) => ({
                      id,
                      label: id === 'now' ? `${filterName(id)}: ${partName(part)}` : filterName(id),
                    }))}
                    className="h-7! min-w-0 flex-1 text-[11px]!"
                  />
                )}
              </div>
            )}
            {view.showCategories && usedCategories.length > 0 && (
              <div
                ref={chipsRef}
                style={fadeMask(chipsFade)}
                className="habit-scroll -mx-0.5 -mt-1 flex scroll-px-8 gap-1 overflow-x-auto px-1 pt-1 pb-1.5"
                role="group"
                aria-label={t('Category')}
                data-habit-categories
              >
                {[
                  undefined,
                  ...usedCategories,
                  ...(habits.some((h) => !h.category) ? [''] : []),
                ].map((name) => {
                  const icon = view.categories.find((c) => c.name === name)?.icon;
                  return (
                    <button
                      key={name ?? '*'}
                      type="button"
                      aria-pressed={activeCategory === name}
                      className="flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] text-muted-foreground aria-pressed:active-chip aria-pressed:text-foreground"
                      onClick={() => setCategory(name)}
                    >
                      {icon && <span aria-hidden="true">{icon}</span>}
                      {name === undefined
                        ? t('All')
                        : name === ''
                          ? t('No category')
                          : categoryLabel(name)}
                    </button>
                  );
                })}
              </div>
            )}
            {view.dayPicker && <DayPicker today={today} value={markDay} onChange={setMarkDay} />}
            {shownHabits.length === 0 && (
              <p className="px-3 py-6 text-center text-[11px] leading-relaxed text-muted-foreground">
                {t('No habits match.')}
              </p>
            )}
            {sections.map((section) => (
              <section
                key={section.key}
                aria-label={view.group !== 'none' ? sectionName(section.key) : undefined}
                className="pb-1.5"
              >
                {view.group !== 'none' && (
                  <h3 className="px-1.5 pb-1 text-2xs font-medium text-muted-foreground">
                    {sectionName(section.key)}
                    <span className="pl-1 font-normal tabular-nums">{section.habits.length}</span>
                  </h3>
                )}
                <ul
                  className={cn(
                    'px-0.5',
                    view.layout === 'grid'
                      ? 'grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-1.5'
                      : 'space-y-1.5',
                  )}
                >
                  {section.habits.map((habit) => {
                    const Item = view.layout === 'list' ? HabitRow : HabitCard;
                    return (
                      <Item
                        key={habit.id}
                        task={habit}
                        range={range}
                        today={today}
                        day={day}
                        now={now}
                        view={view}
                        icons={icons}
                        act={act}
                        onEdit={() => setDraft({ kind: 'habit', task: habit })}
                      />
                    );
                  })}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
      <TaskEditor draft={draft} state={state} icons={icons} onClose={() => setDraft(undefined)} />
      <VoiceTask
        open={voice}
        state={state}
        workspaceId={workspaceId}
        onClose={() => setVoice(false)}
        onAddKey={onAddKey}
        onMore={(next) => {
          setVoice(false);
          setMode(next.kind === 'habit' ? 'habits' : 'tasks');
          setDraft(next);
        }}
      />
    </div>
  );
}
