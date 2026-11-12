import { useEffect, useMemo, useState } from 'react';
import type { Task } from '../core/tasks';
import { ICON_KEY, ICON_REF } from '../core/task-service';

/**
 * Uploaded task pictures. Each one sits under its own storage key, so adding a picture never
 * rewrites the task list and two panels cannot overwrite each other's upload.
 */
export const ICON_SIZE = 96;
export type StoredIcon = { data: string; at: number };
export const iconId = (icon?: string) =>
  icon?.startsWith(ICON_REF) ? icon.slice(ICON_REF.length) : undefined;

/** Crops the picture to a centred square, shrinks it and stores it; returns the task's icon value. */
export async function saveTaskIcon(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw Error('Choose an image file.');
  const bitmap = await createImageBitmap(file).catch(() => {
    throw Error('This image could not be read.');
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ICON_SIZE;
  canvas
    .getContext('2d')!
    .drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      ICON_SIZE,
      ICON_SIZE,
    );
  bitmap.close();
  const id = crypto.randomUUID();
  const icon: StoredIcon = { data: canvas.toDataURL('image/webp', 0.85), at: Date.now() };
  await chrome.storage.local.set({ [ICON_KEY + id]: icon });
  return ICON_REF + id;
}

/** The pictures the given tasks use, as icon ID → data URL. */
export function useTaskIcons(tasks: Task[]) {
  const ids = useMemo(
    () => [...new Set(tasks.flatMap((task) => iconId(task.icon) ?? []))].sort().join(','),
    [tasks],
  );
  const [icons, setIcons] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!ids) {
      setIcons({});
      return;
    }
    let live = true;
    const keys = ids.split(',').map((id) => ICON_KEY + id);
    void chrome.storage.local
      .get(keys)
      .then((stored) => {
        if (!live) return;
        setIcons(
          Object.fromEntries(
            Object.entries(stored).flatMap(([key, value]) =>
              typeof (value as StoredIcon)?.data === 'string'
                ? [[key.slice(ICON_KEY.length), (value as StoredIcon).data]]
                : [],
            ),
          ),
        );
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [ids]);
  return icons;
}
