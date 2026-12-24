import type { ReactNode } from 'react';
import {
  Bell,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  Clock3,
  CornerDownRight,
  Folder,
  ListChecks,
  ListTodo,
  ListTree,
  Moon,
  Pause,
  Pin,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { Fav, FolderRow, Nest, TabRow, site } from '../guide/art';
import { TabDown } from '../icons';

/**
 * Small Off / On drawings for the Behaviour settings. They reuse the guide's building blocks,
 * so they follow the theme, accent and language, and are decorative (the text beside them
 * carries the meaning).
 */
const row = 'h-5';
/** Site names stay the same in every language. */
const NAMES = {
  GitHub: 'GitHub',
  Figma: 'Figma',
  Notion: 'Notion',
  Jira: 'Jira',
  Docs: 'Docs',
  YouTube: 'YouTube',
  MDN: 'MDN',
  Spotify: 'Spotify',
} as const;
/** Chrome's own address, the same in every language. */
const BLANK = 'about:blank';

function Folder1({ title, count, end }: { title: string; count?: number; end?: ReactNode }) {
  return <FolderRow title={title} count={count} closed className={row} end={end} />;
}
function Tab({
  title,
  letter,
  color,
  saved,
  active,
  end,
  className,
}: {
  title: string;
  letter: string;
  color: string;
  saved?: boolean;
  active?: boolean;
  end?: ReactNode;
  className?: string;
}) {
  return (
    <TabRow
      title={title}
      letter={letter}
      color={color}
      saved={saved}
      active={active}
      end={end}
      className={cn(row, className)}
    />
  );
}
function Hint({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('px-1 text-[9px] leading-tight text-muted-foreground', className)}>
      {children}
    </span>
  );
}
function Chip({ children, strong }: { children: ReactNode; strong?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex h-4 shrink-0 items-center gap-1 rounded-md px-1.5 text-[9px] leading-none font-medium whitespace-nowrap',
        strong ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
      )}
    >
      {children}
    </span>
  );
}

/** Built on each render, so the words follow the interface language. */
export const previews = ({ bookmarks = true }: { bookmarks?: boolean } = {}) => ({
  foldersFirst: {
    off: (
      <>
        <Tab title={NAMES.GitHub} letter="G" color={site.github} />
        <Folder1 title={t('Research')} count={3} />
        <Tab title={NAMES.Figma} letter="F" color={site.figma} />
      </>
    ),
    on: (
      <>
        <Folder1 title={t('Research')} count={3} />
        <Tab title={NAMES.GitHub} letter="G" color={site.github} />
        <Tab title={NAMES.Figma} letter="F" color={site.figma} />
      </>
    ),
  },
  nestByOpener: {
    off: (
      <>
        <Tab title={t('Search results')} letter="G" color={site.docs} />
        <Tab title={t('Article')} letter="W" color={site.wiki} />
        <Tab title={t('Video')} letter="Y" color={site.youtube} />
      </>
    ),
    on: (
      <>
        <Tab title={t('Search results')} letter="G" color={site.docs} />
        <div className="flex min-w-0 items-center pl-1.5">
          <CornerDownRight className="size-3 shrink-0 text-muted-foreground" />
          <Tab title={t('Article')} letter="W" color={site.wiki} className="min-w-0 flex-1" />
        </div>
        <div className="flex min-w-0 items-center pl-1.5">
          <CornerDownRight className="size-3 shrink-0 text-muted-foreground" />
          <Tab title={t('Video')} letter="Y" color={site.youtube} className="min-w-0 flex-1" />
        </div>
      </>
    ),
  },
  groupFromPins: {
    off: (
      <>
        <PinTiles />
        <Folder1 title={t('Inbox')} count={2} />
        <Nest>
          <Tab title={t('Pull request')} letter="G" color={site.github} />
        </Nest>
      </>
    ),
    on: (
      <>
        <PinTiles />
        <FolderRow
          title={NAMES.GitHub}
          count={1}
          className={row}
          end={<Pin className="size-2.5 text-primary" />}
        />
        <Nest>
          <Tab title={t('Pull request')} letter="G" color={site.github} />
        </Nest>
      </>
    ),
  },
  workspacePicker: {
    off: (
      <>
        <PanelTop />
        <Folder1 title={t('Research')} count={3} />
        <Tab title={NAMES.GitHub} letter="G" color={site.github} />
      </>
    ),
    on: (
      <>
        <PanelTop picker />
        <Folder1 title={t('Research')} count={3} />
        <Tab title={NAMES.GitHub} letter="G" color={site.github} />
      </>
    ),
  },
  closeButton: {
    off: (
      <>
        <Tab
          title={NAMES.Notion}
          letter="N"
          color={site.notion}
          active
          end={
            <RowTool>
              <TabDown />
            </RowTool>
          }
        />
        <Tab title={NAMES.Notion} letter="N" color={site.notion} active end={<HoldRing />} />
        <Hint>{t('Hold for 1.5 s to close')}</Hint>
      </>
    ),
    on: (
      <>
        <Tab
          title={NAMES.Notion}
          letter="N"
          color={site.notion}
          active
          end={
            <>
              <RowTool>
                <TabDown />
              </RowTool>
              <RowTool>
                <X />
              </RowTool>
            </>
          }
        />
        <Hint>{t('Two buttons, no holding')}</Hint>
      </>
    ),
    legend: [
      {
        icon: <TabDown />,
        label: t('Save & close'),
        text: t('the tab closes and its link stays in the tree, to reopen later.'),
      },
      {
        icon: <X />,
        label: t('Close'),
        text: t('the tab closes without keeping its link. Shown only when this is on.'),
      },
      {
        icon: <HoldRing />,
        label: t('Hold to close'),
        text: t(
          'while this is off, keep Save & close pressed: a ring fills and the tab closes without saving.',
        ),
      },
    ],
  },
  switchToExisting: {
    off: (
      <>
        <Tab title={NAMES.Jira} letter="J" color={site.jira} />
        <Tab
          title={NAMES.Jira}
          letter="J"
          color={site.jira}
          active
          end={<Badge>{t('New')}</Badge>}
        />
      </>
    ),
    on: (
      <>
        <Tab
          title={NAMES.Jira}
          letter="J"
          color={site.jira}
          active
          end={<Badge>{t('Shown')}</Badge>}
        />
        <Hint>{t('No second tab')}</Hint>
      </>
    ),
  },
  preventDuplicates: {
    off: (
      <>
        <Tab title={NAMES.Docs} letter="D" color={site.docs} />
        <Tab
          title={NAMES.Docs}
          letter="D"
          color={site.docs}
          active
          end={<Badge>{t('Copy')}</Badge>}
        />
        <Tab title={NAMES.Docs} letter="D" color={site.docs} end={<Badge>{t('Copy')}</Badge>} />
      </>
    ),
    on: (
      <>
        <Tab title={NAMES.Docs} letter="D" color={site.docs} active />
        <Hint className="flex items-center gap-1">
          <X className="size-2.5" />
          {t('The new copy closes')}
        </Hint>
      </>
    ),
  },
  closeBlankTabs: {
    off: (
      <>
        <Tab title={t('New tab')} letter="+" color={site.wiki} />
        <Tab title={BLANK} letter="·" color={site.wiki} />
        <Tab title={t('New tab')} letter="+" color={site.wiki} active />
      </>
    ),
    on: (
      <>
        <Tab title={t('New tab')} letter="+" color={site.wiki} active />
        <Hint className="flex items-center gap-1">
          <X className="size-2.5" />
          {t('Empty tabs close')}
        </Hint>
      </>
    ),
  },
  archive: {
    off: (
      <>
        <Folder1 title={t('Old project')} count={6} />
        <Folder1 title={t('Research')} count={3} />
      </>
    ),
    on: (
      <>
        <div className="rounded-md bg-card px-1.5 py-1 ring-1 ring-foreground/[0.08]">
          <span className="block truncate font-medium">{t('Old project')}</span>
          <span className="block text-[9px] text-muted-foreground">
            {t('Unused for {0} days', [30])}
          </span>
          <span className="mt-0.5 flex gap-1">
            <Chip strong>{t('Archive')}</Chip>
            <Chip>{t('Keep')}</Chip>
          </span>
        </div>
        <Folder1 title={t('Research')} count={3} />
      </>
    ),
  },
  sleep: {
    off: (
      <>
        <Tab title={NAMES.YouTube} letter="Y" color={site.youtube} />
        <Tab title={NAMES.Figma} letter="F" color={site.figma} />
        <Hint>{t('Both keep using memory')}</Hint>
      </>
    ),
    on: (
      <>
        <Tab
          title={NAMES.YouTube}
          letter="Y"
          color={site.youtube}
          end={<Moon className="size-2.5 text-muted-foreground" />}
          className="opacity-60"
        />
        <Tab title={NAMES.Figma} letter="F" color={site.figma} active />
        <Hint>{t('Reloads when opened')}</Hint>
      </>
    ),
  },
  stale: {
    off: (
      <>
        <Tab
          title={NAMES.MDN}
          letter="M"
          color={site.mdn}
          end={<span className="text-[9px] text-muted-foreground">{t('{0} d', [12])}</span>}
        />
        <Hint>{t('Stays open')}</Hint>
      </>
    ),
    on: (
      <>
        <Tab
          title={NAMES.MDN}
          letter="M"
          color={site.mdn}
          saved
          end={<BookmarkCheck className="size-2.5 text-muted-foreground" />}
        />
        <Hint>{t('Saved link, same place')}</Hint>
      </>
    ),
  },
  agentGroups: {
    off: (
      <>
        <Folder1 title={t('Research')} count={3} />
        <Folder1 title={'✅ ' + t('Agent task')} count={4} />
        <Folder1 title={t('Client project')} count={2} />
      </>
    ),
    on: (
      <>
        <Folder1 title={t('Research')} count={3} />
        <Folder1 title={t('Client project')} count={2} />
        <span className="mt-0.5 px-1 text-[9px] font-semibold text-muted-foreground uppercase">
          {t('Agents')}
        </span>
        <Folder1 title={'✅ ' + t('Agent task')} count={4} />
      </>
    ),
  },
  agentClose: {
    off: (
      <>
        <span className="px-1 text-[9px] font-semibold text-muted-foreground uppercase">
          {t('Agents')}
        </span>
        <Folder1
          title={'⌛ ' + t('Agent task')}
          count={4}
          end={<Clock3 className="size-2.5 text-muted-foreground" />}
        />
        <Hint>{t('Stays until you close it')}</Hint>
      </>
    ),
    on: (
      <>
        <span className="px-1 text-[9px] font-semibold text-muted-foreground uppercase">
          {t('Agents')}
        </span>
        <Hint className="flex items-center gap-1">
          <Trash2 className="size-2.5" />
          {t('Moved to Recently removed')}
        </Hint>
      </>
    ),
  },
  tasks: {
    off: <MenuStrip bookmarks={bookmarks} />,
    on: (
      <>
        <MenuStrip tasks bookmarks={bookmarks} />
        <div className="flex items-center gap-1 px-1">
          <ListChecks className="size-3 text-primary" />
          <span className="truncate">{t('Send the report')}</span>
          <Bell className="ml-auto size-2.5 text-muted-foreground" />
        </div>
      </>
    ),
    legend: [
      {
        icon: <ListTree />,
        label: t('Tabs'),
        text: t('the tree of workspaces, folders and tabs.'),
      },
      // The Bookmarks view is in the bar only while bookmark access is on.
      ...(bookmarks
        ? [
            {
              icon: <Bookmark />,
              label: t('Bookmarks'),
              text: t('Chrome bookmarks and saved pages.'),
            },
          ]
        : []),
      { icon: <Clock3 />, label: t('Tracker'), text: t('time spent on sites today.') },
      {
        icon: <ListTodo className="text-primary" />,
        label: t('Tasks'),
        text: t('to-dos and habits. Appears only while this is on.'),
      },
      { icon: <Sparkles />, label: t('AI'), text: t('AI tools, with your Gemini key.') },
      { icon: <Search />, label: t('Search'), text: t('find tabs, links, bookmarks and tasks.') },
    ],
  },
  mediaControls: {
    off: (
      <Tab
        title={NAMES.Spotify}
        letter="S"
        color={site.spotify}
        end={<Volume2 className="size-3 text-primary" />}
      />
    ),
    on: (
      <Tab
        title={NAMES.Spotify}
        letter="S"
        color={site.spotify}
        end={
          <span className="flex items-center gap-0.5 text-foreground">
            <SkipBack className="size-2.5" />
            <Pause className="size-2.5" />
            <SkipForward className="size-2.5" />
            <Volume2 className="size-3 text-primary" />
          </span>
        }
      />
    ),
  },
  mediaPanel: {
    off: (
      <>
        <PanelTop sound />
        <Tab title={NAMES.GitHub} letter="G" color={site.github} />
      </>
    ),
    on: (
      <>
        <PanelTop sound />
        <div className="flex items-center gap-1 rounded-md bg-card px-1 py-0.5 ring-1 ring-foreground/[0.08]">
          <Fav letter="S" color={site.spotify} />
          <span className="min-w-0 truncate">{NAMES.Spotify}</span>
          <Pause className="ml-auto size-2.5" />
          <Volume2 className="size-2.5 text-primary" />
        </div>
        <Tab title={NAMES.GitHub} letter="G" color={site.github} />
      </>
    ),
  },
});

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-primary/15 px-1 text-[8px] leading-3 font-medium text-primary">
      {children}
    </span>
  );
}
function PinTiles() {
  return (
    <div className="flex gap-1 px-1 pb-0.5">
      {(
        [
          ['G', site.github, true],
          ['F', site.figma, false],
          ['S', site.slack, false],
        ] as const
      ).map(([letter, color, on]) => (
        <span
          key={letter}
          className={cn(
            'flex size-5 items-center justify-center rounded-md bg-card ring-1 ring-foreground/[0.08]',
            on && 'ring-primary/60',
          )}
        >
          <Fav letter={letter} color={color} />
        </span>
      ))}
    </div>
  );
}
/** The panel's top rows: optionally the workspace picker and the speaker. */
function PanelTop({ picker, sound }: { picker?: boolean; sound?: boolean }) {
  return (
    <div className="flex h-5 items-center gap-1 border-b border-border/60 px-1 pb-0.5">
      {picker ? (
        <span className="flex min-w-0 flex-1 items-center gap-1 rounded-md bg-card px-1 ring-1 ring-foreground/[0.08]">
          <span className="size-1.5 shrink-0 rounded-full bg-[#7c8cf8]" />
          <span className="truncate font-medium">{t('Work')}</span>
          <ChevronDown className="ml-auto size-2.5 text-muted-foreground" />
        </span>
      ) : (
        <span className="flex-1" />
      )}
      {sound && <Volume2 className="size-3 text-primary" />}
      <Folder className="size-3 text-muted-foreground" />
    </div>
  );
}
/** The real menu bar: view icons on the left (the open one filled), tools on the right. */
function MenuStrip({ tasks, bookmarks }: { tasks?: boolean; bookmarks?: boolean }) {
  const views = [ListTree, ...(bookmarks ? [Bookmark] : []), Clock3, ...(tasks ? [ListTodo] : [])];
  return (
    <div className="flex min-w-0 items-center gap-1">
      <span className="inline-flex min-w-0 items-center gap-0.5 rounded-md bg-muted p-0.5">
        {views.map((Icon, i) => (
          <span
            key={i}
            className={cn(
              'flex size-[18px] shrink-0 items-center justify-center rounded text-muted-foreground',
              i === 0 && 'active-fill text-foreground',
              tasks && Icon === ListTodo && 'bg-primary/15 text-primary ring-1 ring-primary/40',
            )}
          >
            <Icon className="size-3" />
          </span>
        ))}
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-0.5 text-muted-foreground">
        <Sparkles className="size-3" />
        <Search className="size-3" />
      </span>
    </div>
  );
}
/** A small icon button at the end of a tab row, as in the tree. */
function RowTool({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-4 items-center justify-center rounded text-muted-foreground [&_svg]:size-3">
      {children}
    </span>
  );
}
/** Save & close while it is held: the red X inside a ring that fills. */
function HoldRing() {
  return (
    <span className="relative flex size-4 items-center justify-center text-destructive-text">
      <svg viewBox="0 0 20 20" className="absolute inset-0 size-4 -rotate-90">
        <circle cx="10" cy="10" r="8" fill="none" stroke="var(--border)" strokeWidth="2" />
        <circle
          cx="10"
          cy="10"
          r="8"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset="0.35"
          strokeLinecap="round"
        />
      </svg>
      <X className="size-2" />
    </span>
  );
}
