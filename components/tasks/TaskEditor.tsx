import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { errorOf, t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { COLOR_HEX, type Color, type PanelState } from '../../core/model';
import { dayKey, type Task, type TaskInput, type TaskPatch } from '../../core/tasks';
import { ensureNotifications, taskRequest } from '../../lib/use-tasks';
import { saveTaskIcon } from '../../lib/task-icons';
import { CompactSelect } from '../CompactControls';
import { containerItems, SearchSelect, type SearchItem } from '../SearchSelect';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { TaskIcon } from './TaskIcon';
import { remindLabel, repeatLabel, weekdayLabels } from './format';

/** What the dialog edits: an existing task, or the starting values of a new one. */
export type TaskDraft = {
  task?: Task;
  kind: 'task' | 'habit';
  nodeId?: string;
  title?: string;
  links?: NonNullable<Task['links']>;
  /** Starting values of a new task, e.g. what dictation understood. */
  preset?: TaskInput;
};
type Schedule = 'daily' | 'days' | 'weekly';
/** A custom reminder rings once on a day, every day, or on chosen weekdays. */
type AlarmMode = 'once' | 'daily' | 'days';
const NONE = 'none';
const CUSTOM = 'custom';
const WORKDAYS = [0, 1, 2, 3, 4];

const repeatValue = (repeat?: Task['repeat']) => (repeat ? `${repeat.unit}:${repeat.every}` : NONE);
const label = 'block space-y-1 text-[11px] font-medium text-muted-foreground';
/** Fixed width of a time field that sits beside a date: fits a 12-hour value ("10:48 PM", "오후 10:48"). */
const timeWidth = 'w-28 shrink-0';

function Segmented<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (value: T) => void;
  items: readonly (readonly [T, string])[];
}) {
  return (
    <div className="flex gap-0.5 rounded-lg bg-muted p-0.5">
      {items.map(([id, name]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          className="h-6 min-w-0 flex-1 truncate rounded-md px-1.5 text-[11px] text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
          onClick={() => onChange(id)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
/** Weekday toggles, Monday first; at least one day stays chosen. */
function Weekdays({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return (
    <div className="flex gap-1" role="group" aria-label={t('Chosen days')}>
      {weekdayLabels('short').map((name, i) => (
        <button
          key={i}
          type="button"
          aria-pressed={value.includes(i)}
          className="h-7 min-w-0 flex-1 rounded-md border text-[10px] text-muted-foreground aria-pressed:border-primary aria-pressed:bg-primary/15 aria-pressed:text-foreground"
          onClick={() =>
            onChange(
              value.includes(i)
                ? value.length > 1
                  ? value.filter((d) => d !== i)
                  : value
                : [...value, i],
            )
          }
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export function TaskEditor({
  draft,
  state,
  icons,
  onClose,
}: {
  draft?: TaskDraft;
  state: PanelState;
  icons: Record<string, string>;
  onClose: () => void;
}) {
  const task = draft?.task;
  const habit = draft?.kind === 'habit';
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [nodeId, setNodeId] = useState(NONE);
  const [priority, setPriority] = useState(NONE);
  const [due, setDue] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [remind, setRemind] = useState(NONE);
  const [repeat, setRepeat] = useState(NONE);
  const [remindAt, setRemindAt] = useState('');
  const [alarmMode, setAlarmMode] = useState<AlarmMode>('once');
  const [alarmDay, setAlarmDay] = useState('');
  const [alarmTime, setAlarmTime] = useState('');
  const [alarmDays, setAlarmDays] = useState<number[]>(WORKDAYS);
  const [schedule, setSchedule] = useState<Schedule>('daily');
  const [days, setDays] = useState<number[]>(WORKDAYS);
  const [weekly, setWeekly] = useState(3);
  const [goal, setGoal] = useState('1');
  const [unit, setUnit] = useState('');
  const [color, setColor] = useState<Color | undefined>();
  const [icon, setIcon] = useState('');
  const [links, setLinks] = useState<NonNullable<Task['links']>>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  /** Pictures uploaded in this dialog, shown before the task list re-reads them. */
  const [fresh, setFresh] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!draft) return;
    // A new task can start from values understood elsewhere, such as dictation.
    const from = task ?? draft.preset;
    setTitle(from?.title ?? draft.title ?? '');
    setNotes(from?.notes ?? '');
    setNodeId(from?.nodeId ?? draft.nodeId ?? NONE);
    setPriority(from?.priority ? String(from.priority) : NONE);
    setDue(from?.due ?? '');
    setDueTime(from?.dueTime ?? '');
    setRemind(from?.alarm ? CUSTOM : from?.remind === undefined ? NONE : String(from.remind));
    setAlarmMode(
      from?.alarm?.day ? 'once' : from?.alarm?.days ? 'days' : from?.alarm ? 'daily' : 'once',
    );
    setAlarmDay(from?.alarm?.day ?? '');
    setAlarmTime(from?.alarm?.time ?? '');
    setAlarmDays(from?.alarm?.days ?? WORKDAYS);
    setRepeat(repeatValue(from?.repeat));
    setRemindAt(from?.remindAt ?? '');
    setSchedule(from?.weekly ? 'weekly' : from?.days?.length ? 'days' : 'daily');
    setDays(from?.days?.length ? from.days : WORKDAYS);
    setWeekly(from?.weekly ?? 3);
    setGoal(String(from?.goal ?? 1));
    setUnit(from?.unit ?? '');
    setColor(from?.color);
    setIcon(from?.icon ?? '');
    setLinks(from?.links ?? draft.links ?? []);
    setError('');
    setConfirmDelete(false);
  }, [draft]);

  const containers = state.nodes.filter((n) => n.type !== 'tab' && !n.archived);
  const owner = state.nodes.find((n) => n.id === nodeId);
  const projects: SearchItem[] = [
    { id: NONE, label: t('No project') },
    // A task hung on a tab keeps that tab in the list.
    ...(owner?.type === 'tab' ? [{ id: owner.id, label: owner.customTitle || owner.title }] : []),
    ...containerItems(state, containers),
  ];
  const custom = remind === CUSTOM;
  const alarmReady = !!alarmTime && (alarmMode !== 'once' || !!alarmDay);
  const values = (): { input?: TaskInput; patch?: TaskPatch } => {
    const clean = <T,>(value: T | undefined | '') =>
      value === '' || value === undefined ? null : value;
    const goalNumber = Math.max(1, Math.min(100000, Math.round(Number(goal)) || 1));
    const [unitName, every] = repeat.split(':');
    const patch: TaskPatch = {
      title: title.trim(),
      notes: clean(notes.trim()),
      nodeId: nodeId === NONE || !owner ? null : nodeId,
      icon: clean(icon.trim()),
      color: color ?? null,
      links: links.length ? links : null,
      ...(habit
        ? {
            remindAt: clean(remindAt),
            days: schedule === 'days' && days.length && days.length < 7 ? [...days].sort() : null,
            weekly: schedule === 'weekly' ? weekly : null,
            goal: goalNumber > 1 ? goalNumber : null,
            unit: goalNumber > 1 ? clean(unit.trim()) : null,
          }
        : {
            priority: priority === NONE ? null : Number(priority),
            due: clean(due),
            dueTime: due ? clean(dueTime) : null,
            remind: !custom && due && remind !== NONE ? Number(remind) : null,
            alarm:
              custom && alarmReady
                ? {
                    time: alarmTime,
                    ...(alarmMode === 'once'
                      ? { day: alarmDay }
                      : alarmMode === 'days' && alarmDays.length < 7
                        ? { days: [...alarmDays].sort() }
                        : {}),
                  }
                : null,
            repeat:
              repeat === NONE
                ? null
                : { unit: unitName as 'day' | 'week' | 'month', every: Number(every) },
          }),
    };
    if (task) return { patch };
    // A new task carries only what is set.
    const input = Object.fromEntries(
      Object.entries({ kind: draft!.kind, ...patch }).filter(([, value]) => value !== null),
    ) as TaskInput;
    return { input };
  };
  const save = async () => {
    if (!title.trim()) {
      setError(t('Give the task a name.'));
      return;
    }
    if (!habit && custom && !alarmReady) {
      setError(t('Choose a day and a time for the reminder.'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { input, patch } = values();
      const wantsReminder = habit ? !!remindAt : custom || (!!due && remind !== NONE);
      // Asked inside the click, as Chrome requires; the task is saved either way.
      const allowed = wantsReminder ? await ensureNotifications() : true;
      if (task) await taskRequest({ type: 'taskEdit', id: task.id, patch: patch! });
      else await taskRequest({ type: 'taskCreate', task: input! });
      if (!allowed) {
        setError(
          t('Saved. Chrome did not allow notifications, so the reminder shows only in the panel.'),
        );
        setBusy(false);
        return;
      }
      onClose();
    } catch (e) {
      setError(errorOf(e));
    }
    setBusy(false);
  };
  const upload = async (file?: File) => {
    if (!file) return;
    try {
      const value = await saveTaskIcon(file);
      const reader = new FileReader();
      reader.onload = () =>
        setFresh((old) => ({ ...old, [value.slice(4)]: String(reader.result) }));
      reader.readAsDataURL(file);
      setIcon(value);
    } catch (e) {
      setError(errorOf(e));
    }
  };
  return (
    <Dialog open={!!draft} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="compact-dialog max-h-[calc(100%-24px)] overflow-y-auto">
        <DialogHeader className="gap-1 text-left">
          <DialogTitle className="text-sm">
            {task
              ? habit
                ? t('Edit habit')
                : t('Edit task')
              : habit
                ? t('New habit')
                : t('New task')}
          </DialogTitle>
          <DialogDescription className="text-[11px]">
            {habit
              ? t('Something you repeat and tick off day by day.')
              : t('Something to get done, with an optional deadline.')}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-2.5"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-base hover:bg-accent"
              aria-label={t('Upload a picture')}
              title={t('Upload a picture')}
              onClick={() => fileRef.current?.click()}
            >
              {icon ? (
                <TaskIcon icon={icon} icons={{ ...icons, ...fresh }} className="size-7 text-lg" />
              ) : (
                <ImagePlus className="size-4 text-muted-foreground" />
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                void upload(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
            <Input
              autoFocus
              value={title}
              maxLength={500}
              aria-label={habit ? t('Habit name') : t('Task name')}
              placeholder={habit ? t('Habit name') : t('Task name')}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="flex items-end gap-2">
            <label className={cn(label, 'w-20 shrink-0')}>
              {t('Emoji')}
              <Input
                value={icon.startsWith('img:') ? '' : icon}
                maxLength={8}
                placeholder="🎯"
                aria-label={t('Emoji')}
                onChange={(event) => setIcon(event.target.value)}
              />
            </label>
            {icon && (
              <Button type="button" size="xs" variant="ghost" onClick={() => setIcon('')}>
                {t('Remove icon')}
              </Button>
            )}
          </div>
          <label className={label}>
            {t('Project')}
            <SearchSelect
              label={t('Project')}
              value={projects.some((p) => p.id === nodeId) ? nodeId : NONE}
              onChange={setNodeId}
              items={projects}
              className="w-full"
            />
          </label>
          {habit ? (
            <>
              <div className={label}>
                {t('Schedule')}
                <Segmented
                  value={schedule}
                  onChange={setSchedule}
                  items={[
                    ['daily', t('Every day')],
                    ['days', t('Chosen days')],
                    ['weekly', t('Times a week')],
                  ]}
                />
              </div>
              {schedule === 'days' && <Weekdays value={days} onChange={setDays} />}
              {schedule === 'weekly' && (
                <label className={label}>
                  {t('How many times a week')}
                  <CompactSelect
                    label={t('How many times a week')}
                    value={String(weekly)}
                    onChange={(value) => setWeekly(Number(value))}
                    items={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: String(n), label: String(n) }))}
                    className="w-full"
                  />
                </label>
              )}
              <div className="flex gap-2">
                <label className={cn(label, 'flex-1')}>
                  {t('Daily amount')}
                  <Input
                    type="number"
                    min={1}
                    max={100000}
                    value={goal}
                    aria-label={t('Daily amount')}
                    onChange={(event) => setGoal(event.target.value)}
                  />
                </label>
                <label className={cn(label, 'flex-1')}>
                  {t('Unit')}
                  <Input
                    value={unit}
                    maxLength={24}
                    disabled={!(Number(goal) > 1)}
                    placeholder={t('glasses')}
                    aria-label={t('Unit')}
                    onChange={(event) => setUnit(event.target.value)}
                  />
                </label>
              </div>
              <label className={label}>
                {t('Remind me at')}
                <div className="flex items-center gap-1">
                  <Input
                    type="time"
                    value={remindAt}
                    aria-label={t('Remind me at')}
                    onChange={(event) => setRemindAt(event.target.value)}
                  />
                  {remindAt && (
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={t('No reminder')}
                      onClick={() => setRemindAt('')}
                    >
                      <X />
                    </Button>
                  )}
                </div>
              </label>
            </>
          ) : (
            <>
              <div className="flex gap-2">
                <label className={cn(label, 'min-w-0 flex-1')}>
                  {t('Deadline')}
                  <Input
                    type="date"
                    value={due}
                    aria-label={t('Deadline')}
                    onChange={(event) => setDue(event.target.value)}
                  />
                </label>
                <label className={cn(label, timeWidth)}>
                  {t('Time')}
                  <Input
                    type="time"
                    value={dueTime}
                    disabled={!due}
                    aria-label={t('Time')}
                    onChange={(event) => setDueTime(event.target.value)}
                  />
                </label>
              </div>
              {due && (
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  className="-mt-1 h-5 px-1 text-[10px] text-muted-foreground"
                  onClick={() => {
                    setDue('');
                    setDueTime('');
                  }}
                >
                  {t('Clear deadline')}
                </Button>
              )}
              <div className="flex gap-2">
                <label className={cn(label, 'min-w-0 flex-1')}>
                  {t('Reminder')}
                  <CompactSelect
                    label={t('Reminder')}
                    value={custom || due ? remind : NONE}
                    onChange={(value) => {
                      setRemind(value);
                      if (value !== CUSTOM) return;
                      // Start from something sensible: the deadline day, or today.
                      if (!alarmDay) setAlarmDay(due || dayKey(Date.now()));
                      if (!alarmTime) setAlarmTime(dueTime || '09:00');
                    }}
                    items={[
                      { id: NONE, label: t('No reminder') },
                      // Counted back from the deadline, so offered once there is one.
                      ...(due
                        ? [
                            { id: '0', label: t('At the deadline') },
                            { id: '10', label: t('10 minutes before') },
                            { id: '60', label: t('1 hour before') },
                            { id: '1440', label: t('1 day before') },
                            { id: '2880', label: t('2 days before') },
                            { id: '10080', label: t('1 week before') },
                            // A dictated offset outside the list stays choosable.
                            ...(['0', '10', '60', '1440', '2880', '10080', NONE, CUSTOM].includes(
                              remind,
                            )
                              ? []
                              : [{ id: remind, label: remindLabel(Number(remind)) }]),
                          ]
                        : []),
                      { id: CUSTOM, label: t('Custom…') },
                    ]}
                    className="w-full"
                  />
                </label>
                <label className={cn(label, 'min-w-0 flex-1')}>
                  {t('Priority')}
                  <CompactSelect
                    label={t('Priority')}
                    value={priority}
                    onChange={setPriority}
                    items={[
                      { id: NONE, label: t('No priority') },
                      { id: '4', label: t('Urgent') },
                      { id: '3', label: t('High') },
                      { id: '2', label: t('Normal') },
                      { id: '1', label: t('Low') },
                    ]}
                    className="w-full"
                  />
                </label>
              </div>
              {custom && (
                <div className="space-y-2 rounded-lg bg-muted/50 p-2" data-task-alarm>
                  <Segmented
                    value={alarmMode}
                    onChange={setAlarmMode}
                    items={[
                      ['once', t('Once')],
                      ['daily', t('Every day')],
                      ['days', t('Chosen days')],
                    ]}
                  />
                  {alarmMode === 'days' && <Weekdays value={alarmDays} onChange={setAlarmDays} />}
                  <div className="flex gap-2">
                    {alarmMode === 'once' && (
                      <label className={cn(label, 'min-w-0 flex-1')}>
                        {t('Day')}
                        <Input
                          type="date"
                          value={alarmDay}
                          aria-label={t('Reminder day')}
                          onChange={(event) => setAlarmDay(event.target.value)}
                        />
                      </label>
                    )}
                    <label className={cn(label, alarmMode === 'once' ? timeWidth : 'flex-1')}>
                      {t('Time')}
                      <Input
                        type="time"
                        value={alarmTime}
                        aria-label={t('Reminder time')}
                        onChange={(event) => setAlarmTime(event.target.value)}
                      />
                    </label>
                  </div>
                  {alarmMode !== 'once' && (
                    <p className="text-[10px] leading-snug font-normal text-muted-foreground">
                      {t('Reminds you until the task is done.')}
                    </p>
                  )}
                </div>
              )}
              {due && !custom && remind !== NONE && !dueTime && (
                <p className="text-[10px] leading-snug text-muted-foreground">
                  {t('Without a time, the reminder counts from 09:00 on the deadline day.')}
                </p>
              )}
              <label className={label}>
                {t('Repeat')}
                <CompactSelect
                  label={t('Repeat')}
                  value={repeat}
                  onChange={setRepeat}
                  items={[
                    { id: NONE, label: t('Does not repeat') },
                    { id: 'day:1', label: t('Every day') },
                    { id: 'week:1', label: t('Every week') },
                    { id: 'week:2', label: t('Every {0} weeks', [2]) },
                    { id: 'month:1', label: t('Every month') },
                    // A rhythm outside the list (dictated, or from a backup) stays choosable.
                    ...([NONE, 'day:1', 'week:1', 'week:2', 'month:1'].includes(repeat)
                      ? []
                      : [
                          {
                            id: repeat,
                            label: repeatLabel({
                              unit: repeat.split(':')[0] as 'day' | 'week' | 'month',
                              every: Number(repeat.split(':')[1]),
                            }),
                          },
                        ]),
                  ]}
                  className="w-full"
                />
              </label>
            </>
          )}
          <div className={label}>
            {t('Colour')}
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(COLOR_HEX) as Color[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-label={t(value)}
                  aria-pressed={color === value}
                  className="size-5 rounded-full ring-offset-2 ring-offset-popover aria-pressed:ring-2 aria-pressed:ring-foreground"
                  style={{ backgroundColor: COLOR_HEX[value] }}
                  onClick={() => setColor(color === value ? undefined : value)}
                />
              ))}
            </div>
          </div>
          <label className={label}>
            {t('Notes')}
            <textarea
              value={notes}
              maxLength={5000}
              rows={3}
              aria-label={t('Notes')}
              className="block w-full resize-y rounded-md border bg-transparent p-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
          {links.length > 0 && (
            <div className={label}>
              {t('Linked pages')}
              <ul className="space-y-0.5">
                {links.map((link, i) => (
                  <li
                    key={link.url + i}
                    className="flex items-center gap-1 text-xs text-foreground"
                  >
                    <span className="min-w-0 flex-1 truncate" title={link.url}>
                      {link.title || link.url}
                    </span>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={t('Remove link')}
                      onClick={() => setLinks(links.filter((_, index) => index !== i))}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {error && (
            <p role="alert" className="text-[11px] text-destructive">
              {error}
            </p>
          )}
          <div className="flex items-center gap-2 pt-1">
            {task && (
              <Button
                type="button"
                size="sm"
                variant={confirmDelete ? 'destructive' : 'ghost'}
                className="h-7 gap-1 px-2 text-xs"
                disabled={busy}
                onClick={() => {
                  if (!confirmDelete) return setConfirmDelete(true);
                  setBusy(true);
                  void taskRequest({ type: 'taskDelete', id: task.id })
                    .then(onClose)
                    .catch((e) => setError(errorOf(e)))
                    .finally(() => setBusy(false));
                }}
              >
                <Trash2 className="size-3.5" />
                {confirmDelete ? t('Delete for good?') : t('Delete')}
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="ml-auto h-7 px-2 text-xs"
              onClick={onClose}
            >
              {t('Cancel')}
            </Button>
            <Button type="submit" size="sm" className="h-7 px-3 text-xs" disabled={busy}>
              {task ? t('Save') : t('Create')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
