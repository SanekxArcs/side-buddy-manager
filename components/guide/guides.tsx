import type { ComponentType, ReactNode } from 'react';
import {
  Activity,
  AppWindow,
  Archive,
  ArrowUp,
  Bell,
  Bookmark,
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Compass,
  Copy,
  Expand,
  Flame,
  Folder,
  FolderPlus,
  FolderTree,
  History,
  ListTodo,
  ListTree,
  Mic,
  Moon,
  MoreHorizontal,
  Pause,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  SquareCheck,
  Star,
  StickyNote,
  Sun,
  Undo2,
  X,
} from 'lucide-react';
import { t } from '../../lib/i18n';
import type { GuideId } from '../../lib/guide';
import { cn } from '../../lib/utils';
import { FolderDownFilled, TabDown } from '../icons';
import { SideBuddyLogo } from '../SideBuddyLogo';
import {
  Art,
  Card,
  Fav,
  Flow,
  FolderRow,
  Key,
  Nest,
  Note,
  Num,
  Seg,
  SegBar,
  Spot,
  StripTab,
  TabRow,
  Tag,
  Tool,
  site,
} from './art';

export type GuideStep = {
  title: string;
  text: string;
  art: ReactNode;
  /** Numbered lines; each number matches a pin in the drawing. */
  points?: string[];
  /** Extra lines without a pin. */
  bullets?: string[];
};
export type Guide = {
  id: GuideId;
  name: string;
  icon: ComponentType<{ className?: string }>;
  steps: GuideStep[];
};

/** The order of the tour: the idea first, then the views as the bottom bar lists them. */
export const GUIDE_ORDER: GuideId[] = ['start', 'tabs', 'bookmarks', 'tracker', 'tasks'];

export const guideMeta: Record<
  GuideId,
  { name: () => string; icon: ComponentType<{ className?: string }> }
> = {
  start: { name: () => t('Start here'), icon: Compass },
  tabs: { name: () => t('Tabs'), icon: ListTree },
  bookmarks: { name: () => t('Bookmarks'), icon: Bookmark },
  tracker: { name: () => t('Tracker'), icon: Clock3 },
  tasks: { name: () => t('Tasks'), icon: ListTodo },
};

const strip = [
  site.github,
  site.figma,
  site.docs,
  site.youtube,
  site.jira,
  site.gmail,
  site.slack,
  site.mdn,
  site.spotify,
  site.notion,
];
const many = Array.from({ length: 30 }, (_, i) => strip[i % strip.length]!);

/** The bottom bar of the panel, as every view shows it. */
function FooterBar({
  on,
  pins,
}: {
  on: 'tabs' | 'bookmarks' | 'tracker' | 'tasks';
  pins?: boolean;
}) {
  const wrap = (n: number, node: ReactNode) =>
    pins ? (
      <Spot n={n} at="tr">
        {node}
      </Spot>
    ) : (
      node
    );
  return (
    <div className="flex items-center gap-1.5">
      <SegBar className="gap-1.5">
        {wrap(
          1,
          <Seg on={on === 'tabs'}>
            <ListTree />
            {on === 'tabs' && t('Tabs')}
          </Seg>,
        )}
        {wrap(
          2,
          <Seg on={on === 'bookmarks'}>
            <Bookmark />
            {on === 'bookmarks' && t('Bookmarks')}
          </Seg>,
        )}
        {wrap(
          3,
          <Seg on={on === 'tracker'}>
            <Clock3 />
            {on === 'tracker' && t('Tracker')}
            <span className="tabular-nums">{'5:59'}</span>
          </Seg>,
        )}
        {wrap(
          4,
          <Seg on={on === 'tasks'}>
            <ListTodo />
            {on === 'tasks' && t('Tasks')}
          </Seg>,
        )}
      </SegBar>
      <span className="ml-auto flex items-center gap-1.5">
        {wrap(
          5,
          <Tool>
            <Sparkles />
          </Tool>,
        )}
        {wrap(
          6,
          <Tool>
            <Search />
          </Tool>,
        )}
        {wrap(
          7,
          <span className="flex items-center">
            <Tool>
              <Sun />
            </Tool>
            <SideBuddyLogo className="size-4" />
          </span>,
        )}
      </span>
    </div>
  );
}

function start(): GuideStep[] {
  return [
    {
      title: t('Hundreds of tabs, without keeping them open'),
      text: t(
        'Side Buddy keeps every project as a tree of folders in the side panel. A page you are not using right now is closed in Chrome and stays in the tree as a saved link. One click opens it again, in the same folder.',
      ),
      art: (
        <Art>
          <Note className="font-medium text-destructive-text">
            {t('Without it: 280 tabs open')}
          </Note>
          <div className="flex gap-px rounded-md border-b border-border px-1 pt-1">
            {many.map((color, i) => (
              <StripTab key={i} color={color} />
            ))}
          </div>
          <Flow down className="self-center py-0.5" />
          <Note className="font-medium text-primary">
            {t('With it: 23 open, the rest saved in folders')}
          </Note>
          <div className="flex items-start gap-2">
            <div className="flex min-w-0 flex-1 gap-px rounded-md border-b border-border px-1 pt-1">
              {strip.slice(0, 4).map((color, i) => (
                <StripTab key={i} color={color} wide />
              ))}
            </div>
            <Card className="w-[54%] shrink-0 p-1">
              <FolderRow title={t('Client project')} count={41} closed />
              <FolderRow title={t('Research')} count={86} closed tone="var(--warning)" />
              <FolderRow title={t('Development')} count={130} closed tone="var(--success)" />
            </Card>
          </div>
        </Art>
      ),
      bullets: [
        t('Chrome stays fast: only the tabs you work with are open.'),
        t('Nothing is lost: a saved link stays until you remove it.'),
        t('Everything is stored in this browser. No account is needed.'),
      ],
    },
    {
      title: t('Folders inside folders'),
      text: t(
        'A Chrome tab group has one level: a group cannot hold another group. Here a folder holds tabs and other folders, as deep as the project needs.',
      ),
      art: (
        <Art className="flex-row items-stretch gap-2">
          <div className="flex w-[31%] shrink-0 flex-col gap-1.5">
            <Note className="font-medium">{t('Chrome: one level')}</Note>
            <div className="flex items-center gap-px">
              <span className="rounded-[4px] bg-[#2684ff] px-1 text-[9px] leading-4 font-medium text-white">
                {t('Client project')}
              </span>
            </div>
            <div className="flex gap-px border-t-2 border-[#2684ff] pt-0.5">
              {strip.slice(0, 5).map((color, i) => (
                <StripTab key={i} color={color} />
              ))}
            </div>
            <span className="mt-auto flex items-center gap-1 text-[10px] leading-tight text-destructive-text">
              <X className="size-3 shrink-0" />
              {t('No group inside a group')}
            </span>
          </div>
          <div className="w-px shrink-0 bg-border" />
          <div className="flex min-w-0 flex-1 flex-col">
            <Note className="mb-1 font-medium text-primary">{t('Side Buddy: any depth')}</Note>
            <FolderRow title={t('Work')} end={<Num n={1} />} />
            <Nest>
              <FolderRow title={t('Client project')} count={41} end={<Num n={2} />} />
              <Nest>
                <FolderRow title={t('Research')} count={12} tone="var(--warning)" />
                <Nest>
                  <TabRow
                    title={t('Pricing page')}
                    letter="W"
                    color={site.wiki}
                    end={<Num n={3} />}
                  />
                  <TabRow title={t('Feature comparison')} letter="N" color={site.notion} saved />
                </Nest>
              </Nest>
            </Nest>
          </div>
        </Art>
      ),
      points: [
        t('A workspace is a separate tree for a big area, such as Work or Personal.'),
        t('A folder is a project or a topic. Folders go into folders.'),
        t('Tabs and saved links live inside folders.'),
      ],
    },
    {
      title: t('Open tab or saved link'),
      text: t(
        'Every row of the tree is one of two things: a tab that is open in Chrome now, or a link that is saved here and closed in Chrome.',
      ),
      art: (
        <Art>
          <TabRow
            title={t('Feature comparison')}
            letter="N"
            color={site.notion}
            hover
            end={
              <>
                <Tag tone="var(--primary)">{t('Live')}</Tag>
                <Num n={1} />
              </>
            }
          />
          <div className="flex items-center justify-around py-0.5">
            <Flow down>{t('Save & close')}</Flow>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-primary">
              <ArrowUp className="size-3.5" strokeWidth={2.5} />
              {t('Click to open again')}
            </span>
          </div>
          <TabRow
            title={t('Feature comparison')}
            letter="N"
            color={site.notion}
            saved
            hover
            end={
              <>
                <Tag>{t('Saved')}</Tag>
                <Num n={2} />
              </>
            }
          />
        </Art>
      ),
      points: [
        t('Bright row with a dot: the tab is open. Click it to switch to that tab.'),
        t('Dimmed row: a saved link, closed in Chrome. Click it to open the page again.'),
      ],
      bullets: [
        t(
          'Save & close turns an open tab into a saved link. In a new workspace, a tab you close in Chrome stays here as a saved link too.',
        ),
      ],
    },
    {
      title: t('One panel, four views'),
      text: t(
        'The bottom bar switches between the views and holds the tools that work everywhere.',
      ),
      art: (
        <Art className="min-h-24 px-4">
          <FooterBar on="tabs" pins />
        </Art>
      ),
      points: [
        t('Tabs: your tree of folders, open tabs and saved links.'),
        t('Bookmarks: your Chrome bookmarks, with tools to clean them up.'),
        t('Tracker: where your time in the browser went. Off until you turn it on.'),
        t('Tasks: to-dos and habits. Turn it on in Settings → Behaviour.'),
        t('Auto group: sorts tabs into folders by rules or with AI.'),
        t('Search everything. Alt+Shift+K opens it on any page.'),
        t('Light or dark theme, and Settings.'),
      ],
      bullets: [
        t('Every view has a ? button at the top. It opens the guide for that view.'),
        t('Right-click the bar to move it to the top or the bottom of the panel.'),
      ],
    },
  ];
}

function tabs(): GuideStep[] {
  return [
    {
      title: t('The top of the panel'),
      text: t('The top rows show where you are and how much is open.'),
      art: (
        <Art className="gap-3">
          <div className="flex items-center gap-2">
            <Spot n={1} className="h-6 min-w-0 flex-1 gap-1.5 px-1.5">
              <span className="size-2 shrink-0 rounded-full bg-[#7c8cf8]" />
              <span className="truncate font-medium">{t('Work')}</span>
              <ChevronRight className="ml-auto size-3 rotate-90 text-muted-foreground" />
            </Spot>
            <Spot n={2}>
              <Tool>
                <SlidersHorizontal />
              </Tool>
            </Spot>
            <Spot n={3}>
              <Tool>
                <AppWindow />
              </Tool>
            </Spot>
            <Spot n={4}>
              <Tool>
                <Plus />
              </Tool>
            </Spot>
          </div>
          <div className="flex items-center justify-between gap-2">
            <Spot
              n={5}
              at="bl"
              className="shrink-0 gap-1 px-1 py-0.5 text-[9px] whitespace-nowrap text-muted-foreground"
            >
              <span className="size-1.5 shrink-0 rounded-full bg-primary" />
              {t('{0} live', [23])}
              {', '}
              {t('{0} saved', [257])}
            </Spot>
            <Spot
              n={6}
              at="br"
              className="shrink-0 gap-0.5 px-1 py-0.5 text-[9px] whitespace-nowrap text-muted-foreground"
            >
              {t('Recent folders')}
              <ChevronRight className="size-3 rotate-90" />
            </Spot>
          </div>
        </Art>
      ),
      points: [
        t('Workspace: switch between separate trees, such as Work and Personal.'),
        t('Workspace settings: name, colour, and what happens when a tab closes.'),
        t('Windows: every Chrome window with its tab count. Click one to go to it.'),
        t('New workspace.'),
        t('How many tabs are open and how many links are saved in this workspace.'),
        t('Recent folders: jump back to a folder you used lately.'),
      ],
    },
    {
      title: t('Pinned tabs'),
      text: t(
        'Sites you open every day sit at the top as tiles. A pin keeps its place even when its tab is closed.',
      ),
      art: (
        <Art>
          <Note>{t('Pinned tabs')}</Note>
          <div className="grid grid-cols-5 gap-1.5">
            {(
              [
                ['G', site.github, false, 1],
                ['F', site.figma, false, 0],
                ['N', site.notion, true, 2],
                ['Y', site.youtube, true, 0],
              ] as const
            ).map(([letter, color, closed, pin]) => (
              <span
                key={letter}
                className={cn(
                  'relative flex aspect-square items-center justify-center rounded-lg bg-card ring-1 ring-foreground/[0.08]',
                  pin > 0 && 'outline-1 outline-offset-2 outline-primary/60 outline-dashed',
                )}
              >
                <Fav letter={letter} color={color} dim={closed} className="scale-125" />
                {pin > 0 && <Num n={pin} className="absolute -top-2 -right-2" />}
              </span>
            ))}
            <span className="relative flex aspect-square items-center justify-center rounded-lg bg-card ring-1 ring-foreground/[0.08] outline-1 outline-offset-2 outline-primary/60 outline-dashed">
              <Folder className="size-4 text-primary" />
              <Num n={3} className="absolute -top-2 -right-2" />
            </span>
          </div>
        </Art>
      ),
      points: [
        t('Click a tile to switch to the site, or to open it if it is closed.'),
        t('A dimmed tile is a pin whose tab is closed.'),
        t('A pinned folder: the tile opens the folder’s tabs right in the grid.'),
      ],
      bullets: [
        t('To pin something, right-click a tab or a folder and choose Pin.'),
        t('Drag tiles to rearrange them. Right-click a tile to change its size or icon.'),
        t('Press and hold an open tile for a second to save & close its tab.'),
      ],
    },
    {
      title: t('The tree'),
      text: t('Below the pins is the tree of the workspace: folders, open tabs and saved links.'),
      art: (
        <Art className="gap-0">
          <FolderRow title={t('Client project')} count={4} end={<Num n={1} />} />
          <Nest>
            <FolderRow title={t('Research')} count={2} tone="var(--warning)" />
            <Nest>
              <TabRow
                title={t('Feature comparison')}
                letter="N"
                color={site.notion}
                active
                end={<Num n={2} />}
              />
              <TabRow
                title={t('Pricing page')}
                letter="W"
                color={site.wiki}
                saved
                end={<Num n={3} />}
              />
            </Nest>
            <TabRow
              title={t('Meeting notes')}
              letter="D"
              color={site.docs}
              end={
                <>
                  <Tag tone="var(--primary)">{t('In progress')}</Tag>
                  <StickyNote className="size-3 text-muted-foreground" />
                  <Star className="size-3 fill-warning text-warning" />
                  <Num n={4} />
                </>
              }
            />
            <TabRow title={'GitHub · Pull requests'} letter="G" color={site.github} saved />
          </Nest>
        </Art>
      ),
      points: [
        t('Folder. The arrow folds it; the number shows how many tabs are inside.'),
        t('Open tab: bright, with a dot. The tab Chrome is showing now is highlighted.'),
        t('Saved link: dimmed. Click it to open the page.'),
        t('A status, a note icon or a star tells you more about an item.'),
      ],
      bullets: [
        t('Drag a row to reorder it or to drop it into a folder.'),
        t('New tabs you open in Chrome appear in the tree on their own.'),
      ],
    },
    {
      title: t('Buttons on a row'),
      text: t('Point at a row and its buttons appear on the right. Which ones depends on the row.'),
      art: (
        <Art>
          <TabRow
            title={t('Meeting notes')}
            letter="D"
            color={site.docs}
            hover
            end={
              <>
                <Spot n={1}>
                  <Tool>
                    <TabDown />
                  </Tool>
                </Spot>
                <Tool>
                  <MoreHorizontal />
                </Tool>
              </>
            }
          />
          <TabRow
            title={t('Pricing page')}
            letter="W"
            color={site.wiki}
            saved
            hover
            end={
              <>
                <Spot n={2}>
                  <Tool>
                    <X />
                  </Tool>
                </Spot>
                <Tool>
                  <MoreHorizontal />
                </Tool>
              </>
            }
          />
          <FolderRow
            title={t('Research')}
            count={12}
            tone="var(--warning)"
            className="bg-card ring-1 ring-foreground/[0.06]"
            end={
              <>
                <Spot n={3}>
                  <Tool>
                    <FolderDownFilled />
                  </Tool>
                </Spot>
                <Spot n={4} className="ml-1.5">
                  <Tool>
                    <MoreHorizontal />
                  </Tool>
                </Spot>
              </>
            }
          />
        </Art>
      ),
      points: [
        t(
          'On an open tab, Save & close keeps the link here and closes the tab in Chrome. Hold the button for 1.5 seconds to close without saving.',
        ),
        t('On a saved link, ✕ removes it from the tree.'),
        t(
          'On a folder, one button saves and closes all its open tabs, or opens all its saved links.',
        ),
        t(
          '⋯ opens the menu: pin, sleep, notes, status, move, rules and more. A right-click opens the same menu.',
        ),
      ],
    },
    {
      title: t('Add, move, select'),
      text: t('New things start at the bottom of the tree. Several rows can be handled at once.'),
      art: (
        <Art>
          <Card className="space-y-1">
            <div className="flex items-center gap-1.5 px-1">
              <span className="font-medium">{t('{0} selected', [2])}</span>
              <Num n={3} className="ml-auto" />
            </div>
            <TabRow
              title={t('Meeting notes')}
              letter="D"
              color={site.docs}
              className="bg-accent"
              end={<SquareCheck className="size-3 text-primary" />}
            />
            <TabRow
              title={t('Pricing page')}
              letter="W"
              color={site.wiki}
              saved
              className="bg-accent"
              end={<SquareCheck className="size-3 text-primary" />}
            />
          </Card>
          <div className="flex items-center justify-center gap-3 pt-1.5 text-[10px] text-muted-foreground">
            <Spot n={1} className="gap-1 px-1.5 py-0.5">
              <Plus className="size-3" />
              {t('New tab')}
            </Spot>
            <span className="h-3 w-px bg-border" />
            <Spot n={2} className="gap-1 px-1.5 py-0.5">
              <FolderPlus className="size-3" />
              {t('New folder')}
            </Spot>
          </div>
        </Art>
      ),
      points: [
        t('New tab opens a tab in this workspace.'),
        t(
          'New folder adds a folder to the workspace. For a folder inside a folder, open the folder’s menu and choose New folder inside.',
        ),
        t(
          'Ctrl-click or Shift-click rows to select several. Then move them, open them or save and close them together.',
        ),
      ],
      bullets: [t('Right-click an empty place to add a saved link by typing its address.')],
    },
    {
      title: t('Search everything'),
      text: t('One search for tabs, saved links, folders, workspaces and bookmarks.'),
      art: (
        <Art>
          <Card className="space-y-1 p-2">
            <div className="flex items-center gap-1.5 border-b pb-1.5">
              <Search className="size-3 text-muted-foreground" />
              <span className="font-medium">{'pricng'}</span>
              <span className="h-3 w-px animate-pulse bg-primary" />
              <Num n={1} className="ml-auto" />
            </div>
            <TabRow
              title={t('Pricing page')}
              letter="W"
              color={site.wiki}
              saved
              className="bg-accent"
              end={
                <>
                  <Tag>{t('Saved')}</Tag>
                  <Num n={2} />
                </>
              }
            />
            <TabRow
              title={'Figma · Pricing'}
              letter="F"
              color={site.figma}
              end={<Tag tone="var(--primary)">{t('Live')}</Tag>}
            />
            <div className="flex items-center gap-1 pt-0.5 text-[9px] text-muted-foreground">
              <Key>{'↑'}</Key>
              <Key>{'↓'}</Key>
              <Key>{'Enter'}</Key>
              <Key>{'Esc'}</Key>
              <Num n={3} className="ml-auto" />
            </div>
          </Card>
          <div className="flex items-center justify-center gap-1 pt-1">
            <Key>{'Alt'}</Key>
            <Key>{'Shift'}</Key>
            <Key>{'K'}</Key>
          </div>
        </Art>
      ),
      points: [
        t('Type a few letters. Names, addresses and notes are searched, and typos are forgiven.'),
        t('Each result says what it is: an open tab, a saved link, a folder or a bookmark.'),
        t('↑ and ↓ move, Enter opens, Esc closes.'),
      ],
      bullets: [
        t('Alt+Shift+K opens search on top of any page, even when the panel is closed.'),
        t(
          'Include bookmarks adds your Chrome bookmarks. Ask AI searches by meaning and needs a Gemini key.',
        ),
      ],
    },
    {
      title: t('Let it tidy up for you'),
      text: t('A few helpers keep the tree in order without daily work.'),
      art: (
        <Art>
          <Card className="flex items-center gap-1.5">
            <Fav letter="G" color={site.github} />
            <span className="truncate font-medium">{'github.com'}</span>
            <Flow className="shrink-0" />
            <Folder className="size-3 shrink-0 text-primary" />
            <span className="truncate font-semibold">{t('Development')}</span>
            <Num n={1} className="ml-auto" />
          </Card>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                [Sparkles, t('Auto group'), 2],
                [Moon, t('Sleep'), 3],
                [Archive, t('Archive'), 4],
              ] as const
            ).map(([Icon, label, n]) => (
              <Card key={n} className="relative flex flex-col items-center gap-1 py-2 text-center">
                <Icon className="size-3.5 text-primary" />
                <span className="max-w-full truncate text-[10px]">{label}</span>
                <Num n={n} className="absolute -top-1.5 -right-1.5" />
              </Card>
            ))}
          </div>
        </Art>
      ),
      points: [
        t(
          'Rules: a folder can claim a site, so new tabs from github.com go straight to Development. Set them in the folder’s menu, under Automatic routing.',
        ),
        t(
          'Auto group, in the bottom bar, applies all rules at once or asks AI to suggest folders. You review before anything moves.',
        ),
        t(
          'Sleep unloads a tab to free memory; it wakes when you open it. Settings can do it for tabs left unused.',
        ),
        t('Archive puts a finished folder away at the bottom of the tree, without deleting it.'),
      ],
    },
    {
      title: t('Nothing gets lost'),
      text: t('Mistakes are cheap here: almost everything can be brought back.'),
      art: (
        <Art>
          <Card className="flex items-center gap-2 px-2">
            <span className="flex-1 truncate">{t('Removed.')}</span>
            <span className="flex h-5 items-center gap-1 rounded-md border px-1.5 text-[10px] font-medium">
              <Undo2 className="size-3" />
              {t('Undo')}
            </span>
            <Num n={1} />
          </Card>
          <Card className="space-y-1.5 px-2 py-2">
            {(
              [
                [t('Recently removed · 30 days'), 2],
                [t('Automatic snapshots'), 3],
                [t('Full backup'), 4],
              ] as const
            ).map(([label, n]) => (
              <div key={n} className="flex items-center gap-1.5">
                <Check className="size-3 shrink-0 text-primary" />
                <span className="truncate">{label}</span>
                <Num n={n} className="ml-auto" />
              </div>
            ))}
          </Card>
        </Art>
      ),
      points: [
        t('Undo: press Ctrl+Z, or the Undo button that shows after a move or a removal.'),
        t('Recently removed keeps deleted items for 30 days.'),
        t(
          'Snapshots: the whole tree is copied every 15 minutes when something changed. The last 8 copies are kept.',
        ),
        t('Full backup: one file with everything. Make one before moving to another computer.'),
      ],
      bullets: [t('All of this is in Settings → Data.')],
    },
  ];
}

function bookmarks(): GuideStep[] {
  return [
    {
      title: t('Your Chrome bookmarks, in the panel'),
      text: t(
        'This view works with your real Chrome bookmarks: what you change here changes in Chrome, and the other way round. The first time, press Enable bookmarks and allow access.',
      ),
      art: (
        <Art className="min-h-24 px-4">
          <div className="flex items-center gap-2">
            <SegBar className="gap-2">
              <Spot n={1}>
                <Seg on>
                  <FolderTree />
                  {t('Bookmarks')}
                </Seg>
              </Spot>
              {([BookmarkPlus, Copy, Activity, History] as const).map((Icon, i) => (
                <Spot key={i} n={i + 2}>
                  <Seg>
                    <Icon />
                  </Seg>
                </Spot>
              ))}
            </SegBar>
            <Spot n={6} className="ml-auto">
              <Tool>
                <Expand />
              </Tool>
            </Spot>
          </div>
        </Art>
      ),
      points: [
        t('Bookmarks: the whole tree of your bookmarks.'),
        t('Save page: bookmark the page you are on, into the right folder.'),
        t('Duplicates: bookmarks saved more than once.'),
        t('Site check: links that no longer work.'),
        t('Filing history: what was filed automatically, with Undo.'),
        t('Open the bookmarks in a full tab when you need more room.'),
      ],
    },
    {
      title: t('The bookmark tree'),
      text: t('Browse, rename and move bookmarks without opening Chrome’s bookmark manager.'),
      art: (
        <Art>
          <div className="flex items-center gap-2">
            <Spot n={1} className="h-6 min-w-0 flex-1 gap-1.5 px-1.5 text-muted-foreground">
              <Search className="size-3 shrink-0" />
              <span className="truncate">{t('Filter bookmarks')}</span>
            </Spot>
            <Spot n={2}>
              <Tool>
                <FolderPlus />
              </Tool>
              <Tool>
                <Plus />
              </Tool>
            </Spot>
            <Spot n={3}>
              <Tool>
                <SquareCheck />
              </Tool>
            </Spot>
            <Spot n={4}>
              <Tool>
                <Sparkles />
              </Tool>
            </Spot>
          </div>
          <div className="pt-1.5">
            <FolderRow title={t('Development')} count={5} tone="var(--success)" />
            <Nest>
              <TabRow title={'MDN Web Docs'} letter="M" color={site.mdn} saved />
              <FolderRow
                title={t('Read later')}
                count={2}
                closed
                className="bg-card ring-1 ring-foreground/[0.06]"
                end={
                  <Spot n={5}>
                    <Tool>
                      <BookmarkPlus />
                    </Tool>
                    <Tool>
                      <MoreHorizontal />
                    </Tool>
                  </Spot>
                }
              />
            </Nest>
          </div>
        </Art>
      ),
      points: [
        t('Filter: type to narrow the tree.'),
        t('New folder and new bookmark.'),
        t('Select several bookmarks, then move or delete them together.'),
        t('AI sort suggests better folders. You review every move. It needs a Gemini key.'),
        t(
          'On a row: save the current page into this folder, or open the menu to rename, sort A–Z or open everything inside.',
        ),
      ],
      bullets: [
        t('Drag bookmarks and folders to move them.'),
        t('Click a bookmark to open it. If the page is already open, you go to that tab.'),
      ],
    },
    {
      title: t('Save page'),
      text: t('Bookmarks the tab you are looking at and proposes a folder for it.'),
      art: (
        <Art>
          <Card className="space-y-1.5 p-2">
            <div className="flex h-6 items-center gap-1.5 rounded-md border px-1.5">
              <Fav letter="R" color="#149eca" />
              <span className="truncate">{'React · Quick Start'}</span>
              <Num n={1} className="ml-auto" />
            </div>
            <div className="flex items-center gap-1.5 rounded-md bg-primary/10 px-1.5 py-1">
              <Folder className="size-3 shrink-0 text-primary" />
              <span className="truncate font-medium">
                {t('Development')}
                {' / Frontend'}
              </span>
              <Num n={2} className="ml-auto" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="flex h-5 flex-1 items-center justify-center rounded-md bg-primary text-[10px] font-medium text-primary-foreground">
                {t('Save bookmark')}
              </span>
              <Num n={3} />
            </div>
          </Card>
        </Art>
      ),
      points: [
        t('The title of the page, ready to edit.'),
        t('The suggested folder: the one that already holds your other links from this site.'),
        t(
          'Save. If the page is already bookmarked, you see where it is and can move or remove it.',
        ),
      ],
    },
    {
      title: t('Duplicates'),
      text: t('Finds bookmarks saved more than once, so you keep one copy.'),
      art: (
        <Art>
          <div className="flex items-center gap-2">
            <SegBar>
              <Seg on>{t('Exact')}</Seg>
              <Seg>{t('Similar')}</Seg>
              <Seg>{t('Same site')}</Seg>
            </SegBar>
            <Num n={1} />
          </div>
          <Card className="space-y-0.5">
            <TabRow
              title={'MDN Web Docs'}
              letter="M"
              color={site.mdn}
              saved
              end={<Tag tone="var(--success)">{t('Keep')}</Tag>}
            />
            <TabRow
              title={'MDN Web Docs'}
              letter="M"
              color={site.mdn}
              saved
              end={
                <>
                  <Tag tone="var(--destructive)">{t('Remove')}</Tag>
                  <Num n={2} />
                </>
              }
            />
          </Card>
          <div className="flex items-center gap-1.5">
            <span className="flex h-5 items-center rounded-md border px-1.5 text-[10px] font-medium">
              {t('Keep oldest of each')}
            </span>
            <Num n={3} />
          </div>
        </Art>
      ),
      points: [
        t(
          'Exact: the same page. Similar: the same address with other parameters. Same site: many links from one website.',
        ),
        t('In each group, choose the copy to keep.'),
        t('Keep oldest of each cleans all exact copies in one go. You can undo right after.'),
      ],
    },
    {
      title: t('Site check'),
      text: t('Opens every bookmark quietly in the background and shows which links are dead.'),
      art: (
        <Art>
          <Card className="space-y-0.5">
            <TabRow
              title={'example.com/docs'}
              letter="E"
              color={site.docs}
              saved
              end={
                <>
                  <Tag tone="var(--success)">{t('Alive')}</Tag>
                  <Num n={1} />
                </>
              }
            />
            <TabRow
              title={'blog.example.com/2019'}
              letter="B"
              color={site.jira}
              saved
              end={
                <>
                  <Tag tone="var(--warning)">{t('Page changed')}</Tag>
                  <Num n={2} />
                </>
              }
            />
            <TabRow
              title={'old-startup.io'}
              letter="O"
              color={site.wiki}
              saved
              end={
                <>
                  <Tag tone="var(--destructive)">{t('Site down')}</Tag>
                  <Num n={3} />
                </>
              }
            />
          </Card>
        </Art>
      ),
      points: [
        t('Alive: the page loads. Nothing to do.'),
        t('Page changed: the site works, but this page moved or is gone.'),
        t('Site down: the whole site does not answer. The bookmark is safe to delete.'),
      ],
      bullets: [
        t(
          'Nothing is deleted automatically. Mark as fine keeps a link that was reported by mistake.',
        ),
      ],
    },
    {
      title: t('Automatic filing and page snapshots'),
      text: t('Two extras for people who save a lot.'),
      art: (
        <Art>
          <Card className="flex items-center gap-1.5 px-2">
            <Star className="size-3.5 shrink-0 fill-warning text-warning" />
            <Flow className="shrink-0" />
            <Folder className="size-3 shrink-0 text-primary" />
            <span className="truncate font-medium">
              {t('Development')}
              {' / Frontend'}
            </span>
            <Num n={1} className="ml-auto" />
          </Card>
          <Card className="flex items-center gap-1.5 px-2">
            <History className="size-3 shrink-0 text-muted-foreground" />
            <span className="truncate">{t('Filing history')}</span>
            <span className="ml-auto flex h-5 items-center gap-1 rounded-md border px-1.5 text-[10px] font-medium">
              <Undo2 className="size-3" />
              {t('Undo')}
            </span>
            <Num n={2} />
          </Card>
          <div className="flex items-center gap-1.5">
            <Tag>{'HTML'}</Tag>
            <Tag>{'PNG'}</Tag>
            <Tag>{'PDF'}</Tag>
            <Num n={3} className="ml-auto" />
          </div>
        </Art>
      ),
      points: [
        t(
          'Automatic filing: press the star in Chrome and the new bookmark moves to the folder where it belongs. It is off by default; turn it on in Settings → Bookmarks.',
        ),
        t('Filing history lists every such move, each with Undo.'),
        t(
          'Page snapshots keep a copy of a page on this device: an HTML archive, a full-page screenshot or a PDF. Find them in a bookmark’s menu.',
        ),
      ],
    },
  ];
}

function tracker(): GuideStep[] {
  return [
    {
      title: t('Where the day went'),
      text: t(
        'The tracker measures how long each site was in front of you. It is off until you turn it on, and the record stays in this browser.',
      ),
      art: (
        <Art>
          <div className="flex items-center gap-2">
            <Spot n={1} className="gap-1">
              <ChevronLeft className="size-3 text-muted-foreground" />
              <span className="flex h-5 items-center rounded-md border px-1.5 tabular-nums">
                {'17.11.2026'}
              </span>
              <ChevronRight className="size-3 text-muted-foreground" />
            </Spot>
            <Spot
              n={2}
              className="ml-auto gap-1 py-0.5 pr-3 pl-1 text-[10px] text-muted-foreground"
            >
              <span className="size-1.5 rounded-full bg-primary" />
              <span className="truncate">{t('Tracking')}</span>
              <Pause className="size-3" />
            </Spot>
          </div>
          <div className="flex items-center pt-1">
            <Spot n={3} at="br" className="py-0.5 pr-4 pl-1 text-sm font-semibold tabular-nums">
              {'5h 59m'}
            </Spot>
          </div>
          <div className="mt-1 border-t pt-2">
            <div className="flex items-center gap-1.5">
              <SegBar>
                <Seg>
                  <ListTree />
                </Seg>
                <Seg>
                  <Bookmark />
                </Seg>
                <Spot n={4}>
                  <Seg on>
                    <Clock3 />
                    {t('Tracker')}
                    <span className="tabular-nums">{'5:59'}</span>
                  </Seg>
                </Spot>
              </SegBar>
            </div>
          </div>
        </Art>
      ),
      points: [
        t('Pick a day with the arrows or the date.'),
        t('The recording status, with a button to pause and resume.'),
        t('The total active time of the day.'),
        t('The bottom bar shows today’s time while you work.'),
      ],
      bullets: [
        t(
          'Only the active tab of the focused window counts. Idle time, incognito windows and other apps are left out.',
        ),
      ],
    },
    {
      title: t('Four ways to read a day'),
      text: t('The same record, shown four ways. Switch at the top of the view.'),
      art: (
        <Art>
          <SegBar className="gap-2 self-start rounded-full">
            {([t('Links'), t('Map'), t('Timeline'), t('Compact')] as const).map((label, i) => (
              <Spot key={i} n={i + 1} className="rounded-full pr-2">
                <Seg on={i === 0} className="rounded-full">
                  {label}
                </Seg>
              </Spot>
            ))}
          </SegBar>
          <Card className="mt-1.5 space-y-1.5 p-2">
            {(
              [
                ['github.com', 'G', site.github, '2h 10m', '100%'],
                ['figma.com', 'F', site.figma, '1h 25m', '65%'],
                ['docs.google.com', 'D', site.docs, '48m', '37%'],
              ] as const
            ).map(([name, letter, color, time, width]) => (
              <div key={name} className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Fav letter={letter} color={color} />
                  <span className="truncate">{name}</span>
                  <span className="ml-auto text-[10px] text-muted-foreground tabular-nums">
                    {time}
                  </span>
                </div>
                <div className="h-1 rounded-full bg-muted">
                  <div className="h-1 rounded-full bg-primary" style={{ width }} />
                </div>
              </div>
            ))}
          </Card>
        </Art>
      ),
      points: [
        t('Links: time per site, grouped by your rules, by folder, or link by link.'),
        t('Map: which site led to which, with a replay of the day.'),
        t('Timeline: every visit in order, with its start and end time.'),
        t('Compact: the same timeline, denser.'),
      ],
    },
    {
      title: t('Time per project'),
      text: t(
        'Time is credited to the folder each tab sits in, so your tree doubles as a list of projects.',
      ),
      art: (
        <Art>
          <div className="flex items-center gap-1.5">
            <Note className="shrink-0">{t('Working on')}</Note>
            <Spot n={1} className="h-6 min-w-0 flex-1 gap-1 rounded-md border px-1.5">
              <span className="truncate">{t('Automatic (each tab’s folder)')}</span>
              <ChevronRight className="ml-auto size-3 shrink-0 rotate-90 text-muted-foreground" />
            </Spot>
          </div>
          <Card className="mt-1.5 space-y-0.5 p-1">
            <FolderRow
              title={t('Client project')}
              closed
              className="bg-primary/10"
              end={
                <>
                  <span className="text-[10px] text-muted-foreground tabular-nums">{'3h 05m'}</span>
                  <Num n={2} />
                </>
              }
            />
            <FolderRow
              title={t('Research')}
              closed
              end={
                <span className="text-[10px] text-muted-foreground tabular-nums">{'1h 40m'}</span>
              }
            />
          </Card>
        </Art>
      ),
      points: [
        t('Automatic: every tab counts toward its own folder.'),
        t(
          'Or pick one folder: everything counts toward it until you switch back. Handy when one job uses tabs from many folders.',
        ),
      ],
    },
    {
      title: t('Rules for time'),
      text: t('Rules give your time names of your own, such as Deep work or Meetings.'),
      art: (
        <Art>
          {(
            [
              [t('Deep work'), 'github.com', 1],
              [t('Meetings'), 'meet.google.com', 2],
            ] as const
          ).map(([name, match, n]) => (
            <Card key={n} className="flex items-center gap-1.5 px-2">
              <span className="truncate font-medium">{name}</span>
              <span className="shrink-0 text-muted-foreground">{'='}</span>
              <span className="truncate text-muted-foreground">{match}</span>
              <Num n={n} className="ml-auto" />
            </Card>
          ))}
          <div className="flex items-center gap-1.5 pt-0.5 text-[10px] text-muted-foreground">
            <span className="truncate">
              {t('Group by')}
              {': '}
              <span className="font-medium text-foreground">{t('My rules')}</span>
            </span>
            <Num n={3} className="ml-auto" />
          </div>
        </Art>
      ),
      points: [
        t('A rule has a name and a match: a domain, or a piece of text in the address.'),
        t('The first rule that matches wins, so the order matters.'),
        t('Rules label past days too. See the result in Links → Group by → My rules.'),
      ],
    },
    {
      title: t('Privacy and the day recap'),
      text: t('You decide how much is recorded. The settings are behind the sliders button.'),
      art: (
        <Art>
          <Card className="space-y-1.5 p-2">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-muted-foreground">{t('Address detail')}</span>
              <Tag tone="var(--primary)" className="ml-auto">
                {t('Domain only')}
              </Tag>
              <Num n={1} />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="truncate text-muted-foreground">{t('Keep activity for')}</span>
              <Tag className="ml-auto">{t('30 days')}</Tag>
              <Num n={2} />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="truncate text-muted-foreground">{t('Excluded domains')}</span>
              <Tag className="ml-auto">{'bank.example'}</Tag>
              <Num n={3} />
            </div>
          </Card>
          <Card className="flex items-center gap-1.5 px-2">
            <Sparkles className="size-3 shrink-0 text-primary" />
            <span className="truncate font-medium">{t('Day recap')}</span>
            <Num n={4} className="ml-auto" />
          </Card>
        </Art>
      ),
      points: [
        t(
          'Address detail: record only the domain, the address without its query, or the full address.',
        ),
        t('Keep the record for 7, 30 or 90 days, or until you delete it.'),
        t('Excluded domains are never recorded.'),
        t(
          'Day recap: Gemini writes a short summary of the day. You see what is sent before it goes. It needs a Gemini key.',
        ),
      ],
      bullets: [t('A day can also be exported as a file or copied as text.')],
    },
  ];
}

function tasks(): GuideStep[] {
  const days = [1, 1, 0, 1, 1, 1, 2, 1, 1, 1, 0, 1, 1, 3];
  return [
    {
      title: t('Tasks and habits'),
      text: t(
        'A small to-do list that lives next to your projects. Tasks are things to finish; habits are things to repeat.',
      ),
      art: (
        <Art className="min-h-24 px-2">
          <div className="flex items-center gap-2.5">
            <Spot n={1}>
              <SegBar>
                <Seg on>{t('Tasks')}</Seg>
                <Seg>
                  {t('Habits')}
                  <span className="tabular-nums">{'2/5'}</span>
                </Seg>
              </SegBar>
            </Spot>
            <Spot n={2} className="ml-auto gap-0.5 px-1 text-[10px] text-muted-foreground">
              <span className="truncate">{t('All projects')}</span>
              <ChevronRight className="size-3 shrink-0 rotate-90" />
            </Spot>
            <Spot n={3}>
              <Tool>
                <Mic />
              </Tool>
            </Spot>
            <Spot n={4}>
              <Tool>
                <Plus />
              </Tool>
            </Spot>
          </div>
        </Art>
      ),
      points: [
        t('Switch between tasks and habits. The number shows the habits done today.'),
        t('Project filter: show the tasks of one folder.'),
        t('Dictate a task by voice.'),
        t('New task or habit, with all its options.'),
      ],
      bullets: [
        t('Tasks are optional. Turn them on or off in Settings → Behaviour → Tasks and habits.'),
      ],
    },
    {
      title: t('Tasks'),
      text: t('Write it down in a second, add details only when you need them.'),
      art: (
        <Art>
          <div className="flex h-6 items-center gap-1.5 rounded-md border px-1.5 text-muted-foreground">
            <Plus className="size-3 shrink-0" />
            <span className="truncate">{t('Add a task')}</span>
            <Num n={1} className="ml-auto" />
          </div>
          <div className="flex items-center gap-1.5 pt-1">
            <Note className="font-medium text-destructive-text">{t('Overdue')}</Note>
            <Num n={2} />
          </div>
          <Card className="flex items-center gap-1.5 px-2">
            <Num n={3} />
            <span className="size-3 shrink-0 rounded-full border border-muted-foreground" />
            <span className="truncate">{t('Send the report to the client')}</span>
            <Num n={4} className="ml-auto" />
          </Card>
          <Note className="pt-0.5 font-medium">{t('Today')}</Note>
          <Card className="flex items-center gap-1.5 px-2">
            <span className="size-3 shrink-0 rounded-full border border-muted-foreground" />
            <span className="truncate">{t('Review the design')}</span>
            <Bell className="ml-auto size-3 shrink-0 text-muted-foreground" />
            <Tag tone="var(--warning)">{t('High')}</Tag>
          </Card>
        </Art>
      ),
      points: [
        t('Type a task and press Enter. A simple task needs nothing more.'),
        t('Tasks are grouped by deadline: Overdue, Today, Upcoming and No deadline.'),
        t('Click the circle to complete a task.'),
        t(
          'Open a task to add a deadline, a reminder, a priority, a repeat, a project and linked pages.',
        ),
      ],
      bullets: [t('A task with a project shows as a counter on that folder in the tree.')],
    },
    {
      title: t('Habits'),
      text: t('A habit is something you tick off day by day. The grid shows how it is going.'),
      art: (
        <Art>
          <Card className="space-y-2 p-2">
            <div className="flex items-center gap-1.5">
              <Spot n={1} at="tl" className="rounded-full py-0.5 pr-0.5 pl-3">
                <span className="flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-2.5" strokeWidth={3} />
                </span>
              </Spot>
              <span className="ml-1 truncate font-medium">{t('Read 20 pages')}</span>
              <Spot
                n={3}
                className="ml-auto gap-0.5 py-0.5 pr-3 pl-1 text-[10px] text-warning-text"
              >
                <Flame className="size-3" />
                <span className="tabular-nums">{'6'}</span>
              </Spot>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="grid flex-1 grid-cols-[repeat(14,minmax(0,1fr))] gap-[3px]">
                {days.map((state, i) => (
                  <span
                    key={i}
                    className={cn(
                      'aspect-square rounded-[3px]',
                      state === 1 && 'bg-primary',
                      state === 0 && 'bg-muted',
                      state === 2 &&
                        'flex items-center justify-center bg-muted text-[8px] leading-none text-muted-foreground',
                      state === 3 &&
                        'bg-primary ring-2 ring-foreground ring-offset-1 ring-offset-card',
                    )}
                  >
                    {state === 2 && '–'}
                  </span>
                ))}
              </div>
              <Num n={2} />
            </div>
          </Card>
        </Art>
      ),
      points: [
        t('Tick the habit for today.'),
        t('Each square is a day. Click a square to mark it; right-click it to skip that day.'),
        t('The streak: how many days, weeks or months in a row.'),
      ],
      bullets: [
        t('Schedule: every day, chosen days, a few times a week or a month, or every few days.'),
        t('Goal: done once, an amount such as 8 glasses of water, or a list of steps.'),
      ],
    },
    {
      title: t('Make the habit view yours'),
      text: t('The sliders button at the top of Habits changes how the habits are laid out.'),
      art: (
        <Art>
          <Card className="space-y-1.5 p-2">
            <div className="flex items-center gap-1.5">
              <span className="w-[4.75rem] shrink-0 truncate text-muted-foreground">
                {t('Layout')}
              </span>
              <SegBar>
                <Seg on>{t('Tiles')}</Seg>
                <Seg>{t('Grid')}</Seg>
                <Seg>{t('List')}</Seg>
              </SegBar>
              <Num n={1} className="ml-auto" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-[4.75rem] shrink-0 truncate text-muted-foreground">
                {t('Groups')}
              </span>
              <Tag tone="var(--primary)">{t('Morning')}</Tag>
              <Tag>{t('Evening')}</Tag>
              <Num n={2} className="ml-auto" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-[4.75rem] shrink-0 truncate text-muted-foreground">
                {t('Sort')}
              </span>
              <Tag>{t('By streak')}</Tag>
              <Num n={3} className="ml-auto" />
            </div>
          </Card>
        </Art>
      ),
      points: [
        t('Layout: tiles, a grid or a list.'),
        t('Groups: by part of the day (morning, afternoon, evening) or by category.'),
        t('Sort and filter: by name, by streak, or only what is still waiting today.'),
      ],
    },
    {
      title: t('Reminders, voice and the tabs view'),
      text: t('Tasks reach beyond their own view.'),
      art: (
        <Art>
          <Card className="flex items-center gap-1.5 px-2">
            <Bell className="size-3 shrink-0 text-primary" />
            <span className="truncate">{t('Send the report to the client')}</span>
            <span className="ml-auto shrink-0 text-[10px] text-muted-foreground tabular-nums">
              {'15:00'}
            </span>
            <Num n={1} />
          </Card>
          <Card className="flex items-center gap-1.5 px-2">
            <Mic className="size-3 shrink-0 text-primary" />
            <span className="truncate text-muted-foreground italic">
              {t('“Project Website. Send the report. Tomorrow at three.”')}
            </span>
            <Num n={2} className="ml-auto" />
          </Card>
          <div className="mt-1 flex items-center gap-1.5 border-t pt-2">
            <ListTree className="size-3 shrink-0 text-muted-foreground" />
            <Note className="truncate">{t('Today’s tasks')}</Note>
            <Tag tone="var(--primary)">{'3'}</Tag>
            <Num n={3} className="ml-auto" />
          </div>
        </Art>
      ),
      points: [
        t('Reminders: Chrome shows a notification at the time you set.'),
        t('Dictate: say the project, the task and the deadline in one go. It needs a Gemini key.'),
        t(
          'Today’s tasks can show in the Tabs view, above or below the pins: Settings → Behaviour → Tasks and habits.',
        ),
      ],
      bullets: [t('Search finds tasks too, and can add a new one.')],
    },
  ];
}

const builders: Record<GuideId, () => GuideStep[]> = { start, tabs, bookmarks, tracker, tasks };

/** Built on each render so the text follows the chosen language. */
export function buildGuide(id: GuideId): Guide {
  return { id, name: guideMeta[id].name(), icon: guideMeta[id].icon, steps: builders[id]() };
}
