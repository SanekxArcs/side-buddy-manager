import {
  moveBookmarks,
  removeBookmarks,
  restoreBookmarks,
  undoMoves,
  type BookmarkIndex,
  type Target,
} from '../../lib/bookmarks/bookmarks';
import type { Settings } from '../../lib/bookmarks/settings';
import { t } from '../../lib/i18n';
import { toast } from './toaster';

/** Moves bookmarks and shows a toast with Undo. */
export async function moveWithUndo(
  moves: { bookmarkId: string; target: Target }[],
  index: BookmarkIndex,
  settings: Settings,
) {
  const { undo, failed } = await moveBookmarks(moves, index, settings.newFolderRoot);
  const moved = undo.moved.length;
  if (moved) {
    toast.success(t(moved === 1 ? 'Moved {0} bookmark' : 'Moved {0} bookmarks', [moved]), {
      description: failed
        ? t(failed === 1 ? '{0} bookmark couldn’t be moved.' : '{0} bookmarks couldn’t be moved.', [
            failed,
          ])
        : undefined,
      duration: 8000,
      action: {
        label: t('Undo'),
        onClick: () => undoMoves(undo).then(() => toast(t('Move undone'))),
      },
    });
  } else if (failed) {
    toast.error(
      t(failed === 1 ? 'Couldn’t move {0} bookmark' : 'Couldn’t move {0} bookmarks', [failed]),
    );
  } else {
    toast(t('Nothing to move'), { description: t('Those bookmarks are already in place.') });
  }
  return moved;
}

/** Deletes bookmarks and shows a toast with Undo (recreates them in place). */
export async function removeWithUndo(ids: string[]) {
  const removed = await removeBookmarks(ids);
  if (!removed.length) {
    toast.error(t('Couldn’t delete'));
    return 0;
  }
  toast.success(
    t(removed.length === 1 ? 'Deleted {0} bookmark' : 'Deleted {0} bookmarks', [removed.length]),
    {
      duration: 8000,
      action: {
        label: t('Undo'),
        onClick: () => restoreBookmarks(removed).then(() => toast(t('Restored'))),
      },
    },
  );
  return removed.length;
}
