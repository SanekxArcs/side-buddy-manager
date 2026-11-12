import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  ChevronRight,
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
  habitPending,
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
  HABIT_LAYOUTS,
  HABIT_SORTS,
  todayProgress,
  type DayPart,
} from '../../core/habit-view';
import {
  setHabitView,
  taskRequest,
  useHabitView,
  useNow,
  useTaskStore,
} from '../../lib/use-tasks';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { useTaskIcons } from '../../lib/task-icons';
import { CompactSelect, IconButton } from '../CompactControls';
import { containerItems, SearchSelect } from '../SearchSelect';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Pill } from '../motion';
import {
  DayPicker,
  filterName,
  HabitCard,
  HabitRow,
  HabitViewOptions,
  LAYOUT_ICON,
  layoutName,
  partName,
  ProgressRing,
  sortName,
} from './HabitViews';
import { TaskEditor, type TaskDraft } from './TaskEditor';
import { TaskIcon } from './TaskIcon';
import { VoiceTask } from './VoiceTask';
import { alarmLabel, categoryLabel, dueLabel, repeatLabel } from './format';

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
  const habits = store.tasks.filter((task) => task.kind === 'habit');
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
  const LayoutIcon = LAYOUT_ICON[view.layout];
  const nextLayout =
    HABIT_LAYOUTS[(HABIT_LAYOUTS.indexOf(view.layout) + 1) % HABIT_LAYOUTS.length]!;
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
          <>
            {view.progressRing && progress.total > 0 && (
              <ProgressRing done={progress.done} total={progress.total} />
            )}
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
            <IconButton
              label={t('Layout: {0}. Switch to {1}', [layoutName(view.layout), layoutName(nextLayout)])}
              onClick={() =>
                void setHabitView({ layout: nextLayout }).catch((e) => setError(errorOf(e)))
              }
            >
              <LayoutIcon className="size-3.5" />
            </IconButton>
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={t('Habit view options')}
                  title={t('Habit view options')}
                  data-habit-options-button
                  className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <SlidersHorizontal className="size-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="max-h-[75vh] w-72 overflow-y-auto p-3">
                <HabitViewOptions view={view} onError={setError} />
              </PopoverContent>
            </Popover>
          </>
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
            {(view.showSearch || view.showSort || view.showFilter) && (
              <div className="flex items-center gap-1 px-0.5 pb-1.5">
                {view.showSearch && (
                  <div className="relative min-w-0 flex-1">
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
                    className={cn('h-7! text-[11px]!', !view.showSearch && 'flex-1')}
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
                    className={cn('h-7! text-[11px]!', !view.showSearch && 'flex-1')}
                  />
                )}
              </div>
            )}
            {view.showCategories && usedCategories.length > 0 && (
              <div
                className="habit-scroll flex gap-1 overflow-x-auto px-0.5 pb-1.5"
                role="radiogroup"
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
                      role="radio"
                      aria-checked={activeCategory === name}
                      className="flex h-6 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] text-muted-foreground aria-checked:border-primary aria-checked:bg-primary/15 aria-checked:text-foreground"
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
                {t('No habits match. Change the filter or the search.')}
              </p>
            )}
            {sections.map((section) => (
              <section
                key={section.key}
                aria-label={view.group !== 'none' ? sectionName(section.key) : undefined}
                className="pb-1.5"
              >
                {view.group !== 'none' && (
                  <h3 className="px-1.5 pb-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                    {sectionName(section.key)}
                    <span className="pl-1 font-normal tabular-nums opacity-70">
                      {section.habits.length}
                    </span>
                  </h3>
                )}
                <ul
                  className={cn(
                    'px-0.5',
                    view.layout === 'grid'
                      ? 'grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-1.5'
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
            {view.layout !== 'list' && (
              <p className="px-2 pt-1 text-[10px] leading-snug text-muted-foreground">
                {t(
                  'Click a square to mark that day. Right-click to skip it without breaking the streak.',
                )}
              </p>
            )}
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
