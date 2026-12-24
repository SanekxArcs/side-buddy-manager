import { useState, type ComponentProps, type ReactNode } from 'react';
import { TabDown } from './icons';
import { formatTree, textExtension, type TextFormat } from '../core/export-text';
import { suggestRules } from '../core/rule-suggestions';
import {
  AppWindow,
  Archive,
  Bot,
  ArrowDownAZ,
  ArrowUpRight,
  BookmarkCheck,
  Camera,
  ChevronRight,
  ClipboardCopy,
  Coffee,
  Copy,
  Home,
  HousePlus,
  Route,
  SquareCheck,
  Star,
  Download,
  ExternalLink,
  FolderUp,
  FolderPlus,
  Globe,
  Lock,
  Moon,
  Pencil,
  Pin,
  PinOff,
  ListTodo,
  Plus,
  Trash2,
  Undo2,
  X,
  Layers,
} from 'lucide-react';
import { t } from '../lib/i18n';
import { cn } from '../lib/utils';
import {
  COLOR_HEX as colors,
  INBOX,
  reopenable,
  subtree,
  type Color,
  type PanelState,
  type TreeNode,
} from '../core/model';
import type { Command } from '../core/engine';
import { temporaryHome } from '../core/home';
import { tabsToOpen } from '../core/tidy';
import { isAgentGroup } from '../core/agent-groups';
import { CompactSelect } from './CompactControls';
import { containerItems, SearchSelect } from './SearchSelect';
import { HomeFields, IconFields, NotesField, RoutingRules, TabName, homeState } from './ItemExtras';
import { PinTileSettings } from './PinGrid';
import { ProjectTime } from './ProjectFocus';
import { FolderStatusPicker } from './StatusSettings';
import { Button } from './ui/button';
import { Switch } from './ui/switch';

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/** Titles only, so none hides below the fold; the saved address is open for its actions. */
function MenuSection({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(id === 'tab-home');
  return (
    <div className="menu-section">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          className="menu-section-toggle"
          onClick={() => {
            setOpen(!open);
          }}
        >
          <ChevronRight />
          {title}
        </button>
        {hint && !open && (
          <span className="max-w-[55%] truncate text-2xs text-muted-foreground">{hint}</span>
        )}
      </div>
      {open && <div className="menu-section-body">{children}</div>}
    </div>
  );
}

/** The menu opens with focus inside, so these use a plain title instead of a focus tooltip. */
function HeaderButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      size="icon-xs"
      variant="ghost"
      className="shrink-0 text-muted-foreground hover:text-foreground"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

/**
 * One action of the menu: an icon on the left and a label. In the action grid it takes one
 * of two columns, or the whole row when `wide`; `iconOnly` keeps the label for screen readers.
 */
function MenuAction({
  icon,
  label,
  tone,
  wide,
  iconOnly,
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'children'> & {
  icon: ReactNode;
  label: string;
  tone?: 'primary' | 'quiet' | 'destructive';
  wide?: boolean;
  iconOnly?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      className={cn(
        'menu-action',
        tone === 'primary' && 'menu-action-primary',
        tone === 'quiet' && 'menu-action-quiet',
        tone === 'destructive' && 'menu-action-destructive',
        wide && 'col-span-2',
        iconOnly && 'menu-action-icon',
        className,
      )}
      {...props}
    >
      {icon}
      <span className={iconOnly ? 'sr-only' : undefined}>{label}</span>
    </button>
  );
}

/** A setting that is on or off, as one button: lit when on, grey when off. */
function MenuToggle({
  icon,
  label,
  checked,
  onChange,
  disabled,
  title,
}: {
  icon: ReactNode;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      title={title}
      className="menu-toggle"
      onClick={() => onChange(!checked)}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="menu-field">
      <span className="menu-row-label">{label}</span>
      {children}
    </div>
  );
}

/** Copy a folder as links or Markdown, or download it as an HTML page, for pasting elsewhere. */
function ExportActions({ state, id, title }: { state: PanelState; id: string; title: string }) {
  const [done, setDone] = useState<TextFormat>();
  const [copyFailed, setCopyFailed] = useState(false);
  const copy = async (format: TextFormat) => {
    try {
      await navigator.clipboard.writeText(formatTree(state, id, format));
    } catch {
      // Without focus or clipboard permission the write is refused; say so instead of nothing.
      setDone(undefined);
      setCopyFailed(true);
      return;
    }
    setCopyFailed(false);
    setDone(format);
    setTimeout(() => setDone(undefined), 1500);
  };
  const download = (format: TextFormat) => {
    const text = formatTree(state, id, format);
    const type = format === 'html' ? 'text/html' : 'text/plain';
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80) || 'folder'}.${textExtension[format]}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="space-y-0.5">
      <p className="menu-label">{t('Share as text')}</p>
      <MenuAction
        icon={<ClipboardCopy />}
        label={done === 'links' ? t('Copied') : t('Copy links')}
        onClick={() => void copy('links')}
      />
      <MenuAction
        icon={<ClipboardCopy />}
        label={done === 'markdown' ? t('Copied') : t('Copy as Markdown')}
        onClick={() => void copy('markdown')}
      />
      <MenuAction icon={<Download />} label={t('Download HTML')} onClick={() => download('html')} />
      {copyFailed && (
        <p role="alert" className="px-1 text-2xs leading-snug text-destructive-text">
          {t('Could not copy. Please try again.')}
        </p>
      )}
    </div>
  );
}

/**
 * The item menu (right-click or Shift+F10) for a tab, folder or workspace.
 * Top to bottom: what to do now, where the item lives, collapsible settings, then closing actions.
 */
export function ItemDetails({
  node: n,
  state,
  busy,
  run,
  pinTile,
  error,
  onClose,
  onManageStatuses,
  onManageWorkspaces,
  onMoveBack,
  onRename,
  onNewFolder,
  onDelete,
  onSelect,
  onAddTask,
  media,
}: {
  node: TreeNode;
  state: PanelState;
  busy: boolean;
  run: (command: Command) => Promise<boolean>;
  /** The node is a tile in the pinned grid. */
  pinTile: boolean;
  error: ReactNode;
  onClose: () => void;
  onManageStatuses: () => void;
  /** Opens Settings → Workspaces. */
  onManageWorkspaces?: () => void;
  /** Present when the tab, or an open tab inside the folder, lives outside the main window. */
  onMoveBack?: () => void;
  onRename: () => void;
  onNewFolder: () => void;
  onDelete: () => void;
  /** Starts multi-selection with this item, for bulk move, close or remove. */
  onSelect: () => void;
  /** Present when Tasks is on: opens a new task tied to this entry. */
  onAddTask?: () => void;
  /** Player controls for a tab playing sound, shown right under the title. */
  media?: ReactNode;
}) {
  const tab = n.type === 'tab';
  const live = state.bindings.find((b) => b.nodeId === n.id);
  const inside = subtree(state, n.id);
  const excluded = new Set(inside.map((a) => a.id));
  const liveInside = state.bindings.filter((b) => excluded.has(b.nodeId));
  const awake = liveInside.filter(
    (b) =>
      !b.discarded &&
      !b.active &&
      !b.audible &&
      !state.nodes.find((a) => a.id === b.nodeId)?.keepAwake,
  ).length;
  const pinned = live?.pinned ?? n.home?.pinned;
  const parent = state.nodes.find((a) => a.id === n.parentId);
  const topLevel = parent?.type === 'workspace' && !n.pinnedFolder;
  const agent = isAgentGroup(state, n, { get: () => parent });
  /** For actions that finish the visit: the menu goes, and the result says itself in the toast. */
  const done = async (command: Command) => {
    if (await run(command)) onClose();
  };
  const edit = (value: Partial<Extract<Command, { type: 'edit' }>>) =>
    void run({ type: 'edit', id: n.id, ...value });
  const sleep =
    awake > 0 ? (
      <MenuAction
        icon={<Moon />}
        disabled={busy}
        title={t(
          'Chrome unloads the page to free memory. The tab stays open and reloads when you switch to it.',
        )}
        label={tab ? t('Sleep') : t('Sleep all tabs ({0})', [awake])}
        onClick={async () => {
          if (await run({ type: 'sleep', id: n.id })) onClose();
        }}
      />
    ) : null;
  // The tabs Open in new window takes along, as the background chooses them.
  const opening = new Set(tab ? [] : tabsToOpen(state, n.id).map((a) => a.id));
  const windowTabs =
    n.type === 'folder'
      ? inside.filter((a) => {
          const b = state.bindings.find((b) => b.nodeId === a.id);
          const url = a.home?.url ?? a.url ?? '';
          return (
            a.type === 'tab' &&
            !a.pending &&
            !(b?.pinned ?? a.home?.pinned) &&
            (!!b ||
              (opening.has(a.id) &&
                reopenable(url) &&
                (!temporaryHome(url) || !!a.home?.allowTemporary)))
          );
        }).length
      : 0;
  const tabCount = inside.filter((a) => a.type === 'tab').length;
  // Open all skips the archive, so the menu says how many it opens and how many it leaves.
  const openable = opening.size;
  const archivedInside = tab ? 0 : tabCount - liveInside.length - openable;
  const rules = (state.rules ?? []).filter((r) => r.folderId === n.id);
  const suggested = n.type === 'folder' ? suggestRules(state, n.id).length : 0;
  const switchRow = (
    id: string,
    label: string,
    checked: boolean,
    onChange: (v: boolean) => void,
  ) => (
    <div className="menu-row">
      <label htmlFor={id}>{label}</label>
      <Switch id={id} size="sm" disabled={busy} checked={checked} onCheckedChange={onChange} />
    </div>
  );
  const kept = tab && !!live && !!n.keepOpen;
  return (
    <section aria-label={t('Selected item')} className="item-menu space-y-2">
      <header className="item-menu-header flex items-start gap-0.5">
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="truncate text-[13px] leading-tight font-semibold" title={n.title}>
            {n.title}
          </h2>
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-2xs text-muted-foreground">
            {tab ? (
              <span className="truncate">{n.url}</span>
            ) : (
              <>
                <span className="tabular-nums">
                  {/* The same number as on the folder; what the archive holds is named apart. */}
                  {liveInside.length || !archivedInside
                    ? t('{0} tabs · {1} open', [tabCount - archivedInside, liveInside.length])
                    : t('{0} tabs', [tabCount - archivedInside])}
                  {archivedInside > 0 && ` · ${t('{0} archived', [archivedInside])}`}
                  {n.type === 'folder' && <ProjectTime state={state} folderId={n.id} />}
                </span>
              </>
            )}
          </p>
        </div>
        {!tab && (
          <>
            <HeaderButton label={t('New folder inside')} onClick={onNewFolder}>
              <FolderPlus className="size-4" />
            </HeaderButton>
            <HeaderButton label={t('Rename')} onClick={onRename}>
              <Pencil className="size-4" />
            </HeaderButton>
          </>
        )}
        <Button
          size="icon-xs"
          variant="ghost"
          role="switch"
          aria-checked={!!n.favorite}
          aria-label={t('Favorite')}
          title={t('Favorite')}
          disabled={busy}
          className={cn(
            'shrink-0 text-muted-foreground hover:text-foreground',
            n.favorite && 'text-warning hover:text-warning',
          )}
          onClick={() => edit({ favorite: !n.favorite })}
        >
          <Star className={cn('size-4', n.favorite && 'fill-current')} />
        </Button>
        <HeaderButton label={t('Select several')} onClick={onSelect}>
          <SquareCheck className="size-4" />
        </HeaderButton>
        <HeaderButton label={t('Close item details')} onClick={() => onClose()}>
          <X className="size-4" />
        </HeaderButton>
      </header>
      {media && <div className="[&>*]:mb-0">{media}</div>}

      <div className="menu-grid">
        {tab ? (
          <>
            <MenuAction
              icon={live ? <ArrowUpRight /> : <ExternalLink />}
              tone="primary"
              wide
              disabled={busy}
              label={live ? t('Switch to tab') : t('Open link')}
              onClick={() => void run({ type: 'open', id: n.id }).then((ok) => ok && onClose())}
            />
            <MenuAction
              icon={pinned ? <PinOff /> : <Pin />}
              disabled={busy}
              label={pinned ? t('Unpin') : t('Pin')}
              onClick={() => void run({ type: 'pin', id: n.id, pinned: !pinned })}
            />
            {onAddTask && (
              <MenuAction icon={<ListTodo />} label={t('Add task')} onClick={onAddTask} />
            )}
            <MenuAction
              icon={<Copy />}
              disabled={busy}
              label={t('Duplicate')}
              onClick={() => void done({ type: 'duplicate', id: n.id })}
            />
            {sleep}
            {!n.home && (
              <MenuAction
                icon={<HousePlus />}
                disabled={busy}
                title={t('The address this tab returns to after it closes.')}
                label={t('Save address')}
                onClick={() => void run({ type: 'savePlace', id: n.id })}
              />
            )}
            {live && (
              <MenuAction
                icon={<AppWindow />}
                wide
                disabled={busy}
                label={t('Move to new window')}
                onClick={async () => {
                  if (
                    await run({
                      type: 'transferTab',
                      id: n.id,
                      expectedWindowId: live.windowId,
                    })
                  )
                    onClose();
                }}
              />
            )}
            {onMoveBack && (
              <MenuAction
                icon={<Undo2 />}
                wide
                disabled={busy}
                label={t('Move back to main window')}
                onClick={() => {
                  onClose();
                  onMoveBack();
                }}
              />
            )}
          </>
        ) : (
          <>
            <MenuAction
              icon={<Plus />}
              tone="primary"
              wide
              disabled={busy}
              label={t('New tab')}
              onClick={async () => {
                if (await run({ type: 'newTab', parentId: n.id })) onClose();
              }}
            />
            {onAddTask && (
              <MenuAction icon={<ListTodo />} label={t('Add task')} onClick={onAddTask} />
            )}
            {n.type === 'folder' && (
              <MenuAction
                icon={n.pinnedFolder ? <PinOff /> : <Pin />}
                disabled={busy}
                title={t('A pinned folder sits in the pinned grid and opens into its tabs.')}
                label={n.pinnedFolder ? t('Unpin folder') : t('Pin folder')}
                onClick={() => void run({ type: 'pin', id: n.id, pinned: !n.pinnedFolder })}
              />
            )}
            {openable > 0 && (
              <MenuAction
                icon={<FolderUp />}
                disabled={busy}
                label={t('Open all ({0})', [openable])}
                onClick={() =>
                  void run({ type: 'openTree', id: n.id }).then((ok) => ok && onClose())
                }
              />
            )}
            {liveInside.length > 0 && (
              <MenuAction
                icon={<TabDown />}
                disabled={busy}
                label={t('Save & close all')}
                onClick={() =>
                  void run({ type: 'saveCloseTree', id: n.id }).then((ok) => ok && onClose())
                }
              />
            )}
            {sleep}
            {n.type === 'folder' && !n.archived && topLevel && (
              <MenuAction
                icon={<Bot />}
                wide
                disabled={busy}
                label={agent ? t('Move out of Agents') : t('Move to Agents')}
                onClick={async () => {
                  if (await run({ type: 'edit', id: n.id, agentGroup: !agent })) onClose();
                }}
              />
            )}
            {onMoveBack && (
              <MenuAction
                icon={<Undo2 />}
                wide
                disabled={busy}
                label={t('Bring tabs back to main window')}
                onClick={() => {
                  onClose();
                  onMoveBack();
                }}
              />
            )}
            {windowTabs > 0 && (
              <MenuAction
                icon={<AppWindow />}
                disabled={busy}
                title={`${t('Open in new window ({0})', [windowTabs])}. ${t('Open tabs move into a new window; saved links open there.')}`}
                aria-label={t('Open in new window ({0})', [windowTabs])}
                label={t('In a new window')}
                onClick={async () => {
                  if (await run({ type: 'openWindow', id: n.id })) onClose();
                }}
              />
            )}
          </>
        )}
      </div>

      <div className="space-y-2 border-t border-border/60 pt-2">
        {!tab && (
          <FolderStatusPicker node={n} state={state} run={run} onManage={onManageStatuses} />
        )}
        {n.type !== 'workspace' ? (
          <Row label={t('Move to')}>
            <SearchSelect
              label={t('Move selected item to')}
              value={n.parentId ?? INBOX}
              className="w-full"
              align="end"
              disabled={busy}
              onChange={(parentId) => void run({ type: 'move', id: n.id, parentId })}
              items={containerItems(
                state,
                state.nodes.filter((a) => a.type !== 'tab' && !excluded.has(a.id)),
              )}
            />
          </Row>
        ) : (
          <Row label={t('On close')}>
            <CompactSelect
              label={t('When a tab closes')}
              value={n.closePolicy}
              className="w-full"
              disabled={busy}
              onChange={(closePolicy) =>
                edit({ closePolicy: closePolicy as 'ask' | 'save' | 'remove' })
              }
              items={[
                { id: 'ask', label: t('Ask every time') },
                { id: 'save', label: t('Save link') },
                { id: 'remove', label: t('Remove entry') },
              ]}
            />
          </Row>
        )}
        {n.type === 'folder' && (
          <Row label={t('Merge into')}>
            <SearchSelect
              label={t('Merge this folder into')}
              placeholder={t('Choose a folder…')}
              value=""
              className="w-full"
              align="end"
              disabled={busy}
              onChange={async (targetId) => {
                if (await run({ type: 'mergeFolders', id: n.id, targetId })) onClose();
              }}
              items={containerItems(
                state,
                state.nodes.filter((a) => a.type === 'folder' && !excluded.has(a.id)),
              )}
            />
          </Row>
        )}
        {tab && (
          <div className="grid grid-cols-2 gap-1.5">
            <MenuToggle
              icon={<Lock />}
              label={t('Keep open')}
              checked={!!n.keepOpen}
              disabled={busy}
              onChange={(keepOpen) => edit({ keepOpen })}
            />
            <MenuToggle
              icon={<Coffee />}
              label={t('Never sleep')}
              checked={!!n.keepAwake}
              disabled={busy}
              onChange={(keepAwake) => edit({ keepAwake })}
            />
            {/* Rules never touch a tab with a saved address. */}
            {!n.home && !!state.rules?.length && (
              <div className="col-span-2 grid">
                <MenuToggle
                  icon={<Route />}
                  label={t('Follow rules')}
                  checked={!n.autoRouteDisabled}
                  disabled={busy}
                  onChange={(v) => edit({ autoRouteDisabled: !v })}
                />
              </div>
            )}
          </div>
        )}
      </div>

      <div>
        {tab ? (
          <>
            <MenuSection id="tab-name" title={t('Name & icon')}>
              <TabName node={n} run={run} />
              <IconFields node={n} run={run} />
            </MenuSection>
            {n.home && (
              <MenuSection id="tab-home" title={t('Saved address')} hint={homeState(n, state)}>
                <HomeFields
                  node={n}
                  run={run}
                  busy={busy}
                  actions={
                    // At the saved address both actions would be no-ops.
                    n.home &&
                    n.home.url !== n.url && (
                      <>
                        <MenuAction
                          icon={<Home />}
                          disabled={busy}
                          label={t('Go to saved address')}
                          onClick={() => void run({ type: 'returnHome', id: n.id })}
                        />
                        <MenuAction
                          icon={<HousePlus />}
                          disabled={busy}
                          title={t("Save the current address as this tab's saved address.")}
                          label={t('Update saved address')}
                          onClick={() => void run({ type: 'savePlace', id: n.id })}
                        />
                      </>
                    )
                  }
                />
              </MenuSection>
            )}
            {pinTile && (
              <MenuSection id="tab-tile" title={t('Pinned tile size')}>
                <PinTileSettings node={n} state={state} run={run} busy={busy} />
              </MenuSection>
            )}
            <MenuSection id="tab-notes" title={t('Notes')} hint={n.notes?.split('\n')[0]}>
              <NotesField node={n} run={run} />
            </MenuSection>
          </>
        ) : (
          <>
            <MenuSection id="folder-look" title={t('Appearance')}>
              <IconFields node={n} run={run} />
              {n.type === 'folder' && (
                <>
                  <Row label={t('Color')}>
                    <CompactSelect
                      label={t('Folder color')}
                      value={n.color}
                      className="w-full"
                      disabled={busy}
                      onChange={(color) => edit({ color: color as Color })}
                      items={Object.keys(colors).map((color) => ({
                        id: color,
                        label: capitalize(t(color)),
                      }))}
                    />
                  </Row>
                  {switchRow(
                    `native-${n.id}`,
                    t('Chrome groups'),
                    n.nativeEnabled,
                    (enabled) => void run({ type: 'native', id: n.id, enabled }),
                  )}
                  <p className="menu-note">
                    {t('The open tabs of this folder become a Chrome group, one per window.')}
                  </p>
                </>
              )}
            </MenuSection>
            {pinTile && (
              <MenuSection id="folder-tile" title={t('Pinned tile size')}>
                <PinTileSettings node={n} state={state} run={run} busy={busy} />
              </MenuSection>
            )}
            {n.type === 'folder' && (
              <MenuSection
                id="folder-rules"
                title={t('Rules')}
                hint={
                  suggested
                    ? t('{0} suggested', [suggested])
                    : rules.length
                      ? String(rules.length)
                      : undefined
                }
              >
                <RoutingRules node={n} state={state} run={run} />
              </MenuSection>
            )}
            <MenuSection id="folder-more" title={t('More')}>
              <div className="space-y-px">
                <MenuAction
                  icon={<Camera />}
                  title={t('Save a copy of this folder to restore later.')}
                  label={t('Snapshot')}
                  onClick={() => void done({ type: 'snapshot', id: n.id })}
                />
                <MenuAction
                  icon={<ArrowDownAZ />}
                  label={t('Sort A–Z')}
                  onClick={() => void done({ type: 'sort', id: n.id, by: 'title' })}
                />
                <MenuAction
                  icon={<Globe />}
                  label={t('By domain')}
                  onClick={() => void done({ type: 'sort', id: n.id, by: 'domain' })}
                />
              </div>
              <div>
                <ExportActions state={state} id={n.id} title={n.title} />
              </div>
            </MenuSection>
            <MenuSection id="folder-notes" title={t('Notes')} hint={n.notes?.split('\n')[0]}>
              <NotesField node={n} run={run} />
            </MenuSection>
          </>
        )}
      </div>

      {/* Stays in view while the menu scrolls: errors and the closing actions. */}
      <footer className="item-menu-footer">
        {error}
        {kept && (
          <p className="flex items-center gap-1.5 px-1.5 pb-1 text-2xs text-muted-foreground">
            <Lock className="size-3 shrink-0" />
            {t('Kept open. Turn off Keep open to close it.')}
          </p>
        )}
        <div className="flex items-center gap-1 empty:hidden">
          {tab ? (
            <>
              <MenuAction
                icon={<TabDown />}
                className="w-auto"
                disabled={busy || !live || kept}
                label={t('Save & close')}
                onClick={() =>
                  void run({ type: 'saveClose', id: n.id }).then((ok) => ok && onClose())
                }
              />
              {/* Always here, so an open tab is removed in one step instead of close, reopen
                  the menu, remove. */}
              <MenuAction
                icon={<Trash2 />}
                tone="destructive"
                iconOnly
                className="ml-auto"
                disabled={busy || kept}
                aria-label={t('Remove')}
                title={live ? t('Close and remove tab') : t('Remove')}
                label={t('Remove')}
                onClick={() =>
                  void run({
                    type: live ? 'closeRemove' : n.home ? 'forgetPlace' : 'remove',
                    id: n.id,
                  })
                }
              />
            </>
          ) : (
            <>
              {n.type === 'folder' && (
                <MenuAction
                  icon={<Archive />}
                  className="w-auto"
                  disabled={busy}
                  label={n.archived ? t('Restore folder') : t('Archive folder')}
                  onClick={async () => {
                    if (await run({ type: 'edit', id: n.id, archived: !n.archived })) onClose();
                  }}
                />
              )}
              {n.type === 'workspace' && onManageWorkspaces && (
                <MenuAction
                  icon={<Layers />}
                  className="w-auto"
                  label={t('Manage workspaces')}
                  title={t('Add, reorder, merge or delete workspaces in Settings.')}
                  onClick={onManageWorkspaces}
                />
              )}
              {n.id !== INBOX && (
                <MenuAction
                  icon={<Trash2 />}
                  tone="destructive"
                  iconOnly
                  className="ml-auto"
                  disabled={busy}
                  aria-label={t('Delete')}
                  title={n.type === 'workspace' ? t('Delete workspace') : t('Delete folder')}
                  label={t('Delete')}
                  onClick={onDelete}
                />
              )}
            </>
          )}
        </div>
      </footer>
    </section>
  );
}
