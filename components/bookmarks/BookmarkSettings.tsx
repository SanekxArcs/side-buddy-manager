import { useEffect, useState } from 'react';
import { useBookmarks } from '../../lib/use-bookmarks';
import { useSettings, type BookmarkOrder, type NewFolderRoot } from '../../lib/bookmarks/settings';
import { Setting } from '../GeneralSettings';
import { Switch } from '../ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { errorOf, errorText, t } from '../../lib/i18n';

/**
 * Whether Chrome lets the extension notify. It is only ever asked for here, never given back:
 * task, habit and work-day reminders need the same permission.
 */
function useNotifications() {
  const [granted, setGranted] = useState(false);
  useEffect(() => {
    const read = () =>
      void chrome.permissions.contains({ permissions: ['notifications'] }).then(setGranted);
    read();
    chrome.permissions.onAdded.addListener(read);
    chrome.permissions.onRemoved.addListener(read);
    return () => {
      chrome.permissions.onAdded.removeListener(read);
      chrome.permissions.onRemoved.removeListener(read);
    };
  }, []);
  const ask = () => chrome.permissions.request({ permissions: ['notifications'] });
  return [granted, ask] as const;
}

/** Everything bookmark-related, in one section of General settings. */
export function BookmarkSettings() {
  const bookmarks = useBookmarks();
  const [settings, update] = useSettings();
  const [granted, askNotifications] = useNotifications();
  const [error, setError] = useState('');
  const save = (patch: Parameters<typeof update>[0]) =>
    void update(patch).catch((e) =>
      setError(errorText(e instanceof Error ? e.message : String(e))),
    );
  return (
    <section aria-label={t('Bookmark settings')} className="space-y-3">
      <div className="settings-card">
        <Setting
          id="settings-bookmarks"
          label={t('Bookmark access')}
          summary={t(
            'Shows the Bookmarks view and includes bookmarks in quick search. Changes you make here are made to your Chrome bookmarks and sync like any other edit.',
          )}
          control={
            <Switch
              id="settings-bookmarks"
              checked={bookmarks.enabled}
              onCheckedChange={() => void bookmarks.toggle()}
            />
          }
        >
          <p className="text-[11px] text-muted-foreground">
            {bookmarks.enabled
              ? t('{0} bookmarks available', [bookmarks.items.length])
              : t('Bookmark access is off')}
          </p>
          {bookmarks.error && (
            <p role="alert" className="text-[11px] text-destructive-text">
              {errorText(bookmarks.error)}
            </p>
          )}
        </Setting>
      </div>
      {bookmarks.enabled && settings && (
        <>
          <div className="settings-card">
            <Setting
              id="settings-bookmark-folders-first"
              label={t('Folders on top')}
              summary={t('Folders are listed above bookmarks in the Bookmarks tree.')}
              control={
                <Switch
                  id="settings-bookmark-folders-first"
                  checked={settings.foldersFirst}
                  onCheckedChange={(value) => save({ foldersFirst: value })}
                />
              }
            />
            <Setting
              id="settings-bookmark-order"
              label={t('Order')}
              summary={t(
                'A–Z only changes how the tree is shown. To sort a folder in Chrome too, use “Sort A–Z” in its menu.',
              )}
              control={
                <Select
                  value={settings.order}
                  onValueChange={(value) => save({ order: value as BookmarkOrder })}
                >
                  <SelectTrigger
                    id="settings-bookmark-order"
                    aria-label={t('Order')}
                    className="compact-select w-32"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">{t('As in Chrome')}</SelectItem>
                    <SelectItem value="alpha">{t('A–Z')}</SelectItem>
                  </SelectContent>
                </Select>
              }
            />
          </div>
          <div className="settings-card">
            <Setting
              id="settings-bookmark-autofile"
              label={t('Automatically file new bookmarks')}
              summary={t(
                'Automatically move newly saved bookmarks. With a Gemini key configured, each eligible bookmark title, URL and folder list is sent to Google without a separate prompt. Off by default.',
              )}
              more={t(
                'Only bookmarks saved to a default location are eligible; a folder you choose is respected. With a Gemini key, Gemini chooses the destination; without a key, local domain matching is used. Imports and manual moves are skipped. Filing history provides Undo.',
              )}
              control={
                <Switch
                  id="settings-bookmark-autofile"
                  checked={settings.autoSort}
                  onCheckedChange={(value) => save({ autoSort: value })}
                />
              }
            />
            <Setting
              id="settings-bookmark-notify"
              label={t('Notify when filed')}
              summary={t('A small system notification says where the bookmark went.')}
              control={
                <Switch
                  id="settings-bookmark-notify"
                  // Nothing to report while bookmarks are not filed.
                  disabled={!settings.autoSort}
                  checked={settings.autoSort && settings.notifyFiled && granted}
                  onCheckedChange={(value) =>
                    void (value ? askNotifications() : Promise.resolve(true))
                      .then((ok) => ok && save({ notifyFiled: value }))
                      .catch((e) => setError(errorOf(e)))
                  }
                />
              }
            />
            <Setting
              id="settings-bookmark-root"
              label={t('New folders go to')}
              summary={t('Where folders created by AI sorting or filing are placed.')}
              control={
                <Select
                  value={settings.newFolderRoot}
                  onValueChange={(value) => save({ newFolderRoot: value as NewFolderRoot })}
                >
                  <SelectTrigger
                    id="settings-bookmark-root"
                    aria-label={t('New folders go to')}
                    className="compact-select w-40"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bar">{t('Bookmarks bar')}</SelectItem>
                    <SelectItem value="other">{t('Other bookmarks')}</SelectItem>
                  </SelectContent>
                </Select>
              }
            />
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            {t(
              'AI sorting and folder suggestions use the Gemini key from the AI section. Titles, links and folder names are sent only when an AI feature runs.',
            )}
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="px-1 text-[11px] text-destructive-text">
          {error}
        </p>
      )}
    </section>
  );
}
