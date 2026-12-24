import { useEffect, useRef, useState } from 'react';
import { Smile, Trash2, Upload, X } from 'lucide-react';
import { errorOf, t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { type PanelState } from '../../core/model';
import { dayKey, type Task, type TaskInput, type TaskPatch } from '../../core/tasks';
import { ensureNotifications, taskRequest, useNow } from '../../lib/use-tasks';
import { saveTaskIcon } from '../../lib/task-icons';
import { CompactSelect } from '../CompactControls';
import { containerItems, SearchSelect, type SearchItem } from '../SearchSelect';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { TaskIcon } from './TaskIcon';
import { remindLabel, repeatLabel } from './format';
import {
  ColorPicker,
  HabitFields,
  habitForm,
  habitFormError,
  habitPatch,
  label,
  Segmented,
  Weekdays,
  type HabitForm,
} from './HabitFields';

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
/** A custom reminder rings once on a day, every day, or on chosen weekdays. */
type AlarmMode = 'once' | 'daily' | 'days';
const NONE = 'none';
const CUSTOM = 'custom';
const WORKDAYS = [0, 1, 2, 3, 4];

const repeatValue = (repeat?: Task['repeat']) => (repeat ? `${repeat.unit}:${repeat.every}` : NONE);
/** Fixed width of a time field that sits beside a date: fits a 12-hour value ("10:48 PM", "오후 10:48"). */
const timeWidth = 'w-28 shrink-0';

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
  const [alarmMode, setAlarmMode] = useState<AlarmMode>('once');
  const [alarmDay, setAlarmDay] = useState('');
  const [alarmTime, setAlarmTime] = useState('');
  const [alarmDays, setAlarmDays] = useState<number[]>(WORKDAYS);
  const [form, setForm] = useState<HabitForm>(() => habitForm());
  const [color, setColor] = useState<Task['color'] | undefined>();
  const now = useNow();
  const [icon, setIcon] = useState('');
  const [links, setLinks] = useState<NonNullable<Task['links']>>([]);
  const [error, setError] = useState('');
  const [nameMissing, setNameMissing] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [iconOpen, setIconOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  /** Pictures uploaded in this dialog, shown before the task list re-reads them. */
  const [fresh, setFresh] = useState<Record<string, string>>({});
  // With something changed, only the dialog's own buttons close it: a stray click or Esc must
  // not throw it away. The focus goes to Cancel, to show the way out.
  const current = JSON.stringify([
    [title, notes, nodeId, priority, due, dueTime, remind, repeat, icon, color],
    [alarmMode, alarmDay, alarmTime, alarmDays, form, links],
  ]);
  const [filled, setFilled] = useState(0);
  const start = useRef(current);
  useEffect(() => {
    start.current = current;
  }, [filled]);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const keep = (event: Event) => {
    if (current === start.current && !draft?.preset) return;
    event.preventDefault();
    cancelRef.current?.focus();
  };
  useEffect(() => {
    setFilled((count) => count + 1);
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
    setForm(habitForm(from));
    setColor(from?.color ?? (draft.kind === 'habit' && !task ? 'green' : undefined));
    setIcon(from?.icon ?? '');
    setLinks(from?.links ?? draft.links ?? []);
    setError('');
    setNameMissing(false);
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
    const [unitName, every] = repeat.split(':');
    const patch: TaskPatch = {
      title: title.trim(),
      notes: clean(notes.trim()),
      nodeId: nodeId === NONE || !owner ? null : nodeId,
      icon: clean(icon.trim()),
      color: color ?? null,
      links: links.length ? links : null,
      ...(habit
        ? habitPatch(form)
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
      setNameMissing(true);
      nameRef.current?.focus();
      return;
    }
    const formError = habit ? habitFormError(form) : undefined;
    if (formError) {
      setError(formError);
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
      const wantsReminder = habit ? !!form.remindAt : custom || (!!due && remind !== NONE);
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
  const projectField = (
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
  );
  const colourField = (
    <div className={label}>
      {t('Colour')}
      <ColorPicker value={color} onChange={setColor} required={habit} />
    </div>
  );
  const notesField = (
    <label className={label}>
      {t('Notes')}
      <textarea
        value={notes}
        maxLength={5000}
        rows={3}
        aria-label={t('Notes')}
        className="block w-full resize-y rounded-md border border-input bg-transparent px-2.5 py-2 text-xs font-normal text-foreground outline-none placeholder:text-muted-foreground dark:bg-input/20 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
        onChange={(event) => setNotes(event.target.value)}
      />
    </label>
  );
  return (
    <Dialog open={!!draft} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="compact-dialog max-h-[calc(100%-24px)] scroll-pb-16 overflow-y-auto"
        onEscapeKeyDown={keep}
        onInteractOutside={keep}
      >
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
          <DialogDescription className="sr-only">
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
            <Popover open={iconOpen} onOpenChange={setIconOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-icon-button
                  className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-base hover:bg-accent"
                  aria-label={t('Icon')}
                  title={t('Icon')}
                >
                  {icon ? (
                    <TaskIcon
                      icon={icon}
                      icons={{ ...icons, ...fresh }}
                      className="size-7 text-lg"
                    />
                  ) : (
                    <Smile className="size-4 text-muted-foreground" />
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" collisionPadding={8} className="w-56 space-y-2 p-2">
                <label className={label}>
                  {t('Emoji')}
                  <Input
                    value={icon.startsWith('img:') ? '' : icon}
                    maxLength={8}
                    placeholder="🎯"
                    aria-label={t('Emoji')}
                    className="h-7 text-sm"
                    onChange={(event) => setIcon(event.target.value)}
                  />
                </label>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    className="h-7 flex-1 gap-1 text-2xs"
                    onClick={() => {
                      setIconOpen(false);
                      fileRef.current?.click();
                    }}
                  >
                    <Upload className="size-3" />
                    {t('Upload a picture')}
                  </Button>
                  {icon && (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="h-7 gap-1 text-2xs text-muted-foreground"
                      onClick={() => {
                        setIcon('');
                        setIconOpen(false);
                      }}
                    >
                      <X className="size-3" />
                      {t('Remove')}
                    </Button>
                  )}
                </div>
              </PopoverContent>
            </Popover>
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
              ref={nameRef}
              autoFocus
              value={title}
              maxLength={500}
              aria-label={habit ? t('Habit name') : t('Task name')}
              placeholder={habit ? t('Habit name') : t('Task name')}
              aria-invalid={nameMissing || undefined}
              aria-describedby={nameMissing ? 'task-name-error' : undefined}
              className={cn(nameMissing && 'border-destructive')}
              onChange={(event) => {
                setTitle(event.target.value);
                if (event.target.value.trim()) setNameMissing(false);
              }}
            />
          </div>
          {nameMissing && (
            <p id="task-name-error" role="alert" className="-mt-1 text-2xs text-destructive-text">
              {habit ? t('Give the habit a name.') : t('Give the task a name.')}
            </p>
          )}
          {!habit && projectField}
          {habit ? (
            <HabitFields
              form={form}
              onChange={setForm}
              task={task}
              today={dayKey(now)}
              now={now}
              onError={setError}
              appearance={colourField}
              extra={
                <>
                  {projectField}
                  {notesField}
                </>
              }
              moreOpen={!!task && (nodeId !== NONE || !!notes)}
            />
          ) : (
            <>
              <div className="flex gap-2">
                <label className={cn(label, 'min-w-0 flex-1')}>
                  <span className="relative flex items-center">
                    {t('Deadline')}
                    {due && (
                      <button
                        type="button"
                        aria-label={t('Clear deadline')}
                        title={t('Clear deadline')}
                        className="absolute -top-1 right-0 rounded p-1 text-muted-foreground hover:text-foreground"
                        onClick={(event) => {
                          event.preventDefault();
                          setDue('');
                          setDueTime('');
                        }}
                      >
                        <X className="size-3" />
                      </button>
                    )}
                  </span>
                  <Input
                    type="date"
                    value={due}
                    aria-label={t('Deadline')}
                    onChange={(event) => setDue(event.target.value)}
                  />
                </label>
                <label className={cn(label, 'min-w-0 flex-1')}>
                  {t('Time')}
                  <Input
                    type="time"
                    value={dueTime}
                    disabled={!due}
                    title={due ? undefined : t('Set a deadline first')}
                    aria-label={t('Time')}
                    onChange={(event) => setDueTime(event.target.value)}
                  />
                </label>
              </div>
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
                            ...[0, 10, 60, 1440, 2880, 10080].map((m) => ({
                              id: String(m),
                              label: remindLabel(m),
                            })),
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
          {!habit && notesField}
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
            <p role="alert" className="text-2xs text-destructive-text">
              {error}
            </p>
          )}
          <div className="sticky -bottom-6 z-10 -mx-6 -mb-6 flex items-center gap-2 border-t border-border bg-popover px-6 py-3">
            {task && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onBlur={() => setConfirmDelete(false)}
                className={cn(
                  '-ml-2.5 h-7 gap-1 text-xs',
                  confirmDelete
                    ? 'bg-destructive/10 text-destructive-text hover:bg-destructive/10 hover:text-destructive-text dark:hover:bg-destructive/10'
                    : 'text-muted-foreground hover:text-destructive-text',
                )}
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
              ref={cancelRef}
              type="button"
              size="sm"
              variant="ghost"
              className="ml-auto h-7 px-2 text-xs"
              onClick={onClose}
            >
              {t('Cancel')}
            </Button>
            <Button
              type="submit"
              size="sm"
              className="h-7 px-3 text-xs"
              disabled={busy || !title.trim()}
            >
              {task ? t('Save') : t('Create')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
