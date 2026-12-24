import { useEffect, useState } from 'react';
import { DEFAULT_AI } from '../../core/ai';
export type NewFolderRoot = 'bar' | 'other';
/** How the bookmarks tree lists a folder's contents. Display only; Chrome's order is untouched. */
export type BookmarkOrder = 'manual' | 'alpha';
export interface Settings {
  apiKey: string;
  geminiModel: string;
  autoSort: boolean;
  /** Say where a filed bookmark went. Chrome's permission is shared with every other reminder. */
  notifyFiled: boolean;
  autoAISearch: boolean;
  newFolderRoot: NewFolderRoot;
  foldersFirst: boolean;
  order: BookmarkOrder;
}
type Stored = Pick<
  Settings,
  'autoSort' | 'notifyFiled' | 'autoAISearch' | 'newFolderRoot' | 'foldersFirst' | 'order'
>;
export const SETTINGS_KEY = 'nestedBookmarkSettings';
export async function getSettings(): Promise<Settings> {
  const raw = await chrome.storage.local.get([SETTINGS_KEY, 'nestedAI']);
  const stored = (raw[SETTINGS_KEY] ?? {}) as Partial<Stored>;
  const ai = (raw.nestedAI ?? {}) as { apiKey?: string; model?: string };
  return {
    apiKey: ai.apiKey ?? '',
    geminiModel: ai.model ?? DEFAULT_AI.model,
    autoSort: stored.autoSort === true,
    notifyFiled: stored.notifyFiled !== false,
    autoAISearch: stored.autoAISearch === true,
    newFolderRoot: stored.newFolderRoot === 'other' ? 'other' : 'bar',
    foldersFirst: stored.foldersFirst !== false,
    order: stored.order === 'alpha' ? 'alpha' : 'manual',
  };
}
export async function saveSettings(patch: Partial<Stored>) {
  const raw = await chrome.storage.local.get(SETTINGS_KEY);
  await chrome.storage.local.set({
    [SETTINGS_KEY]: { ...(raw[SETTINGS_KEY] as object | undefined), ...patch },
  });
}
export function useSettings() {
  const [settings, setSettings] = useState<Settings>();
  useEffect(() => {
    let alive = true;
    const read = () => {
      void getSettings().then((s) => {
        if (alive) setSettings(s);
      });
    };
    read();
    const change = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && (SETTINGS_KEY in changes || 'nestedAI' in changes)) read();
    };
    chrome.storage.onChanged.addListener(change);
    return () => {
      alive = false;
      chrome.storage.onChanged.removeListener(change);
    };
  }, []);
  return [settings, saveSettings] as const;
}
