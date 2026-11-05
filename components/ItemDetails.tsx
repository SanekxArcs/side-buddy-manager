import { useState, type ReactNode } from 'react';
import { formatTree, textExtension, type TextFormat } from '../core/export-text';
import { suggestRules } from '../core/rule-suggestions';
import {
  AppWindow,
  Archive,
  ChevronRight,
  Copy,
  FolderPlus,
  ListChecks,
  Lock,
  Moon,
  Pencil,
  Pin,
  Plus,
  ClipboardCopy,
  Download,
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
import { CompactSelect, containerLabel } from './CompactControls';
import { HomeFields, IconFields, NotesField, RoutingRules, TabName, homeState } from './ItemExtras';
import { PinTileSettings } from './PinGrid';
import { ProjectTime } from './ProjectFocus';
import { FolderStatusPicker } from './StatusSettings';
import { Button } from './ui/button';
import { Switch } from './ui/switch';

/** A collapsible group of the item menu. Open or closed stays as the viewer left it. */
function MenuSection({
  id,
  title,
  hint,
  defaultOpen = false,
  children,
}: {
  id: string;
  title: string;
  hint?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const key = `item-menu:${id}`;
  const [open, setOpen] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) return saved === '1';
    } catch {}
    return defaultOpen;
  });
  return (
    <div className="border-t">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          className="flex h-7 min-w-0 flex-1 items-center gap-1 text-left text-[11px] font-medium"
          onClick={() => {
            setOpen(!open);
            try {
              localStorage.setItem(key, open ? '0' : '1');
            } catch {}
          }}
        >
          <ChevronRight
            className={cn('size-3 shrink-0 text-muted-foreground', open && 'rotate-90')}
          />
          {title}
        </button>
        {hint && !open && (
          <span className="max-w-[55%] truncate text-[11px] text-muted-foreground">{hint}</span>
        )}
      </div>
      {open && <div className="space-y-2 pb-2 pl-4 text-[11px]">{children}</div>}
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
      className="shrink-0 text-muted-foreground"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-2 text-[11px]">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

/** Copy a folder as links or Markdown, or download it as an HTML page, for pasting elsewhere. */
function ExportActions({ state, id, title }: { state: PanelState; id: string; title: string }) {
  const [done, setDone] = useState<TextFormat>();
  const copy = async (format: TextFormat) => {
    await navigator.clipboard.writeText(formatTree(state, id, format));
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
    <div className="space-y-1">
      <p className="text-[11px] text-muted-foreground">{t('Share as text')}</p>
      <div className="flex flex-wrap gap-1">
        <Button size="xs" variant="outline" onClick={() => void copy('links')}>
          <ClipboardCopy className="size-3" />
          {done === 'links' ? t('Copied') : t('Copy links')}
        </Button>
        <Button size="xs" variant="outline" onClick={() => void copy('markdown')}>
          <ClipboardCopy className="size-3" />
          {done === 'markdown' ? t('Copied') : t('Copy as Markdown')}
        </Button>
        <Button size="xs" variant="ghost" onClick={() => download('html')}>
          <Download className="size-3" />
          {t('Download HTML')}
        </Button>
      </div>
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
  const edit = (value: Partial<Extract<Command, { type: 'edit' }>>) =>
    void run({ type: 'edit', id: n.id, ...value });
  const sleep =
    awake > 0 ? (
      <Button
        size="xs"
        variant="outline"
        disabled={busy}
        title={t(
          'Chrome unloads the page to free memory. The tab stays open and reloads when you switch to it.',
        )}
        onClick={async () => {
          if (await run({ type: 'sleep', id: n.id })) onClose();
        }}
      >
        <Moon className="size-3" />
        {tab ? t('Sleep') : t('Sleep all tabs ({0})', [awake])}
      </Button>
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
    <div className="flex min-h-7 items-center justify-between gap-2 text-[11px]">
      <label htmlFor={id} className="text-muted-foreground">
        {label}
      </label>
      <Switch id={id} size="sm" disabled={busy} checked={checked} onCheckedChange={onChange} />
    </div>
  );
  return (
    <section aria-label={t('Selected item')} className="space-y-2">
      <header className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xs font-semibold">{n.title}</h2>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {tab ? (
              n.url
            ) : (
              <>
                {n.type === 'workspace' ? t('Workspace') : t('Folder')}
                {' · '}
                {t('Tabs: {0} · open: {1}', [tabCount, liveInside.length])}
                {n.type === 'folder' && <ProjectTime state={state} folderId={n.id} />}
              </>
            )}
          </p>
        </div>
        {!tab && (
          <>
            <HeaderButton label={t('New folder inside')} onClick={onNewFolder}>
              <FolderPlus className="size-3.5" />
            </HeaderButton>
            <HeaderButton label={t('Rename')} onClick={onRename}>
              <Pencil className="size-3.5" />
            </HeaderButton>
          </>
        )}
        <HeaderButton label={t('Select several')} onClick={onSelect}>
          <ListChecks className="size-3.5" />
        </HeaderButton>
        <HeaderButton label={t('Close item details')} onClick={() => onClose()}>
          <X className="size-3.5" />
        </HeaderButton>
      </header>

      <div className="flex flex-wrap gap-1">
        {tab ? (
          <>
            <Button
              size="xs"
              variant="secondary"
              disabled={busy}
              onClick={() => void run({ type: 'open', id: n.id })}
            >
              {live ? t('Switch to tab ↗') : t('Open link ↗')}
            </Button>
            {live && (
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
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
              >
                <AppWindow className="size-3" />
                {t('Move to new window')}
              </Button>
            )}
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => void run({ type: 'pin', id: n.id, pinned: !pinned })}
            >
              <Pin className="size-3" />
              {pinned ? t('Unpin') : t('Pin')}
            </Button>
            {sleep}
            {onMoveBack && (
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  onClose();
                  onMoveBack();
                }}
              >
                <AppWindow className="size-3" />
                {t('Move back to main window')}
              </Button>
            )}
          </>
        ) : (
          <>
            <Button
              size="xs"
              variant="secondary"
              disabled={busy}
              onClick={async () => {
                if (await run({ type: 'newTab', parentId: n.id })) onClose();
              }}
            >
              <Plus className="size-3" />
              {t('New tab')}
            </Button>
            {tabCount > 0 && (
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={() => void run({ type: 'openTree', id: n.id })}
              >
                {t('Open all')}
              </Button>
            )}
            {liveInside.length > 0 && (
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={() => void run({ type: 'saveCloseTree', id: n.id })}
              >
                {t('Save & close all')}
              </Button>
            )}
            {sleep}
            {onMoveBack && (
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  onClose();
                  onMoveBack();
                }}
              >
                <AppWindow className="size-3" />
                {t('Bring tabs back to main window')}
              </Button>
            )}
            {windowTabs > 0 && (
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                title={t('Open tabs move into a new window; saved links open there.')}
                onClick={async () => {
                  if (await run({ type: 'openWindow', id: n.id })) onClose();
                }}
              >
                <AppWindow className="size-3" />
                {t('Open in new window ({0})', [windowTabs])}
              </Button>
            )}
          </>
        )}
      </div>

      <div className="space-y-0.5">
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
            <MenuSection
              id="tab-home"
              title={t('Saved address')}
              hint={homeState(n, state)}
              defaultOpen={temporaryHome(n.home?.url ?? '')}
            >
              {n.home && (
                <p className="text-[11px] text-muted-foreground">
                  {t('The address this tab returns to after it closes.')}
                </p>
              )}
              <HomeFields node={n} run={run} />
            </MenuSection>
            {pinTile && (
              <MenuSection id="tab-tile" title={t('Pinned tile size')}>
                <PinTileSettings node={n} state={state} run={run} />
              </MenuSection>
            )}
            <MenuSection
              id="tab-notes"
              title={t('Notes')}
              hint={n.notes?.split('\n')[0]}
              defaultOpen={!!n.notes}
            >
              <NotesField node={n} run={run} />
            </MenuSection>
            <MenuSection id="tab-more" title={t('More')}>
              {switchRow(`route-${n.id}`, t('Automatic routing'), !n.autoRouteDisabled, (v) =>
                edit({ autoRouteDisabled: !v }),
              )}
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={() => void run({ type: 'duplicate', id: n.id })}
              >
                <Copy className="size-3" />
                {t('Duplicate')}
              </Button>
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
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {t('Direct live tabs. One group per window.')}
                  </p>
                </>
              )}
            </MenuSection>
            <MenuSection
              id="folder-notes"
              title={t('Notes')}
              hint={n.notes?.split('\n')[0]}
              defaultOpen={!!n.notes}
            >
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
              <div className="flex flex-wrap gap-1">
                <Button
                  size="xs"
                  variant="outline"
                  title={t('Save a copy of this folder to restore later.')}
                  onClick={() => void run({ type: 'snapshot', id: n.id })}
                >
                  {t('Snapshot')}
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => void run({ type: 'sort', id: n.id, by: 'title' })}
                >
                  {t('Sort A–Z')}
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => void run({ type: 'sort', id: n.id, by: 'domain' })}
                >
                  {t('By domain')}
                </Button>
              </div>
              <ExportActions state={state} id={n.id} title={n.title} />
            </MenuSection>
          </>
        )}
      </div>

      {error}

      <footer className="flex flex-wrap gap-1 border-t pt-2">
        {tab ? (
          live && n.keepOpen ? (
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Lock className="size-3 shrink-0" />
              {t('Kept open. Turn off Keep open to close it.')}
            </p>
          ) : live ? (
            <>
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={() => void run({ type: 'saveClose', id: n.id })}
              >
                {t('Save & close')}
              </Button>
              <Button
                size="xs"
                variant="ghost"
                className="text-muted-foreground hover:text-destructive"
                disabled={busy}
                onClick={() => void run({ type: 'close', id: n.id })}
              >
                {t('Close')}
              </Button>
            </>
          ) : (
            <Button
              size="xs"
              variant="ghost"
              className="text-muted-foreground hover:text-destructive"
              disabled={busy}
              onClick={() => void run({ type: n.home ? 'forgetPlace' : 'remove', id: n.id })}
            >
              {t('Remove')}
            </Button>
          )
        ) : (
          <>
            {n.type === 'folder' && (
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={async () => {
                  if (await run({ type: 'edit', id: n.id, archived: !n.archived })) onClose();
                }}
              >
                <Archive className="size-3" />
                {n.archived ? t('Restore folder') : t('Archive folder')}
              </Button>
            )}
            {n.id !== INBOX && (
              <Button
                size="xs"
                variant="ghost"
                className="text-muted-foreground hover:text-destructive"
                disabled={busy}
                onClick={onDelete}
              >
                {t('Delete')}
              </Button>
            )}
          </>
        )}
      </footer>
    </section>
  );
}
