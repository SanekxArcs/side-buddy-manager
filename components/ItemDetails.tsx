import { useState, type ComponentProps, type ReactNode } from 'react';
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
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  Globe,
  ListChecks,
  Lock,
  Moon,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Trash2,
  Undo2,
  X,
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
import { isAgentGroup } from '../core/agent-groups';
import { CompactSelect, containerLabel } from './CompactControls';
import { HomeFields, IconFields, NotesField, RoutingRules, TabName, homeState } from './ItemExtras';
import { PinTileSettings } from './PinGrid';
import { ProjectTime } from './ProjectFocus';
import { FolderStatusPicker } from './StatusSettings';
import { Button } from './ui/button';
import { Switch } from './ui/switch';

/** Item controls are visible immediately; groups can be collapsed for this visit. */
function MenuSection({
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(true);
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
          <span className="max-w-[55%] truncate text-[11px] text-muted-foreground">{hint}</span>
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

/** One row of the menu: an icon on the left, a label, nothing else. */
function MenuAction({
  icon,
  label,
  tone,
  className,
  ...props
}: Omit<ComponentProps<'button'>, 'children'> & {
  icon: ReactNode;
  label: string;
  tone?: 'primary' | 'quiet' | 'destructive';
}) {
  return (
    <button
      type="button"
      className={cn(
        'menu-action',
        tone === 'primary' && 'menu-action-primary',
        tone === 'quiet' && 'menu-action-quiet',
        tone === 'destructive' && 'menu-action-destructive',
        className,
      )}
      {...props}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="menu-row">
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
        <p role="alert" className="px-1 text-[11px] leading-snug text-destructive">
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
  onMoveBack,
  onRename,
  onNewFolder,
  onDelete,
  onSelect,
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
  /** Present when the tab, or an open tab inside the folder, lives outside the main window. */
  onMoveBack?: () => void;
  onRename: () => void;
  onNewFolder: () => void;
  onDelete: () => void;
  /** Starts multi-selection with this item, for bulk move, close or remove. */
  onSelect: () => void;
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
  const windowTabs =
    n.type === 'folder'
      ? inside.filter((a) => {
          const b = state.bindings.find((b) => b.nodeId === a.id);
          const url = a.home?.url ?? a.url ?? '';
          return (
            a.type === 'tab' &&
            !a.pending &&
            !(b?.pinned ?? a.home?.pinned) &&
            (!!b || (reopenable(url) && (!temporaryHome(url) || !!a.home?.allowTemporary)))
          );
        }).length
      : 0;
  const tabCount = inside.filter((a) => a.type === 'tab').length;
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
  return (
    <section aria-label={t('Selected item')} className="space-y-2">
      <header className="flex items-start gap-0.5">
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="truncate text-[13px] leading-tight font-semibold">{n.title}</h2>
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-[11px] text-muted-foreground">
            {tab ? (
              n.url
            ) : (
              <>
                <span className="shrink-0">
                  {n.type === 'workspace' ? t('Workspace') : t('Folder')}
                </span>
                <span className="truncate tabular-nums">
                  {t('Tabs: {0} · open: {1}', [tabCount, liveInside.length])}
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
        <HeaderButton label={t('Select several')} onClick={onSelect}>
          <ListChecks className="size-4" />
        </HeaderButton>
        <HeaderButton label={t('Close item details')} onClick={() => onClose()}>
          <X className="size-4" />
        </HeaderButton>
      </header>

      <div className="space-y-px">
        {tab ? (
          <>
            <MenuAction
              icon={live ? <ArrowUpRight /> : <ExternalLink />}
              tone="primary"
              disabled={busy}
              label={live ? t('Switch to tab ↗') : t('Open link ↗')}
              onClick={() => void run({ type: 'open', id: n.id })}
            />
            {live && (
              <MenuAction
                icon={<AppWindow />}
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
            <MenuAction
              icon={pinned ? <PinOff /> : <Pin />}
              disabled={busy}
              label={pinned ? t('Unpin') : t('Pin')}
              onClick={() => void run({ type: 'pin', id: n.id, pinned: !pinned })}
            />
            {sleep}
            {onMoveBack && (
              <MenuAction
                icon={<Undo2 />}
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
              disabled={busy}
              label={t('New tab')}
              onClick={async () => {
                if (await run({ type: 'newTab', parentId: n.id })) onClose();
              }}
            />
            {n.type === 'folder' && (
              <MenuAction
                icon={n.pinnedFolder ? <PinOff /> : <Pin />}
                disabled={busy}
                title={t('A pinned folder sits in the pinned grid and opens into its tabs.')}
                label={n.pinnedFolder ? t('Unpin folder') : t('Pin folder')}
                onClick={() => void run({ type: 'pin', id: n.id, pinned: !n.pinnedFolder })}
              />
            )}
            {tabCount > 0 && (
              <MenuAction
                icon={<FolderOpen />}
                disabled={busy}
                label={t('Open all')}
                onClick={() => void run({ type: 'openTree', id: n.id })}
              />
            )}
            {liveInside.length > 0 && (
              <MenuAction
                icon={<BookmarkCheck />}
                disabled={busy}
                label={t('Save & close all')}
                onClick={() => void run({ type: 'saveCloseTree', id: n.id })}
              />
            )}
            {sleep}
            {onMoveBack && (
              <MenuAction
                icon={<Undo2 />}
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
                title={t('Open tabs move into a new window; saved links open there.')}
                label={t('Open in new window ({0})', [windowTabs])}
                onClick={async () => {
                  if (await run({ type: 'openWindow', id: n.id })) onClose();
                }}
              />
            )}
          </>
        )}
      </div>

      <div className="space-y-0.5 border-t border-border/60 pt-1.5">
        {!tab && (
          <FolderStatusPicker node={n} state={state} run={run} onManage={onManageStatuses} />
        )}
        {n.type !== 'workspace' ? (
          <Row label={t('Move to')}>
            <CompactSelect
              label={t('Move selected item to')}
              value={n.parentId ?? INBOX}
              className="max-w-40"
              disabled={busy}
              onChange={(parentId) => void run({ type: 'move', id: n.id, parentId })}
              items={state.nodes
                .filter((a) => a.type !== 'tab' && !excluded.has(a.id))
                .map((a) => ({ id: a.id, label: containerLabel(state, a) }))}
            />
          </Row>
        ) : (
          <Row label={t('On close')}>
            <CompactSelect
              label={t('When a tab closes')}
              value={n.closePolicy}
              className="max-w-40"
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
        {switchRow(`favorite-${n.id}`, t('Favorite'), !!n.favorite, (favorite) =>
          edit({ favorite }),
        )}
        {tab && (
          <>
            {switchRow(`keep-open-${n.id}`, t('Keep open'), !!n.keepOpen, (keepOpen) =>
              edit({ keepOpen }),
            )}
            {switchRow(`keep-awake-${n.id}`, t('Never sleep'), !!n.keepAwake, (keepAwake) =>
              edit({ keepAwake }),
            )}
          </>
        )}
      </div>

      <div>
        {tab ? (
          <>
            <MenuSection id="tab-name" title={t('Name & icon')}>
              <TabName node={n} run={run} />
              <IconFields node={n} run={run} />
            </MenuSection>
            <MenuSection id="tab-home" title={t('Saved address')} hint={homeState(n, state)}>
              {n.home && (
                <p className="menu-note">{t('The address this tab returns to after it closes.')}</p>
              )}
              <HomeFields node={n} run={run} />
            </MenuSection>
            {pinTile && (
              <MenuSection id="tab-tile" title={t('Pinned tile size')}>
                <PinTileSettings node={n} state={state} run={run} />
              </MenuSection>
            )}
            <MenuSection id="tab-notes" title={t('Notes')} hint={n.notes?.split('\n')[0]}>
              <NotesField node={n} run={run} />
            </MenuSection>
            <MenuSection id="tab-more" title={t('More')}>
              {switchRow(`route-${n.id}`, t('Automatic routing'), !n.autoRouteDisabled, (v) =>
                edit({ autoRouteDisabled: !v }),
              )}
              <div>
                <MenuAction
                  icon={<Copy />}
                  disabled={busy}
                  label={t('Duplicate')}
                  onClick={() => void run({ type: 'duplicate', id: n.id })}
                />
              </div>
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
                      disabled={busy}
                      onChange={(color) => edit({ color: color as Color })}
                      items={Object.keys(colors).map((color) => ({ id: color, label: t(color) }))}
                    />
                  </Row>
                  {switchRow(
                    `native-${n.id}`,
                    t('Chrome groups'),
                    n.nativeEnabled,
                    (enabled) => void run({ type: 'native', id: n.id, enabled }),
                  )}
                  <p className="menu-note">{t('Direct live tabs. One group per window.')}</p>
                </>
              )}
            </MenuSection>
            {pinTile && (
              <MenuSection id="folder-tile" title={t('Pinned tile size')}>
                <PinTileSettings node={n} state={state} run={run} />
              </MenuSection>
            )}
            <MenuSection id="folder-notes" title={t('Notes')} hint={n.notes?.split('\n')[0]}>
              <NotesField node={n} run={run} />
            </MenuSection>
            {n.type === 'folder' && (
              <MenuSection
                id="folder-rules"
                title={t('Auto-routing rules')}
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
                  onClick={() => void run({ type: 'snapshot', id: n.id })}
                />
                <MenuAction
                  icon={<ArrowDownAZ />}
                  label={t('Sort A–Z')}
                  onClick={() => void run({ type: 'sort', id: n.id, by: 'title' })}
                />
                <MenuAction
                  icon={<Globe />}
                  label={t('By domain')}
                  onClick={() => void run({ type: 'sort', id: n.id, by: 'domain' })}
                />
              </div>
              <div>
                <ExportActions state={state} id={n.id} title={n.title} />
              </div>
            </MenuSection>
          </>
        )}
      </div>

      {error}

      <footer className="space-y-px border-t border-border/60 pt-1.5">
        {tab ? (
          live && n.keepOpen ? (
            <p className="flex items-center gap-1.5 px-1.5 text-[11px] text-muted-foreground">
              <Lock className="size-3 shrink-0" />
              {t('Kept open. Turn off Keep open to close it.')}
            </p>
          ) : live ? (
            <>
              <MenuAction
                icon={<BookmarkCheck />}
                disabled={busy}
                label={t('Save & close')}
                onClick={() => void run({ type: 'saveClose', id: n.id })}
              />
              <MenuAction
                icon={<X />}
                tone="destructive"
                disabled={busy}
                label={t('Close')}
                onClick={() => void run({ type: 'close', id: n.id })}
              />
            </>
          ) : (
            <MenuAction
              icon={<Trash2 />}
              tone="destructive"
              disabled={busy}
              label={t('Remove')}
              onClick={() => void run({ type: n.home ? 'forgetPlace' : 'remove', id: n.id })}
            />
          )
        ) : (
          <>
            {n.type === 'folder' && !n.archived && topLevel && (
              <MenuAction
                icon={<Bot />}
                disabled={busy}
                label={agent ? t('Move out of Agents') : t('Move to Agents')}
                onClick={async () => {
                  if (await run({ type: 'edit', id: n.id, agentGroup: !agent })) onClose();
                }}
              />
            )}
            {n.type === 'folder' && (
              <MenuAction
                icon={<Archive />}
                disabled={busy}
                label={n.archived ? t('Restore folder') : t('Archive folder')}
                onClick={async () => {
                  if (await run({ type: 'edit', id: n.id, archived: !n.archived })) onClose();
                }}
              />
            )}
            {n.id !== INBOX && (
              <MenuAction
                icon={<Trash2 />}
                tone="destructive"
                disabled={busy}
                label={t('Delete')}
                onClick={onDelete}
              />
            )}
          </>
        )}
      </footer>
    </section>
  );
}
