import { useEffect, useRef, useState } from 'react';
import { Bell, FolderPlus, KeyRound, Mic, Repeat, RotateCcw } from 'lucide-react';
import { currentLanguage, errorOf, t } from '../../lib/i18n';
import { request } from '../../lib/panel-request';
import type { PanelState } from '../../core/model';
import { understandSpeech, voiceProjects, type VoiceTask as Heard } from '../../core/task-voice';
import { dueState, type TaskInput } from '../../core/tasks';
import {
  ensureNotifications,
  LANGUAGE_NAMES,
  taskRequest,
  useNow,
  useVoiceLanguage,
} from '../../lib/use-tasks';
import { askForMic, micAccess, record, voiceSettings, type Recording } from '../../lib/voice';
import { containerItems, SearchSelect, type SearchItem } from '../SearchSelect';
import { cn } from '../../lib/utils';
import { Callout } from '../bookmarks/ui/misc';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { dueLabel, remindLabel, repeatLabel } from './format';
import { dueClass } from './TasksView';
import type { TaskDraft } from './TaskEditor';

type Phase = 'setup' | 'starting' | 'access' | 'listening' | 'thinking' | 'review' | 'failed';
const NONE = 'none';
const priorityName = (priority: number) =>
  priority === 4
    ? t('Urgent')
    : priority === 3
      ? t('High')
      : priority === 2
        ? t('Normal')
        : t('Low');

/**
 * Dictating a task: listens, shows the words as they are heard, asks Gemini to split them
 * into project, task and deadline, and creates the task once the user agrees with the result.
 */
export function VoiceTask({
  open,
  state,
  workspaceId,
  onClose,
  onMore,
  onAddKey,
}: {
  open: boolean;
  state: PanelState;
  /** Where a project that does not exist yet is created. */
  workspaceId?: string;
  onClose: () => void;
  /** Hands the understood task to the full editor. */
  onMore: (draft: TaskDraft) => void;
  /** Opens Settings → AI, where the key goes. */
  onAddKey: () => void;
}) {
  const now = useNow();
  const [phase, setPhase] = useState<Phase>('starting');
  const [live, setLive] = useState('');
  const [level, setLevel] = useState(0);
  const [error, setError] = useState('');
  const [heard, setHeard] = useState<Heard>();
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [nodeId, setNodeId] = useState(NONE);
  const [busy, setBusy] = useState(false);
  const recording = useRef<Recording | undefined>(undefined);
  const liveRef = useRef('');
  /** Bumped on every start and close, so a late answer from an older attempt is dropped. */
  const attempt = useRef(0);
  const abort = useRef<AbortController | undefined>(undefined);
  // The language spoken can differ from the language of the interface.
  const chosen = useVoiceLanguage();
  const language = chosen === 'auto' ? currentLanguage() : chosen;
  const spoken = useRef(language);
  spoken.current = language;

  const fail = (e: unknown) => {
    setError(errorOf(e));
    setPhase('failed');
  };
  const understand = async (audio: Awaited<ReturnType<Recording['stop']>>, typed?: string) => {
    const run = ++attempt.current;
    setPhase('thinking');
    setError('');
    try {
      const result = await understandSpeech(await voiceSettings(), {
        projects: voiceProjects(state),
        now: Date.now(),
        language: spoken.current,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        text: typed ?? liveRef.current,
        audio,
      });
      if (run !== attempt.current) return;
      setHeard(result);
      setText(result.transcript);
      setTitle(result.task.title);
      setNodeId(result.task.nodeId ?? NONE);
      setPhase('review');
    } catch (e) {
      if (run === attempt.current) fail(e);
    }
  };
  const finish = async () => {
    const current = recording.current;
    recording.current = undefined;
    if (!current) return;
    setPhase('thinking');
    const audio = await current.stop().catch(() => undefined);
    if (!audio && !liveRef.current) {
      fail(Error('Nothing was heard. Try again a little louder.'));
      return;
    }
    await understand(audio);
  };
  const listen = async () => {
    const run = ++attempt.current;
    abort.current?.abort();
    const control = (abort.current = new AbortController());
    recording.current?.cancel();
    recording.current = undefined;
    liveRef.current = '';
    setLive('');
    setLevel(0);
    setError('');
    setHeard(undefined);
    setPhase('starting');
    try {
      // Checked first, so a missing key is said before the microphone is asked for.
      try {
        await voiceSettings();
      } catch {
        // Nothing to retry: there is no key yet, or Chrome may not reach Gemini.
        if (run === attempt.current) setPhase('setup');
        return;
      }
      if ((await micAccess()) !== 'granted') {
        setPhase('access');
        if (!(await askForMic(control.signal))) {
          if (run === attempt.current)
            fail(Error('The microphone is not allowed. Allow it and try again.'));
          return;
        }
      }
      if (run !== attempt.current) return;
      const started = await record({
        language: spoken.current,
        onLevel: setLevel,
        onText: (value) => {
          liveRef.current = value;
          setLive(value);
        },
        onLimit: () => void finish(),
      });
      if (run !== attempt.current) {
        started.cancel();
        return;
      }
      recording.current = started;
      setPhase('listening');
    } catch (e) {
      if (run !== attempt.current) return;
      fail(
        e instanceof DOMException
          ? Error('The microphone is not allowed. Allow it and try again.')
          : e,
      );
    }
  };
  useEffect(() => {
    if (open) void listen();
    return () => {
      attempt.current++;
      abort.current?.abort();
      recording.current?.cancel();
      recording.current = undefined;
    };
  }, [open]);

  const containers = state.nodes.filter((n) => n.type !== 'tab' && !n.archived);
  const projects: SearchItem[] = [
    { id: NONE, label: t('No project') },
    ...containerItems(state, containers),
  ];
  const project = projects.some((p) => p.id === nodeId) ? nodeId : NONE;
  const task = (): TaskInput => {
    const { nodeId: _, ...rest } = heard!.task;
    return { ...rest, title: title.trim(), ...(project !== NONE ? { nodeId: project } : {}) };
  };
  const createProject = async () => {
    const name = heard?.missingProject;
    if (!name || !workspaceId) return;
    setBusy(true);
    setError('');
    try {
      const before = new Set(state.nodes.map((n) => n.id));
      const next = await request({
        type: 'create',
        kind: 'folder',
        parentId: workspaceId,
        title: name,
      });
      const made =
        typeof next === 'object'
          ? next.nodes.find((n) => !before.has(n.id) && n.type === 'folder' && n.title === name)
          : undefined;
      if (made) setNodeId(made.id);
      setHeard((old) => old && { ...old, missingProject: undefined });
    } catch (e) {
      setError(errorOf(e));
    }
    setBusy(false);
  };
  const create = async () => {
    if (!title.trim()) {
      setError(t('Give the task a name.'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const input = task();
      // Asked inside the click, as Chrome requires; the task is saved either way.
      if (input.remind !== undefined || input.remindAt) await ensureNotifications();
      await taskRequest({ type: 'taskCreate', task: input });
      onClose();
    } catch (e) {
      setError(errorOf(e));
    }
    setBusy(false);
  };
  const footer =
    'sticky -bottom-6 z-10 -mx-6 -mb-6 flex max-w-none flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-border bg-popover px-6 py-3';
  const hint = (
    <div className="text-[11px] leading-relaxed text-muted-foreground">
      <p className="font-medium text-foreground">{t('How to say it')}</p>
      <p>{t('Project first, then the task, then the deadline:')}</p>
      <p>
        {t(
          '“Project Website. Send the report to the client. Tomorrow at three, remind me an hour before.”',
        )}
      </p>
    </div>
  );
  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent
        className="compact-dialog max-h-[calc(100%-24px)] overflow-y-auto"
        data-voice={phase}
      >
        <DialogHeader className="gap-1 text-left">
          <DialogTitle className="text-sm">{t('Dictate a task')}</DialogTitle>
          <DialogDescription className="text-[11px]">
            {phase === 'review'
              ? t('Check what was understood, then create the task.')
              : t('Say it in one go; Gemini sorts out the project, the task and the deadline.')}
          </DialogDescription>
        </DialogHeader>
        {phase === 'setup' && (
          <Callout
            icon={<KeyRound />}
            actionBelow
            action={
              <Button
                size="xs"
                className="h-7"
                onClick={() => {
                  onClose();
                  onAddKey();
                }}
              >
                {t('Add Gemini key')}
              </Button>
            }
          >
            {t('Add a Gemini key and allow access to Gemini to use dictation.')}
          </Callout>
        )}
        {phase === 'starting' && (
          <p className="py-4 text-center text-xs text-muted-foreground" role="status">
            {t('Loading…')}
          </p>
        )}
        {phase === 'access' && (
          <p className="py-4 text-center text-xs text-muted-foreground" role="status">
            {t('Allow the microphone in the small window that opened.')}
          </p>
        )}
        {phase === 'listening' && (
          <>
            <div className="flex flex-col items-center gap-2 py-1">
              <div className="relative flex size-16 items-center justify-center" aria-hidden="true">
                <span
                  className="absolute inset-0 rounded-full bg-destructive/25 transition-transform duration-100"
                  style={{ transform: `scale(${0.7 + Math.min(1, level * 2.5) * 0.5})` }}
                />
                <span className="relative flex size-10 items-center justify-center rounded-full bg-destructive text-background">
                  <Mic className="size-5" />
                </span>
              </div>
              <p className="text-[11px] font-medium" role="status">
                {t('Listening…')}
                <span className="ml-1 font-normal text-muted-foreground" data-voice-language>
                  {LANGUAGE_NAMES[language]}
                </span>
              </p>
            </div>
            <p
              data-voice-live
              aria-live="polite"
              className="min-h-14 rounded-lg border px-2.5 py-2 text-xs leading-relaxed"
            >
              {live || (
                <span className="text-muted-foreground">{t('Your words will appear here.')}</span>
              )}
            </p>
            {hint}
            <div className={footer}>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto h-7 px-2 text-xs"
                onClick={onClose}
              >
                {t('Cancel')}
              </Button>
              <Button size="sm" className="h-7 px-3 text-xs" onClick={() => void finish()}>
                {t('Done')}
              </Button>
            </div>
          </>
        )}
        {phase === 'thinking' && (
          <div className="space-y-2 py-2" role="status">
            <p className="text-center text-xs text-muted-foreground">{t('Working it out…')}</p>
            {live && (
              <p className="rounded-lg border px-2.5 py-2 text-xs leading-relaxed">{live}</p>
            )}
          </div>
        )}
        {phase === 'failed' && (
          <>
            <p role="alert" className="text-xs text-destructive-text">
              {error}
            </p>
            {hint}
            <div className={footer}>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto h-7 px-2 text-xs"
                onClick={onClose}
              >
                {t('Cancel')}
              </Button>
              <Button size="sm" className="h-7 gap-1 px-3 text-xs" onClick={() => void listen()}>
                <Mic className="size-3" /> {t('Try again')}
              </Button>
            </div>
          </>
        )}
        {phase === 'review' && heard && (
          <form
            className="space-y-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              void create();
            }}
          >
            <label className="block space-y-1 text-[11px] font-medium text-muted-foreground">
              {t('Heard')}
              <textarea
                value={text}
                rows={2}
                maxLength={2000}
                aria-label={t('Heard')}
                className="block w-full resize-none rounded-md border border-input bg-transparent px-2.5 py-1.5 text-xs font-normal text-foreground outline-none placeholder:text-muted-foreground dark:bg-input/20 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
                onChange={(event) => setText(event.target.value)}
              />
            </label>
            {text.trim() !== heard.transcript && text.trim() && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => void understand(undefined, text.trim())}
              >
                {t('Understand the corrected text')}
              </Button>
            )}
            <label className="block space-y-1 text-[11px] font-medium text-muted-foreground">
              {heard.task.kind === 'habit' ? t('Habit name') : t('Task name')}
              <Input
                value={title}
                maxLength={500}
                aria-label={heard.task.kind === 'habit' ? t('Habit name') : t('Task name')}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <p
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground"
              data-voice-details
            >
              {heard.task.kind === 'habit' && <span>{t('Habit')}</span>}
              {heard.task.due ? (
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 rounded px-1 py-px font-medium tabular-nums',
                    dueClass(dueState({ due: heard.task.due, dueTime: heard.task.dueTime }, now)),
                  )}
                >
                  {dueLabel({ due: heard.task.due, dueTime: heard.task.dueTime }, now)}
                </span>
              ) : (
                heard.task.kind !== 'habit' && <span>{t('No deadline')}</span>
              )}
              {(heard.task.remind !== undefined || heard.task.remindAt) && (
                <span className="inline-flex items-center gap-0.5">
                  <Bell className="size-3" aria-label={t('Reminder')} />
                  {heard.task.remindAt ?? remindLabel(heard.task.remind!)}
                </span>
              )}
              {heard.task.repeat && (
                <span className="inline-flex items-center gap-0.5">
                  <Repeat className="size-3" aria-hidden="true" />
                  {repeatLabel(heard.task.repeat)}
                </span>
              )}
              {!!heard.task.priority && heard.task.priority >= 3 && (
                <span className="font-medium text-foreground">
                  {priorityName(heard.task.priority)}
                </span>
              )}
            </p>
            <label className="block space-y-1 text-[11px] font-medium text-muted-foreground">
              {t('Project')}
              <SearchSelect
                label={t('Project')}
                value={project}
                onChange={setNodeId}
                items={projects}
                className="w-full"
              />
            </label>
            {heard.missingProject && project === NONE && (
              <div
                data-voice-missing
                className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-md bg-warning/10 py-1.5 pr-1.5 pl-2.5 text-[11px]"
              >
                <p>{t('No project “{0}” yet.', [heard.missingProject])}</p>
                {workspaceId && (
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    className="ml-auto h-6 gap-1 text-[11px] hover:bg-warning/15"
                    disabled={busy}
                    onClick={() => void createProject()}
                  >
                    <FolderPlus className="size-3" />
                    {t('Create project')}
                  </Button>
                )}
              </div>
            )}
            {error && (
              <p role="alert" className="text-[11px] text-destructive-text">
                {error}
              </p>
            )}
            <div className={footer}>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="-ml-2.5 h-7 gap-1 text-xs text-muted-foreground"
                onClick={() => void listen()}
              >
                <RotateCcw className="size-3" />
                {t('Say it again')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="ml-auto h-7 px-2 text-xs"
                onClick={() => {
                  const input = task();
                  onMore({ kind: input.kind ?? 'task', preset: input });
                }}
              >
                {t('More options')}
              </Button>
              <Button type="submit" size="sm" className="h-7 px-3 text-xs" disabled={busy}>
                {t('Create')}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
