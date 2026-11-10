import { useEffect, useState } from 'react';
import { History, Settings2, Undo2 } from 'lucide-react';
import { BOOKMARK_ACTIVITY, undoFiling, type FilingEvent } from '../../lib/bookmarks/automation';
import type { Settings } from '../../lib/bookmarks/settings';
import { Explainer, Page } from './page';
import { EmptyState } from './ui/misc';
import { toast } from './toaster';
import { Button } from '../ui/button';
import { AnimatePresence, ListItem } from '../motion';
import { errorOf, errorText, readLanguage, t } from '../../lib/i18n';

/** Titles of events whose message is an error; other messages hold user titles and folder paths. */
const FILING_ERRORS = new Set(['Bookmark not sorted', 'Could not undo', 'Could not save bookmark']);

function useFilingHistory() {
  const [events, setEvents] = useState<FilingEvent[]>();
  useEffect(() => {
    const read = () =>
      void chrome.storage.local.get(BOOKMARK_ACTIVITY).then((v) => setEvents((v[BOOKMARK_ACTIVITY] as FilingEvent[] | undefined) ?? []));
    read();
    const change = (changes: Record<string, unknown>, area: string) => {
      if (area === 'local' && BOOKMARK_ACTIVITY in changes) read();
    };
    chrome.storage.onChanged.addListener(change);
    return () => chrome.storage.onChanged.removeListener(change);
  }, []);
  return events;
}

const when = (at: number) => {
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return t('just now');
  if (minutes < 60) return t('{0} min ago', [minutes]);
  return new Date(at).toLocaleString(readLanguage(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

/** Every move the automatic filing made, newest first, each with Undo. */
export function FilingHistory({ settings, onOpenSettings }: { settings: Settings; onOpenSettings: () => void }) {
  const events = useFilingHistory();
  return (
    <div className="h-full overflow-y-auto">
      <Page
        title={t('Filing history')}
        description={
          settings.autoSort
            ? t('When you press the star in Chrome, the new bookmark is moved into the folder where it belongs. Every such move is listed here, so nothing happens behind your back.')
            : t('Automatic filing is off, so new bookmarks stay where Chrome puts them. Turn it on in settings to have them sorted for you.')
        }
        actions={
          <Button size="xs" variant="outline" onClick={onOpenSettings}>
            <Settings2 />
            {t('Filing settings')}
          </Button>
        }
      >
        <Explainer
          title={t('What you will see here')}
          examples={[
            { label: t('Filed'), text: t('“React docs” → Bookmarks bar / Dev / Frontend, because your other react.dev links are there.') },
            { label: t('Filed by AI'), text: t('“Pasta recipe” → Other bookmarks / Cooking (new folder), suggested by Gemini when no folder matched.') },
            { label: t('Already bookmarked'), text: t('You saved a page that already exists in Reading list; nothing was added twice.') },
          ]}
        >
          {t('Only bookmarks saved to the default spot are moved. If you pick a folder yourself in the star dialog, it stays there. Undo puts a bookmark back where Chrome saved it and removes any folder that was created for it.')}
        </Explainer>
        {!events ? null : !events.length ? (
          <div className="rounded-xl border border-border">
            <EmptyState className="py-12" icon={<History />} title={t('Nothing filed yet')}>
              {t('Star any page in Chrome. If a folder already holds that site, the bookmark appears there and the move shows up here.')}
            </EmptyState>
          </div>
        ) : (
          <ul className="overflow-hidden rounded-xl border border-border">
            <AnimatePresence initial={false}>
              {events.map((item) => (
                <ListItem key={item.id}>
                  <li className="flex flex-wrap items-start gap-x-2 gap-y-1 border-b border-border px-3 py-2.5 text-xs last:border-b-0">
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="font-medium text-foreground">{t(item.title)}</p>
                      <p className="break-words text-muted-foreground">
                        {FILING_ERRORS.has(item.title) ? errorText(item.message) : item.message}
                        {item.undone ? ` · ${t('Undone')}` : ''}
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground/80">{when(item.at)}</p>
                    </div>
                    {item.undo && (
                      <Button
                        size="xs"
                        variant="ghost"
                        className="ml-auto shrink-0 text-muted-foreground hover:text-foreground"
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
                  </li>
                </ListItem>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Page>
    </div>
  );
}
