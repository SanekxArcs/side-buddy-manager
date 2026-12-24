import { useEffect, useId, useMemo, useState } from 'react';
import { BookmarkCheck, KeyRound, MousePointerClick, Sparkles, Trash2 } from 'lucide-react';
import { removeWithUndo } from '../../components/bookmarks/actions';
import { FolderPicker } from '../../components/bookmarks/folder-picker';
import { toast } from '../../components/bookmarks/toaster';
import { Button } from '../../components/bookmarks/ui/button';
import { Label, Textarea } from '../../components/bookmarks/ui/field';
import { Badge, Callout, EmptyState, Favicon, Spinner } from '../../components/bookmarks/ui/misc';
import { suggestFolder } from '../../lib/bookmarks/ai';
import {
  createBookmark,
  defaultRoot,
  displayUrl,
  ensureFolder,
  isBookmarkable,
  targetLabel,
  type BookmarkIndex,
  type Target,
} from '../../lib/bookmarks/bookmarks';
import { AIError, errorMessage } from '../../lib/bookmarks/gemini';
import { useAbortable, useActiveTab } from '../../lib/bookmarks/hooks';
import type { Settings } from '../../lib/bookmarks/settings';
import { localDestination } from '../../lib/bookmarks/automation';
import { errorOf, errorText, t } from '../../lib/i18n';

interface Props {
  index: BookmarkIndex;
  settings: Settings;
  onOpenSettings: () => void;
}

export function SaveView({ index, settings, onOpenSettings }: Props) {
  const tab = useActiveTab();
  const folderLabel = useId();
  const nextSignal = useAbortable();
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [target, setTarget] = useState<Target | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState<'suggest' | 'save' | null>(null);

  const url = tab?.url;
  const saved = useMemo(
    () => (url ? index.bookmarks.filter((b) => b.url === url) : []),
    [index, url],
  );
  const savedTitle = saved[0]?.title;
  useEffect(() => {
    // A saved page shows the bookmark's own title, so moving it never renames it unasked.
    if (savedTitle ?? tab?.title) setTitle(savedTitle ?? tab!.title!);
  }, [savedTitle, tab?.title]);

  // The folder that already holds this site wins; otherwise the folder used most recently,
  // like the browser's own star dialog.
  const matched = useMemo(
    () => (url && isBookmarkable(url) ? localDestination(index, url) : undefined),
    [index, url],
  );
  const fallback = useMemo<Target>(() => {
    if (saved[0]) return { type: 'existing', folderId: saved[0].parentId };
    if (matched) return matched;
    const latest = index.bookmarks.reduce<(typeof index.bookmarks)[number] | null>(
      (best, b) => (!best || b.dateAdded > best.dateAdded ? b : best),
      null,
    );
    const folder = latest && index.folderById.get(latest.parentId);
    return {
      type: 'existing',
      folderId:
        folder && !folder.locked ? folder.id : defaultRoot(index, settings.newFolderRoot).id,
    };
  }, [index, saved, matched, settings.newFolderRoot]);

  const current = target ?? fallback;
  // A new folder may have been created by now (e.g. after saving); drop stale ids.
  const currentValid =
    current.type === 'new' || index.folderById.has(current.folderId) ? current : fallback;

  if (tab === undefined) {
    return (
      <div className="grid h-full place-items-center">
        <Spinner />
      </div>
    );
  }

  if (!tab || !isBookmarkable(url)) {
    return (
      <EmptyState
        className="h-full"
        icon={<MousePointerClick />}
        title={t('Switch to a web page first')}
      >
        <p>
          {t(
            'Save page works on the tab you are looking at. Open any website (not a new tab or a chrome:// page) and come back here.',
          )}
        </p>
        <p className="mt-2">
          {t(
            'It then suggests the right folder, or shows where the page is already saved so you can move it.',
          )}
        </p>
      </EmptyState>
    );
  }

  const suggest = async () => {
    setBusy('suggest');
    try {
      const s = await suggestFolder(
        { settings, index, signal: nextSignal() },
        { title, url, note: note.trim() },
      );
      setTarget(s.target);
      setReason(s.reason);
    } catch (err) {
      if (err instanceof AIError && err.kind === 'aborted') return;
      toast.error(t('Couldn’t get a suggestion'), { description: errorText(errorMessage(err)) });
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy('save');
    try {
      const { folderId } = await ensureFolder(currentValid, index, settings.newFolderRoot);
      const label = targetLabel(currentValid, index, settings.newFolderRoot);
      const existing = saved[0];
      if (existing) {
        const before = {
          parentId: existing.parentId,
          index: existing.index,
          title: existing.title,
        };
        const moving = existing.parentId !== folderId && !inSavedFolder;
        if (moving) await browser.bookmarks.move(existing.id, { parentId: folderId });
        if (title.trim() && title.trim() !== existing.title)
          await browser.bookmarks.update(existing.id, { title: title.trim() });
        // Like every other move in the view, this one can be taken back.
        toast.success(moving ? t('Bookmark moved') : t('Bookmark renamed'), {
          description: label,
          action: {
            label: t('Undo'),
            onClick: () =>
              void browser.bookmarks
                .move(existing.id, { parentId: before.parentId, index: before.index })
                .then(() => browser.bookmarks.update(existing.id, { title: before.title }))
                .catch((e) => toast.error(errorOf(e))),
          },
        });
      } else {
        const created = await createBookmark({
          parentId: folderId,
          title: title.trim() || url,
          url,
        });
        toast.success(t('Bookmark saved'), {
          description: label,
          duration: 6000,
          action: {
            label: t('Undo'),
            onClick: () =>
              browser.bookmarks.remove(created.id).then(() => toast(t('Bookmark removed'))),
          },
        });
      }
      setTarget({ type: 'existing', folderId });
      setReason(null);
    } catch (err) {
      toast.error(t('Couldn’t save the bookmark'), { description: errorText(errorMessage(err)) });
    } finally {
      setBusy(null);
    }
  };

  const inSavedFolder = saved.some(
    (b) => currentValid.type === 'existing' && b.parentId === currentValid.folderId,
  );
  const renamed = !!title.trim() && title.trim() !== savedTitle;

  return (
    <div className="flex h-full flex-col">
      <div className="overflow-y-auto min-h-0 flex-1 space-y-4 px-2 pt-3 pb-6">
        <p className="text-xs text-muted-foreground">
          {saved[0]
            ? t(
                'This tab is already bookmarked. Pick another folder to move it there, or remove it.',
              )
            : t('Saves the tab you are looking at.')}
        </p>
        <div className="flex items-start gap-3 rounded-lg border border-border bg-card p-3">
          <Favicon url={url} size={20} className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label={t('Bookmark title')}
              className="-mx-1 w-[calc(100%+8px)] truncate rounded bg-transparent px-1 text-sm font-medium text-foreground outline-none hover:bg-muted focus:bg-background focus:ring-2 focus:ring-ring/40"
            />
            <p className="truncate text-xs text-muted-foreground" title={url}>
              {displayUrl(url)}
            </p>
          </div>
        </div>

        {saved[0] ? (
          <Callout
            icon={<BookmarkCheck />}
            action={
              <Button
                variant="ghost"
                size="sm"
                icon
                className="-my-1 -mr-1.5 hover:text-destructive-text"
                title={t('Remove bookmark')}
                aria-label={t('Remove bookmark')}
                onClick={() => removeWithUndo(saved.map((b) => b.id))}
              >
                <Trash2 />
              </Button>
            }
          >
            {t('Already saved in')}{' '}
            <span className="font-medium text-foreground">{saved[0].path}</span>
            {saved.length > 1 ? ` ${t('and {0} more', [saved.length - 1])}` : ''}
          </Callout>
        ) : null}

        <div role="group" aria-labelledby={folderLabel}>
          <Label
            id={folderLabel}
            hint={
              currentValid.type === 'new' ? (
                <Badge tone="accent">{t('New folder')}</Badge>
              ) : undefined
            }
          >
            {t('Folder')}
          </Label>
          <FolderPicker
            index={index}
            value={currentValid.type === 'existing' ? currentValid.folderId : null}
            triggerLabel={
              currentValid.type === 'new'
                ? targetLabel(currentValid, index, settings.newFolderRoot)
                : undefined
            }
            onSelect={(next) => {
              setTarget(next);
              setReason(null);
            }}
            allowCreate
          />
          {reason ? (
            <p className="mt-2 flex gap-1.5 text-xs text-muted-foreground animate-in">
              <Sparkles className="mt-0.5 size-3 shrink-0 text-primary" />
              {reason}
            </p>
          ) : !saved[0] && matched && currentValid === matched ? (
            <p className="mt-2 flex gap-1.5 text-xs text-muted-foreground animate-in">
              <Sparkles className="mt-0.5 size-3 shrink-0 text-primary" />
              {t('Suggested because your other links from {0} are in this folder.', [
                displayUrl(url).split('/')[0] ?? '',
              ])}
            </p>
          ) : null}
        </div>

        {settings.apiKey ? (
          <div>
            <Label htmlFor="note" hint={t('Optional')}>
              {t('Context for AI')}
            </Label>
            <Textarea
              id="note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && suggest()}
              placeholder={t('e.g. reference for my React side project')}
            />
          </div>
        ) : (
          <Callout
            icon={<KeyRound />}
            actionBelow
            action={
              <Button size="sm" onClick={onOpenSettings}>
                {t('Add Gemini key')}
              </Button>
            }
          >
            {t(
              'Folders are suggested from sites you already saved. A Gemini key makes the suggestions smarter.',
            )}
          </Callout>
        )}
      </div>

      <div className="flex shrink-0 gap-2 border-t border-border px-2 py-3">
        {settings.apiKey ? (
          <Button
            className="flex-1"
            onClick={suggest}
            loading={busy === 'suggest'}
            disabled={busy === 'save'}
          >
            {busy === 'suggest' ? null : <Sparkles className="text-primary" />}
            {t('Suggest folder')}
          </Button>
        ) : null}
        <Button
          variant="primary"
          className="flex-1"
          onClick={save}
          loading={busy === 'save'}
          disabled={busy === 'suggest' || (inSavedFolder && !renamed)}
        >
          {!saved.length
            ? t('Save bookmark')
            : !inSavedFolder
              ? t('Move here')
              : renamed
                ? t('Save title')
                : t('Saved here')}
        </Button>
      </div>
    </div>
  );
}
