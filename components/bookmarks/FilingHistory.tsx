import { useEffect, useState } from 'react';
import { History, Settings2, Undo2 } from 'lucide-react';
import {
  BOOKMARK_ACTIVITY,
  FILING_ERRORS,
  undoFiling,
  type FilingEvent,
} from '../../lib/bookmarks/automation';
import type { Settings } from '../../lib/bookmarks/settings';
import { Explainer, Page } from './page';
import { EmptyState } from './ui/misc';
import { toast } from './toaster';
import { Button } from './ui/button';
import { AnimatePresence, ListItem } from '../motion';
import { errorOf, errorText, t } from '../../lib/i18n';
import { exactTime, relativeTime } from '../../lib/bookmarks/time';

/** Titles of events whose message is an error; other messages hold user titles and folder paths. */

function useFilingHistory() {
  const [events, setEvents] = useState<FilingEvent[]>();
  useEffect(() => {
    const read = () =>
      void chrome.storage.local
        .get(BOOKMARK_ACTIVITY)
        .then((v) => setEvents((v[BOOKMARK_ACTIVITY] as FilingEvent[] | undefined) ?? []));
    read();
    const change = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && BOOKMARK_ACTIVITY in changes) read();
    };
    chrome.storage.onChanged.addListener(change);
    return () => chrome.storage.onChanged.removeListener(change);
  }, []);
  return events;
}

/** Stored events say "sorted"; the page calls the feature filing, so rows use that word. */
const titleOf = (title: string) =>
  title === 'Bookmark sorted'
    ? t('Bookmark filed')
    : title === 'Bookmark not sorted'
      ? t('Bookmark not filed')
      : t(title);

/** Every move the automatic filing made, newest first, each with Undo. */
export function FilingHistory({
  settings,
  onOpenSettings,
}: {
  settings: Settings;
  onOpenSettings: () => void;
}) {
  const events = useFilingHistory();
  return (
    <div className="h-full overflow-y-auto">
      <Page
        title={t('Filing history')}
        description={
          settings.autoSort || events?.length
            ? t(
                'When you press the star in Chrome, the new bookmark is moved into the folder where it belongs. Every such move is listed here, so nothing happens behind your back.',
              )
            : undefined
        }
        actions={
          events?.length ? (
            <Button size="sm" className="shrink-0" onClick={onOpenSettings}>
              <Settings2 />
              {t('Filing settings')}
            </Button>
          ) : undefined
        }
      >
        {/* What the list will show matters only while it is empty and filing is on. */}
        {events && !events.length && settings.autoSort ? (
          <Explainer
            title={t('What you will see here')}
            examples={[
              {
                label: t('Filed'),
                text: t(
                  '“React docs” → Bookmarks bar / Dev / Frontend, because your other react.dev links are there.',
                ),
              },
              {
                label: t('Filed by AI'),
                text: t(
                  '“Pasta recipe” → Other bookmarks / Cooking (new folder), suggested by Gemini when no folder matched.',
                ),
              },
              {
                label: t('Already bookmarked'),
                text: t(
                  'You saved a page that already exists in Reading list; nothing was added twice.',
                ),
              },
            ]}
          >
            {t(
              'Only bookmarks saved to the default spot are moved. If you pick a folder yourself in the star dialog, it stays there. Undo puts a bookmark back where Chrome saved it and removes any folder that was created for it.',
            )}
          </Explainer>
        ) : null}
        {!events ? null : !events.length ? (
          <div className="rounded-xl border border-border">
            <EmptyState className="py-12" icon={<History />} title={t('Nothing filed yet')}>
              {settings.autoSort
                ? t(
                    'Star any page in Chrome. If a folder already holds that site, the bookmark appears there and the move shows up here.',
                  )
                : t('Automatic filing is off. New bookmarks stay where Chrome puts them.')}
              <Button size="sm" className="mx-auto mt-3" onClick={onOpenSettings}>
                <Settings2 />
                {t('Filing settings')}
              </Button>
            </EmptyState>
          </div>
        ) : (
          <div role="list" className="overflow-hidden rounded-xl border border-border">
            <AnimatePresence initial={false}>
              {events.map((item) => (
                <ListItem
                  key={item.id}
                  role="listitem"
                  className="border-b border-border last:border-b-0"
                >
                  <div className="flex flex-wrap items-start gap-x-2 gap-y-1 px-3 py-2.5 text-xs">
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="flex items-center gap-1.5 text-sm text-foreground">
                        {titleOf(item.title)}
                        {item.undone ? (
                          <span className="text-[11px] font-normal text-muted-foreground">
                            {t('Undone')}
                          </span>
                        ) : null}
                      </p>
                      <p className="break-words text-muted-foreground">
                        {FILING_ERRORS.has(item.title) ? errorText(item.message) : item.message}
                      </p>
                      <p
                        className="mt-0.5 text-[11px] text-muted-foreground"
                        title={exactTime(item.at)}
                      >
                        {relativeTime(item.at)}
                      </p>
                    </div>
                    {item.undo && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="-my-1 -mr-1.5 ml-auto"
                        onClick={() =>
                          void undoFiling(item.id)
                            .then(() => toast(t('Move undone')))
                            .catch((e) => toast.error(errorOf(e)))
                        }
                      >
                        <Undo2 />
                        {t('Undo')}
                      </Button>
                    )}
                  </div>
                </ListItem>
              ))}
            </AnimatePresence>
          </div>
        )}
      </Page>
    </div>
  );
}
