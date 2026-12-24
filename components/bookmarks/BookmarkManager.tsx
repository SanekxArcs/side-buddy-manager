import { useState, type ComponentType } from 'react';
import {
  Activity,
  BookmarkPlus,
  CircleQuestionMark,
  Copy,
  Expand,
  FolderTree,
  History,
  Minimize2,
} from 'lucide-react';
import { openGuide } from '../../lib/guide';
import { GuideButton } from '../guide/GuideDialog';
import { useFullTab } from '../../lib/full-tab';
import { useBookmarks } from '../../lib/use-bookmarks';
import { useBookmarkIndex } from '../../lib/bookmarks/hooks';
import { useSettings } from '../../lib/bookmarks/settings';
import { BookmarkTree } from './BookmarkTree';
import { SaveView } from './SaveView';
import { DuplicatesPage } from './DuplicatesPage';
import { SiteCheckPage } from './SiteCheckPage';
import { FilingHistory } from './FilingHistory';
import { Toaster } from './toaster';
import { Button } from '../ui/button';
import { IconButton } from '../CompactControls';
import { m, Pill } from '../motion';
import { errorText, t } from '../../lib/i18n';
import { cn } from '../../lib/utils';

type View = 'tree' | 'save' | 'duplicates' | 'check' | 'history';
const VIEWS: { id: View; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: 'tree', label: 'Tree', icon: FolderTree },
  { id: 'save', label: 'Save page', icon: BookmarkPlus },
  { id: 'duplicates', label: 'Duplicates', icon: Copy },
  { id: 'check', label: 'Site check', icon: Activity },
  { id: 'history', label: 'Filing history', icon: History },
];
const VIEW_KEY = 'nested-bookmark-view';

type Props = { onOpenSettings?: (section: 'Bookmarks' | 'AI') => void };

export default function BookmarkManager({ onOpenSettings }: Props) {
  const bookmarks = useBookmarks();
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col" data-bookmark-manager>
      {!bookmarks.enabled ? (
        <div className="m-auto max-w-xs space-y-3 p-6 text-center text-xs">
          <FolderTree className="mx-auto size-6 text-muted-foreground" />
          <p className="text-sm font-medium">{t('Your Chrome bookmarks, here')}</p>
          <p className="text-muted-foreground">
            {t(
              'Browse and reorganize bookmarks as a tree, file new ones automatically and find dead or duplicate links. Changes sync with Chrome.',
            )}
          </p>
          <Button size="sm" onClick={() => void bookmarks.toggle()}>
            {t('Enable bookmarks')}
          </Button>
          <div>
            <Button
              size="xs"
              variant="ghost"
              className="text-muted-foreground"
              onClick={() => openGuide('bookmarks')}
            >
              <CircleQuestionMark />
              {t('How this view works')}
            </Button>
          </div>
          {bookmarks.error && (
            <p role="alert" className="text-destructive-text">
              {errorText(bookmarks.error)}
            </p>
          )}
        </div>
      ) : (
        <Content onOpenSettings={(section) => onOpenSettings?.(section)} />
      )}
      <Toaster />
    </div>
  );
}

function Content({ onOpenSettings }: { onOpenSettings: (section: 'Bookmarks' | 'AI') => void }) {
  const { index, error, reload } = useBookmarkIndex();
  const [settings] = useSettings();
  const fullTab = useFullTab('bookmarks');
  const [view, setViewState] = useState<View>(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY) as View | null;
      return saved && VIEWS.some((v) => v.id === saved) ? saved : 'tree';
    } catch {
      return 'tree';
    }
  });
  const setView = (next: View) => {
    setViewState(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* convenience only */
    }
  };
  if (!settings) return <p className="p-4 text-xs text-muted-foreground">{t('Loading…')}</p>;
  if (!index)
    return (
      <div className="m-auto max-w-xs space-y-3 p-6 text-center text-xs">
        <p className="text-sm font-medium">{t('Couldn’t load bookmarks')}</p>
        {error && (
          <p role="alert" className="text-muted-foreground">
            {errorText(error)}
          </p>
        )}
        <Button size="sm" onClick={() => void reload().catch(() => undefined)}>
          {t('Try again')}
        </Button>
      </div>
    );
  return (
    <>
      <div className="flex shrink-0 items-center gap-1 border-b px-2 py-1.5">
        <nav
          aria-label={t('Bookmark tools')}
          className="flex min-w-0 items-center gap-0.5 rounded-lg bg-muted p-0.5"
          onKeyDown={(e) => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
            e.preventDefault();
            const at = VIEWS.findIndex((v) => v.id === view);
            const next =
              VIEWS[(at + (e.key === 'ArrowRight' ? 1 : VIEWS.length - 1)) % VIEWS.length]!;
            setView(next.id);
            e.currentTarget.querySelector<HTMLElement>(`[data-view="${next.id}"]`)?.focus();
          }}
        >
          {VIEWS.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <Button
                key={id}
                data-view={id}
                data-tip={t(label)}
                size="xs"
                variant="ghost"
                aria-label={t(label)}
                aria-pressed={active}
                tabIndex={active ? 0 : -1}
                className="relative isolate h-7 min-w-0 gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:text-foreground after:pointer-events-none after:absolute after:top-full after:left-1/2 after:z-50 after:mt-1 after:-translate-x-1/2 after:rounded after:bg-foreground after:px-1.5 after:py-0.5 after:text-[10px] after:font-normal after:whitespace-nowrap after:text-background after:opacity-0 after:content-[attr(data-tip)] hover:after:opacity-100 focus-visible:after:opacity-100"
                onClick={() => setView(id)}
              >
                {active && <Pill id="bookmark-view" />}
                <Icon className="size-3.5 shrink-0" />
                <span className={active ? 'truncate' : 'sr-only'}>{t(label)}</span>
              </Button>
            );
          })}
        </nav>
        <span className="ml-auto" />
        <GuideButton guide="bookmarks" />
        {!fullTab.inside && (
          <IconButton
            label={fullTab.isOpen ? t('Close the bookmarks tab') : t('Open bookmarks in a tab')}
            className={fullTab.isOpen ? 'text-primary' : undefined}
            onClick={() => void (fullTab.isOpen ? fullTab.close() : fullTab.open())}
          >
            {fullTab.isOpen ? <Minimize2 className="size-3.5" /> : <Expand className="size-3.5" />}
          </IconButton>
        )}
      </div>
      <div className="flex min-h-0 w-full flex-1 flex-col">
        {/* The tree stays mounted so filter, selection and scroll survive tool switches. */}
        <div
          className={cn('min-h-0 flex-1 flex-col', view === 'tree' ? 'flex' : 'hidden')}
          aria-hidden={view !== 'tree'}
        >
          <BookmarkTree
            index={index}
            settings={settings}
            onOpenSettings={() => onOpenSettings('AI')}
          />
        </div>
        {view !== 'tree' && (
          <m.div
            key={view}
            className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
          >
            {view === 'save' && (
              <SaveView
                index={index}
                settings={settings}
                onOpenSettings={() => onOpenSettings('AI')}
              />
            )}
            {view === 'duplicates' && (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <DuplicatesPage
                  index={index}
                  settings={settings}
                  onOpenSettings={() => onOpenSettings('AI')}
                />
              </div>
            )}
            {view === 'check' && <SiteCheckPage index={index} />}
            {view === 'history' && (
              <FilingHistory
                settings={settings}
                onOpenSettings={() => onOpenSettings('Bookmarks')}
              />
            )}
          </m.div>
        )}
      </div>
      {view === 'tree' && (
        <p className="shrink-0 border-t px-2 py-1 text-[10px] text-muted-foreground tabular-nums">
          {`${index.bookmarks.length === 1 ? t('1 bookmark') : t('{0} bookmarks', [index.bookmarks.length])} · ${index.folders.length === 1 ? t('1 folder') : t('{0} folders', [index.folders.length])}`}
        </p>
      )}
    </>
  );
}
