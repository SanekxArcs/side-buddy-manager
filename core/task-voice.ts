import { z } from 'zod';
import { generateJSON, type AISettings } from './ai';
import { ancestors, type State } from './model';
import { addDays, dayKey, type TaskInput } from './tasks';

/**
 * Dictating a task: the recording (or typed text) goes to Gemini together with the list of
 * projects, and comes back as the fields of one task. Nothing is created here; the panel
 * shows what was understood and the user confirms it.
 */
export interface VoiceProject {
  id: string;
  /** "Workspace / Folder / Subfolder". */
  path: string;
  /** The entry's own name, compared with what was said. */
  name: string;
}
export const VOICE_PROJECT_LIMIT = 600;
/** Workspaces and folders a task can be filed under, outermost first. */
export function voiceProjects(state: Pick<State, 'nodes'>): VoiceProject[] {
  return state.nodes
    .filter((n) => n.type !== 'tab' && !n.archived)
    .slice(0, VOICE_PROJECT_LIMIT)
    .map((n) => ({
      id: n.id,
      name: n.customTitle || n.title,
      path: ancestors(state as State, n.id)
        .reverse()
        .map((p) => p.customTitle || p.title)
        .join(' / '),
    }));
}

const nullable = (type: string) => ({ type: [type, 'null'] });
export const voiceJsonSchema = {
  type: 'object',
  properties: {
    transcript: { type: 'string' },
    kind: { type: 'string', enum: ['task', 'habit'] },
    project: nullable('string'),
    projectId: nullable('string'),
    title: { type: 'string' },
    due: nullable('string'),
    time: nullable('string'),
    remindMinutes: nullable('integer'),
    priority: nullable('integer'),
    repeatUnit: { type: ['string', 'null'], enum: ['day', 'week', 'month', null] },
    repeatEvery: nullable('integer'),
    notes: nullable('string'),
  },
  required: [
    'transcript',
    'kind',
    'project',
    'projectId',
    'title',
    'due',
    'time',
    'remindMinutes',
    'priority',
    'repeatUnit',
    'repeatEvery',
    'notes',
  ],
};
const optional = <T extends z.ZodType>(schema: T) => schema.nullish().catch(null);
const answerSchema = z.object({
  transcript: z.string().catch(''),
  kind: z.enum(['task', 'habit']).catch('task'),
  project: optional(z.string()),
  projectId: optional(z.string()),
  title: z.string().catch(''),
  due: optional(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  time: optional(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)),
  remindMinutes: optional(z.number().int().min(0).max(60 * 24 * 30)),
  priority: optional(z.number().int().min(1).max(4)),
  repeatUnit: optional(z.enum(['day', 'week', 'month'])),
  repeatEvery: optional(z.number().int().min(1).max(365)),
  notes: optional(z.string()),
});

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (n: number) => String(n).padStart(2, '0');
export function voicePrompt(input: {
  projects: VoiceProject[];
  now: number;
  language: string;
  timeZone?: string;
  /** Typed text, or what live recognition heard; with a recording it is only a hint. */
  text?: string;
  audio: boolean;
}) {
  const date = new Date(input.now);
  return [
    'You turn one spoken note into one entry of a to-do list and answer with JSON only.',
    'The speaker usually names the project first, then the task, then the deadline, but any order is possible, and any part may be missing.',
    `Now: ${dayKey(input.now)} (${WEEKDAYS[date.getDay()]}) ${pad(date.getHours())}:${pad(date.getMinutes())}${input.timeZone ? ', time zone ' + input.timeZone : ''}. The speaker most likely speaks "${input.language}", but may use another language or mix them.`,
    '',
    'Projects the entry can be filed under, one per line as `id — path`:',
    ...(input.projects.length
      ? input.projects.map((p) => `${p.id} — ${p.path}`)
      : ['(there are no projects yet)']),
    '',
    'Fields:',
    '- transcript: what was said, word for word, in the language spoken, with normal punctuation.',
    '- project: the project name as the speaker said it, or null when no project was named.',
    '- projectId: the id of the listed project the speaker meant, or null. Names are spoken, so match by sound and meaning rather than spelling: transliteration, another grammatical case, a shortened name, a slip of the tongue or a recognition mistake still count. Prefer the most specific match. Use null when nothing listed is clearly the same project; never invent an id.',
    '- title: the task itself, short, without the project name and without the date or time; first letter capital; in the language spoken.',
    '- due: the deadline as YYYY-MM-DD, worked out from Now ("tomorrow", "on Friday" = the next such day, "in two weeks", "at the end of the month"). When only a time of day is given, use today, or tomorrow if that time has already passed. null when no date or time was said.',
    '- time: the time of day as 24-hour HH:MM, or null.',
    '- remindMinutes: how many minutes before the deadline to remind ("remind me an hour before" = 60, "a day before" = 1440, a plain "remind me" = 0); null when no reminder was asked for.',
    '- priority: 4 urgent, 3 high or important, 2 normal, 1 low; null when not said.',
    '- repeatUnit and repeatEvery: how a task repeats ("every Monday" = week and 1, "every two days" = day and 2); both null when it does not repeat.',
    '- kind: "habit" only for something done regularly and ticked off day by day with no deadline, such as "drink water every day"; otherwise "task".',
    '- notes: details that do not fit in the title, or null.',
    '',
    input.audio
      ? 'The note is the attached recording.' +
        (input.text ? ` Live recognition heard this, possibly with mistakes: """${input.text}"""` : '')
      : `The note, as typed or recognised: """${input.text ?? ''}"""`,
  ].join('\n');
}

const letters = (text: string) =>
  text
    .toLocaleLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '');
/** 0–1, how alike two names are: shared letter pairs, so word order and endings matter little. */
export function similarity(a: string, b: string) {
  const x = letters(a),
    y = letters(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.length < 2 || y.length < 2) return 0;
  const pairs = new Map<string, number>();
  for (let i = 0; i < x.length - 1; i++) {
    const pair = x.slice(i, i + 2);
    pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
  }
  let shared = 0;
  for (let i = 0; i < y.length - 1; i++) {
    const pair = y.slice(i, i + 2),
      left = pairs.get(pair) ?? 0;
    if (left > 0) {
      pairs.set(pair, left - 1);
      shared++;
    }
  }
  return (2 * shared) / (x.length + y.length - 2);
}
/** The listed project closest to a spoken name, when it is close enough to trust. */
export function closestProject(name: string, projects: VoiceProject[], least = 0.7) {
  let best: VoiceProject | undefined,
    score = 0;
  for (const project of projects) {
    const value = similarity(name, project.name);
    if (value > score) {
      best = project;
      score = value;
    }
  }
  return score >= least ? best : undefined;
}

export interface VoiceTask {
  transcript: string;
  /** Ready for `taskCreate`, without a project when none matched. */
  task: TaskInput;
  /** A project was named but none of the existing ones fits: offer to create it. */
  missingProject?: string;
}
/** Checks Gemini's answer against the real projects and turns it into a task. */
export function resolveVoice(raw: unknown, projects: VoiceProject[], now: number): VoiceTask {
  const answer = answerSchema.parse(raw);
  const transcript = answer.transcript.trim();
  const title = (answer.title.trim() || transcript).slice(0, 500);
  if (!title) throw Error('Nothing was heard. Try again a little louder.');
  const spoken = answer.project?.trim() || undefined;
  const project =
    projects.find((p) => p.id === answer.projectId) ??
    (spoken ? closestProject(spoken, projects) : undefined);
  const habit = answer.kind === 'habit';
  let due = answer.due ?? undefined;
  const time = answer.time ?? undefined;
  // A time alone means today, or tomorrow once that time has passed.
  if (!habit && !due && time) {
    const date = new Date(now);
    const passed = time <= `${pad(date.getHours())}:${pad(date.getMinutes())}`;
    due = passed ? addDays(dayKey(now), 1) : dayKey(now);
  }
  const notes = answer.notes?.trim().slice(0, 5000);
  const task: TaskInput = {
    kind: answer.kind,
    title,
    ...(project ? { nodeId: project.id } : {}),
    ...(notes ? { notes } : {}),
    ...(habit
      ? time
        ? { remindAt: time }
        : {}
      : {
          ...(due ? { due } : {}),
          ...(due && time ? { dueTime: time } : {}),
          ...(due && answer.remindMinutes != null ? { remind: answer.remindMinutes } : {}),
          ...(answer.priority ? { priority: answer.priority } : {}),
          ...(answer.repeatUnit
            ? { repeat: { unit: answer.repeatUnit, every: answer.repeatEvery ?? 1 } }
            : {}),
        }),
  };
  return {
    transcript,
    task,
    ...(spoken && !project ? { missingProject: spoken.slice(0, 100) } : {}),
  };
}

export async function understandSpeech(
  settings: AISettings,
  input: {
    projects: VoiceProject[];
    now: number;
    language: string;
    timeZone?: string;
    text?: string;
    /** Base64 audio; WAV is what the panel records. */
    audio?: { mimeType: string; data: string };
  },
  fetcher: typeof fetch = fetch,
): Promise<VoiceTask> {
  if (!input.audio && !input.text?.trim()) throw Error('Nothing was heard. Try again a little louder.');
  const raw = await generateJSON(
    settings,
    voicePrompt({ ...input, audio: !!input.audio }),
    voiceJsonSchema,
    fetcher,
    input.audio,
  );
  return resolveVoice(raw, input.projects, input.now);
}
