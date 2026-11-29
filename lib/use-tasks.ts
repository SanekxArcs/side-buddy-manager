import { useEffect, useState } from 'react';
import { emptyTaskStore, parseTaskStore, TASKS_KEY, type TaskCommand, type TaskStore } from '../core/tasks';
import {
  DEFAULT_SNOOZE,
  DEFAULT_TASK_ROWS,
  readSnooze,
  readTaskRows,
  TASKS_ENABLED,
  TASKS_PLACE as PLACE,
  TASKS_ROWS,
  TASKS_SNOOZE,
  VOICE_LANGUAGE,
} from '../core/task-service';
import type { Language } from './i18n-core';
import {
  HABIT_WALL_ORIGINS,
  HABIT_WALL_STATUS,
  HABIT_WALL_SYNC,
  readHabitWallStatus,
  readHabitWallSync,
  type HabitWallSync,
} from '../core/habit-wall-sync';
import {
  defaultHabitView,
  HABIT_VIEW_KEY,
  parseHabitView,
  type HabitView,
} from '../core/habit-view';
import { featureRequest } from '../shared/features';

/** Where today's tasks are listed in the tabs view. */
export type TaskListPlace = 'off' | 'before' | 'after';
const places: TaskListPlace[] = ['off', 'before', 'after'];

/** A value kept in local storage that follows changes made in other views. */
function useStored<T>(key: string, read: (raw: unknown) => T, initial: T) {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    let live = true;
    const load = () =>
      chrome.storage.local
        .get(key)
        .then((v) => live && setValue(read(v[key])))
        .catch(() => {});
    void load();
    const changed = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && key in changes) void load();
    };
    chrome.storage.onChanged.addListener(changed);
    return () => {
      live = false;
      chrome.storage.onChanged.removeListener(changed);
    };
  }, [key]);
  return value;
}

const readFlag = (raw: unknown) => raw === true;
const readPlace = (raw: unknown): TaskListPlace =>
  places.includes(raw as TaskListPlace) ? (raw as TaskListPlace) : 'off';
const EMPTY = emptyTaskStore();
const DEFAULT_VIEW = defaultHabitView();

/** Sync with the Habit Wall desktop app: on or off, the pairing code, and how the last sync went. */
export const useHabitWallSync = () =>
  useStored(HABIT_WALL_SYNC, readHabitWallSync, readHabitWallSync(undefined));
export const setHabitWallSync = (value: HabitWallSync) =>
  chrome.storage.local.set({ [HABIT_WALL_SYNC]: value });
export const useHabitWallStatus = () =>
  useStored(HABIT_WALL_STATUS, readHabitWallStatus, readHabitWallStatus(undefined));
/** Whether Side Buddy may connect to Habit Wall on this computer; asked when sync is turned on. */
export const requestHabitWallAccess = () => chrome.permissions.request(HABIT_WALL_ORIGINS);

/** Whether the Tasks feature is turned on (off by default). */
export const useTasksEnabled = () => useStored(TASKS_ENABLED, readFlag, false);
export const setTasksEnabled = (on: boolean) => chrome.storage.local.set({ [TASKS_ENABLED]: on });
export const useTaskListPlace = () => useStored(PLACE, readPlace, 'off');
export const setTaskListPlace = (place: TaskListPlace) =>
  chrome.storage.local.set({ [PLACE]: place });
/** How many rows today's tasks show before the list scrolls inside. */
export const useTaskListRows = () => useStored(TASKS_ROWS, readTaskRows, DEFAULT_TASK_ROWS);
export const setTaskListRows = (rows: number) => chrome.storage.local.set({ [TASKS_ROWS]: rows });
export const useTaskSnooze = () => useStored(TASKS_SNOOZE, readSnooze, DEFAULT_SNOOZE);
export const setTaskSnooze = (minutes: number) =>
  chrome.storage.local.set({ [TASKS_SNOOZE]: minutes });
/** The language dictation listens for; 'auto' follows the language of the interface. */
export type VoiceLanguage = 'auto' | Language;
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  uk: 'Українська',
  pl: 'Polski',
};
const readVoice = (raw: unknown): VoiceLanguage =>
  raw === 'en' || raw === 'uk' || raw === 'pl' ? raw : 'auto';
export const useVoiceLanguage = () => useStored(VOICE_LANGUAGE, readVoice, 'auto');
export const setVoiceLanguage = (language: VoiceLanguage) =>
  chrome.storage.local.set({ [VOICE_LANGUAGE]: language });
/** How the Habits view looks; shared by every open panel. */
export const useHabitView = () => useStored(HABIT_VIEW_KEY, parseHabitView, DEFAULT_VIEW);
export async function setHabitView(patch: Partial<HabitView>) {
  const stored = await chrome.storage.local.get(HABIT_VIEW_KEY);
  await chrome.storage.local.set({
    [HABIT_VIEW_KEY]: { ...parseHabitView(stored[HABIT_VIEW_KEY]), ...patch },
  });
}
/** The stored tasks, re-read whenever the background worker writes them. */
export const useTaskStore = (): TaskStore => useStored(TASKS_KEY, parseTaskStore, EMPTY);
/** Every change goes through the background worker, the store's only writer. */
export const taskRequest = (command: TaskCommand) => featureRequest<TaskStore>(command);

/** The current time, refreshed every minute so deadlines change colour on their own. */
export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Reminders need Chrome's notification permission; asked inside the click that sets one. */
export async function ensureNotifications() {
  try {
    if (await chrome.permissions.contains({ permissions: ['notifications'] })) return true;
    return await chrome.permissions.request({ permissions: ['notifications'] });
  } catch {
    return false;
  }
}
