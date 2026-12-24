import { t } from '../lib/i18n';
import { TreeLines, rowIndent, type Guide } from './TreeLines';
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { PointerSensor, useDraggable, useDndContext, useDroppable } from '@dnd-kit/core';
import {
  AppWindow,
  ChevronRight,
  Clock3,
  FileText,
  Folder,
  CornerDownRight,
  FolderPlus,
  Home,
  Lock,
  StickyNote,
  Volume2,
  MoreHorizontal,
  ListTodo,
  Plus,
  Pin,
  FolderUp,
  Undo2,
  X,
} from 'lucide-react';
import { Button } from './ui/button';
import { HoldToCloseButton } from './HoldToCloseButton';
import { FolderDownFilled, TabDown } from './icons';
import { MediaButtons, SoundButton } from './MediaControls';
import { Popover, PopoverContent, PopoverTrigger, PopoverAnchor } from './ui/popover';
import { focusChecked } from './menu-keys';
import { cn } from '../lib/utils';
import { m, useIsPresent } from './motion';
import { COLOR_HEX as colors, throwaway, type TreeNode } from '../core/model';

export class RowPointerSensor extends PointerSensor {
  static override activators = [
    {
      eventName: 'onPointerDown' as const,
      handler: ({ nativeEvent: e }: ReactPointerEvent) => {
        const target = e.target as Element;
        if (
          e.button !== 0 ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey ||
          target.closest('input,select,textarea,a,[role=switch],[data-native-tab]')
        )
          return false;
        const button = target.closest('button');
        return (
          !button ||
          button.classList.contains('row-title') ||
          button.classList.contains('drag-handle') ||
          button.hasAttribute('data-drag-surface')
        );
      },
    },
  ];
}
type RowProps = {
  tabIndex: number;
  onNavigate: (event: ReactKeyboardEvent<HTMLElement>) => void;
  guide?: Guide;
  view?: string;
  context?: boolean;
  node: TreeNode;
  showCloseButton?: boolean;
  depth: number;
  /** Shown indented under the tab it was opened from (Behaviour → Nest by opener). */
  nested?: boolean;
  /** Folders created for a pin: the pin's title and a way to switch to it. */
  pinSource?: { title: string; onOpen: () => void };
  live: boolean;
  windowId?: number;
  selected: boolean;
  detailsOpen: boolean;
  onSelect: () => void;
  onDetails: (open: boolean) => void;
  onOpen: () => void;
  onClose: () => void;
  onSaveClose: () => Promise<boolean>;
  onOpenTree: () => void;
  /** Opens a fresh Chrome tab filed in this folder. */
  onNewTab?: () => void;
  liveCount: number;
  onToggle: () => void;
  details: ReactNode;
  count: number;
  onHome: () => void;
  onDuplicate: () => void;
  multi: boolean;
  checked: boolean;
  onCheck: () => void;
  onGesture: (range: boolean) => void;
  activeTab: boolean;
  statusTint?: string;
  /** What the status pill opens: the list of statuses. */
  statusMenu?: (close: () => void) => ReactNode;
  /** Live in a window other than the main one; the mark moves it back. */
  onMoveBack?: () => void;
  /** Folders: how many open tabs inside sit in other windows. */
  separated?: number;
  /** Agent groups holding tabs an agent took from your folders: puts them back, closes the group. */
  onReturnBorrowed?: () => void;
  borrowed?: number;
  /** Chrome unloaded this open tab; it reloads when you switch to it. */
  sleeping?: boolean;
  /** Open tabs playing sound: this tab (0/1), or everything inside a folder. */
  audible?: number;
  /** Open tabs: Chrome's tab ID, for the speaker's mute and volume. */
  tabId?: number;
  /** Show play/pause and previous/next: Media controls is on and this tab played sound. */
  mediaButtons?: boolean;
  mediaControls?: boolean;
  onMediaError?: (message: string) => void;
  /** Open tasks tied to this entry, and how many of them are overdue. */
  tasksOpen?: number;
  tasksOverdue?: number;
};
export function TabFavicon({
  node,
  className,
  size = 32,
}: {
  node: Pick<TreeNode, 'url'>;
  className?: string;
  /** Requested pixel size; large pinned tiles ask for a sharper icon. */
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const icon = new URL(chrome.runtime.getURL('/_favicon/'));
  icon.searchParams.set('pageUrl', node.url ?? 'about:blank');
  icon.searchParams.set('size', String(size));
  useEffect(() => setFailed(false), [node.url]);
  return failed ? (
    <FileText aria-hidden="true" className={cn('size-3.5 text-muted-foreground/70', className)} />
  ) : (
    <img
      draggable={false}
      src={icon.href}
      alt=""
      className={cn(
        'size-3.5 shrink-0 rounded-sm transition-[opacity,filter] duration-300',
        className,
      )}
      onError={() => setFailed(true)}
    />
  );
}
/**
 * The folder glyph with the tab count inside: a folder-shaped chip in the folder's colour
 * that widens with the number. It is filled while something inside is open. An empty folder
 * shows the plain outline.
 */
export function FolderGlyph({
  color,
  count,
  open,
  className,
  title,
}: {
  color: string;
  count: number;
  /** Open tabs among them; with none the glyph is only an outline. */
  open?: number;
  className?: string;
  title?: string;
}) {
  if (!count)
    return (
      <Folder
        aria-hidden="true"
        className={cn('size-3.5 shrink-0', className)}
        style={{ color, fill: color, fillOpacity: 0.25 }}
      />
    );
  const isHex = color.startsWith('#');
  const bg =
    open === 0
      ? 'transparent'
      : isHex
        ? `${color}4d`
        : `color-mix(in srgb, ${color} 30%, transparent)`;
  return (
    <span
      className={cn(
        'relative mt-px flex h-3 min-w-[22px] shrink-0 items-center justify-center rounded-[3px] rounded-tl-none px-0.5 text-[10px] leading-none font-semibold text-foreground tabular-nums select-none',
        className,
      )}
      style={{
        backgroundColor: bg,
        boxShadow: `inset 0 0 0 1px ${color}`,
      }}
      title={title ?? t('{0} tabs', [count])}
      aria-hidden="true"
    >
      <span
        aria-hidden="true"
        className="absolute -top-[2px] left-0 h-[3px] w-[7px] rounded-t-[2px]"
        style={{ backgroundColor: color }}
      />
      {count > 999 ? '999+' : count}
    </span>
  );
}
export function Row({
  showCloseButton = false,
  tabIndex,
  onNavigate,
  guide,
  view = 'main',
  context = false,
  node: n,
  depth,
  nested = false,
  pinSource,
  live,
  windowId,
  selected,
  detailsOpen,
  onSelect,
  onDetails,
  onOpen,
  onClose,
  onSaveClose,
  onOpenTree,
  onNewTab,
  liveCount,
  onToggle,
  details,
  count,
  onHome,
  onDuplicate,
  multi,
  checked,
  onCheck,
  onGesture,
  activeTab,
  statusTint,
  statusMenu,
  onMoveBack,
  separated = 0,
  onReturnBorrowed,
  borrowed = 0,
  sleeping,
  audible = 0,
  tabId,
  mediaButtons,
  mediaControls = false,
  onMediaError,
  tasksOpen = 0,
  tasksOverdue = 0,
}: RowProps) {
  const rowElement = useRef<HTMLDivElement>(null);
  // New tabs and pages that cannot be saved get a plain close button instead of Save & close.
  const closeOnly = live && throwaway(n);
  // A row on its way out (pinned, moved away) hands its menu over to wherever the item went.
  const present = useIsPresent();
  const keyboardMenu = useRef(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const instance = `${view}:${n.id}`;
  const drag = useDraggable({ id: instance, data: { nodeId: n.id } });
  const dropData = { row: instance, nodeId: n.id, folder: n.type === 'folder' };
  const inside = useDroppable({
    id: `inside:${instance}`,
    disabled: n.type === 'tab',
    data: { ...dropData, mode: 'inside' },
  });
  const before = useDroppable({ id: `before:${instance}`, data: { ...dropData, mode: 'before' } });
  const after = useDroppable({ id: `after:${instance}`, data: { ...dropData, mode: 'after' } });
  return (
    <div
      role="treeitem"
      ref={rowElement}
      tabIndex={tabIndex}
      aria-label={n.title}
      className="rounded-md outline-none"
      onKeyDown={(e) => {
        if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) keyboardMenu.current = true;
        onNavigate(e);
      }}
      onFocus={(e) => {
        if (e.target === e.currentTarget) onSelect();
      }}
      data-node-id={n.id}
      data-tree-view={view}
      aria-level={depth + 1}
      aria-selected={selected}
      aria-expanded={n.type === 'folder' ? n.expanded : undefined}
    >
      <Popover open={detailsOpen} onOpenChange={onDetails}>
        <PopoverAnchor asChild>
          <div
            ref={(element) => {
              inside.setNodeRef(element);
              before.setNodeRef(element);
              after.setNodeRef(element);
              drag.setNodeRef(element);
            }}
            draggable={live && n.type === 'tab'}
            data-native-tab={live && n.type === 'tab' ? n.id : undefined}
            onPointerDown={(event) => drag.listeners?.onPointerDown?.(event)}
            className={cn(
              'tree-row group select-none',
              context && 'text-muted-foreground',
              n.type === 'folder' && n.expanded && 'open-folder',
              (selected || checked) && 'selected',
              activeTab && 'active-tab',
              inside.isOver && 'drop-in',
              drag.isDragging && 'dragging',
            )}
            style={{ paddingLeft: rowIndent(depth) + (nested ? 14 : 0) }}
            onClickCapture={(e) => {
              if (
                (e.ctrlKey || e.metaKey || e.shiftKey) &&
                !(e.target as Element).closest('input')
              ) {
                e.preventDefault();
                e.stopPropagation();
                onGesture(e.shiftKey);
              }
            }}
            onAuxClick={(e) => {
              if (e.button === 1 && n.type === 'tab') {
                e.preventDefault();
                onDuplicate();
              }
            }}
            onMouseDown={(e) => {
              if (e.button === 1) e.preventDefault();
            }}
            onKeyDown={(e) => {
              if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                keyboardMenu.current = true;
                e.preventDefault();
                e.stopPropagation();
                onSelect();
                onDetails(true);
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              onSelect();
              onDetails(true);
            }}
            onClick={(e) => {
              if (!(e.target as Element).closest('button,input,select,textarea,a')) {
                onSelect();
                onDetails(false);
                if (multi) onCheck();
                else if (n.type === 'tab') onOpen();
                else onToggle();
              }
            }}
          >
            <TreeLines guide={guide} long={n.type !== 'folder'} />
            {activeTab && (
              // One bar per view that glides from the previous active tab to this one.
              <m.span
                layoutId={`active-tab:${view}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -left-px w-0.5 rounded-full bg-primary"
              />
            )}
            <span
              data-pointer-over={before.isOver || undefined}
              data-drop-indicator="before"
              className="native-drop-indicator pointer-events-none absolute -top-px right-0 left-0 z-20 h-0.5 rounded bg-primary"
            />
            <span
              data-pointer-over={after.isOver || undefined}
              data-drop-indicator="after"
              className="native-drop-indicator pointer-events-none absolute -bottom-px right-0 left-0 z-20 h-0.5 rounded bg-primary"
            />
            {multi && (
              <label className="relative z-10 -ml-0.5 flex h-7 w-5 shrink-0 items-center justify-center">
                <input
                  type="checkbox"
                  aria-label={t('Select {0}', [n.title])}
                  checked={checked}
                  onChange={onCheck}
                  className="select-check size-4"
                  tabIndex={tabIndex}
                />
              </label>
            )}
            {/*
              The whole row drags with the pointer; this stays only for keyboard dragging and
              is left out of the tab order so sighted keyboard users never land on nothing.
            */}
            <button
              className="drag-handle sr-only"
              ref={drag.setActivatorNodeRef}
              {...drag.attributes}
              onKeyDown={(event) => drag.listeners?.onKeyDown?.(event)}
              aria-label={t('Drag {0}', [n.title])}
              tabIndex={-1}
            />
            {n.type === 'folder' ? (
              <button
                className="-ml-0.5 flex h-7 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:text-foreground"
                aria-label={n.expanded ? t('Collapse folder') : t('Expand folder')}
                onClick={onToggle}
                tabIndex={tabIndex}
              >
                <ChevronRight
                  className={cn(
                    'size-3 transition-transform duration-150',
                    n.expanded && 'rotate-90',
                  )}
                />
              </button>
            ) : (
              <>
                {/* The chevron column, kept empty so tab titles line up with folder labels. */}
                <span aria-hidden="true" className="-ml-0.5 w-5 shrink-0" />
                <span
                  className="relative mr-0.5 flex size-4 shrink-0 items-center justify-center"
                  title={
                    nested
                      ? t('Opened from the tab above')
                      : live
                        ? sleeping
                          ? t('Sleeping · window {0} · reloads when opened', [windowId])
                          : t('Live · window {0}', [windowId])
                        : n.pending
                          ? t('Pending closure')
                          : t('Saved')
                  }
                >
                  {nested && (
                    <CornerDownRight
                      aria-hidden="true"
                      className="absolute -left-3.5 size-3 text-muted-foreground/60"
                    />
                  )}
                  <TabFavicon
                    node={!live && n.home ? { ...n, url: n.home.url } : n}
                    className={sleeping ? 'opacity-50 grayscale' : !live ? 'opacity-60' : undefined}
                  />
                  {live && (
                    <span
                      className={cn(
                        'absolute -right-0.5 -bottom-0.5 size-1.5 rounded-full border border-background',
                        sleeping ? 'bg-muted-foreground/60' : 'bg-primary',
                      )}
                    />
                  )}
                </span>
              </>
            )}
            <button
              className={cn(
                'row-title',
                n.type === 'folder'
                  ? 'font-medium text-foreground'
                  : live && !sleeping
                    ? 'text-foreground'
                    : 'text-muted-foreground',
              )}
              onClick={() => {
                onSelect();
                onDetails(false);
                if (multi) onCheck();
                else if (n.type === 'tab') onOpen();
                else onToggle();
              }}
              // Most titles are cut, so the whole one leads and the address follows.
              title={[n.title, !live && n.home ? n.home.url : n.url].filter(Boolean).join('\n')}
              tabIndex={tabIndex}
            >
              {n.type === 'folder' && (
                <span className="flex h-4 min-w-[22px] shrink-0 items-center justify-center">
                  {n.icon ? (
                    n.icon.startsWith('data:') ? (
                      <img
                        draggable={false}
                        src={n.icon}
                        alt=""
                        className="size-3.5 object-contain"
                      />
                    ) : (
                      <span>{n.icon}</span>
                    )
                  ) : (
                    <FolderGlyph
                      color={colors[n.color]}
                      count={count}
                      open={liveCount}
                      title={t('{0} tabs · {1} open', [count, liveCount])}
                    />
                  )}
                </span>
              )}
              <span className="truncate">{n.title}</span>
            </button>
            {mediaButtons && tabId !== undefined && n.type === 'tab' && (
              <MediaButtons
                tabId={tabId}
                playing={audible > 0}
                tabIndex={tabIndex}
                onError={onMediaError}
              />
            )}
            {audible > 0 &&
              (n.type === 'tab' ? (
                tabId !== undefined && (
                  <SoundButton
                    tabId={tabId}
                    title={n.title}
                    controls={mediaControls}
                    tabIndex={tabIndex}
                    onOpen={() => {
                      onSelect();
                      onOpen();
                    }}
                  />
                )
              ) : (
                <span
                  className="flex shrink-0 items-center gap-0.5 text-[10px] tabular-nums text-primary"
                  title={t('{0} tabs inside are playing sound', [audible])}
                >
                  <Volume2 className="sound-wave size-3.5" />
                  {audible > 1 && audible}
                </span>
              ))}
            {onMoveBack && (
              <button
                className="row-control flex h-6 min-w-6 shrink-0 items-center justify-center gap-0.5 rounded-md text-warning-text transition-colors duration-150 hover:bg-accent hover:text-primary"
                aria-label={
                  n.type === 'tab'
                    ? t('Move back to main window {0}', [n.title])
                    : t('Bring back {0} tabs from other windows in {1}', [separated, n.title])
                }
                title={
                  n.type === 'tab'
                    ? t('Open in another window · click to move back to the main window')
                    : t('{0} tabs inside are open in another window · click to bring them back', [
                        separated,
                      ])
                }
                onClick={onMoveBack}
                tabIndex={tabIndex}
              >
                <AppWindow className="size-3.5" />
                {n.type !== 'tab' && (
                  <span className="text-[10px] font-medium tabular-nums">{separated}</span>
                )}
              </button>
            )}
            {n.favorite && (
              <span className="text-[10px] text-warning" title={t('Favorite')}>
                ★
              </span>
            )}
            {n.type === 'tab' && n.notes && (
              <StickyNote
                className="size-3 shrink-0 text-muted-foreground"
                aria-label={t('Has notes')}
              >
                <title>{n.notes.split('\n')[0]}</title>
              </StickyNote>
            )}
            {tasksOpen > 0 && (
              <span
                data-task-badge
                className={cn(
                  'inline-flex shrink-0 items-center gap-0.5 rounded px-1 text-[10px] font-medium tabular-nums',
                  tasksOverdue > 0
                    ? 'bg-destructive/15 text-destructive-text'
                    : 'bg-muted text-muted-foreground',
                )}
                title={
                  tasksOverdue > 0
                    ? t('{0} open tasks, {1} overdue', [tasksOpen, tasksOverdue])
                    : t('{0} open tasks', [tasksOpen])
                }
              >
                <ListTodo className="size-2.5" aria-hidden="true" />
                {tasksOpen}
              </span>
            )}
            {n.pending && (
              <Clock3 className="size-3 shrink-0 text-warning" aria-label={t('Pending closure')} />
            )}
            {n.type === 'folder' && !!n.icon && count > 0 && (
              <span
                className="ml-auto shrink-0 pl-1 text-[11px] leading-none tabular-nums text-muted-foreground"
                title={t('{0} tabs', [count])}
              >
                {count > 999 ? '999+' : count}
              </span>
            )}
            {pinSource && (
              <button
                className="row-control flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-primary"
                aria-label={t('Opened from pin {0}', [pinSource.title])}
                title={t('Tabs opened from the pin {0} · click to switch to it', [pinSource.title])}
                onClick={pinSource.onOpen}
                tabIndex={tabIndex}
              >
                <Pin className="size-3.5" />
              </button>
            )}
            {n.type === 'tab' && live && n.keepOpen && (
              <span
                className="row-control flex size-6 shrink-0 items-center justify-center text-muted-foreground"
                role="img"
                aria-label={t('Kept open {0}', [n.title])}
                title={t('Kept open · close actions skip this tab. Turn off in its menu.')}
              >
                <Lock className="size-3.5" />
              </span>
            )}
            {/*
              The saved-address button plus at most three actions: the primary one, close/remove
              and the menu. They sit on the row's background at its right edge, stay in the DOM
              and the tab order, and only show when the row is hovered, selected or one of them
              has focus; everything else (sleep, pin, notes, rules…) lives in the menu.
            */}
            <span
              data-row-actions
              className={cn(
                'row-actions flex shrink-0 items-center',
                // Inline play/pause must not slide away as the pointer enters the row to reach it.
                mediaButtons && tabId !== undefined && n.type === 'tab' && 'row-actions-reserved',
                (selected ||
                  (showCloseButton && n.type === 'tab' && live && !n.keepOpen) ||
                  (n.home && live && n.url !== n.home.url)) &&
                  'row-actions-open',
              )}
            >
              {n.home && live && n.url !== n.home.url && (
                <button
                  aria-label={t('Return to saved address {0}', [n.title])}
                  title={t('Moved away · return to saved address')}
                  className="flex size-6 shrink-0 items-center justify-center rounded-md text-warning-text transition-[background-color,color] duration-150 hover:bg-accent"
                  onClick={onHome}
                  tabIndex={tabIndex}
                >
                  <Home className="size-3.5" />
                </button>
              )}
              {/* An empty folder offers a new tab right here, instead of creating one and dragging it in. */}
              {n.type === 'folder' && count === 0 && onNewTab && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="text-muted-foreground hover:text-primary"
                  aria-label={t('New tab in {0}', [n.title])}
                  title={t('New tab in this folder')}
                  onClick={onNewTab}
                  tabIndex={tabIndex}
                >
                  <Plus className="size-3.5" />
                </Button>
              )}
              {/* An agent took tabs from your folders: send them home and close its group. */}
              {n.type === 'folder' && onReturnBorrowed && borrowed > 0 && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="text-primary hover:text-primary"
                  aria-label={t('Return tabs and close {0}', [n.title])}
                  title={t('Return {0} tabs to where they were and close this agent group', [
                    borrowed,
                  ])}
                  onClick={onReturnBorrowed}
                  tabIndex={tabIndex}
                >
                  <Undo2 className="size-3.5" />
                </Button>
              )}
              {/* Down = leaves Chrome into the tree; folder-up = everything back into Chrome. */}
              {((n.type === 'tab' && live && !n.keepOpen) ||
                (n.type === 'folder' && count > 0)) && (
                <HoldToCloseButton
                  onHold={n.type === 'tab' && !closeOnly && !showCloseButton ? onClose : undefined}
                  variant="ghost"
                  size="icon-xs"
                  className="text-muted-foreground hover:text-primary"
                  aria-label={`${t(closeOnly ? 'Close and remove' : n.type === 'tab' ? 'Save and close' : liveCount > 0 ? 'Save and close group' : 'Open group')} ${n.title}`}
                  title={
                    closeOnly
                      ? t('Close and remove tab')
                      : n.type === 'tab'
                        ? t(
                            showCloseButton
                              ? 'Save & close · keep in extension'
                              : 'Save & close · hold 1.5 seconds to close without saving',
                          )
                        : liveCount > 0
                          ? t('Save & close all {0} open tabs · keep group', [liveCount])
                          : t('Open all saved tabs · archived ones stay closed')
                  }
                  onClick={async () => {
                    if (closeOnly) onClose();
                    else if (n.type === 'tab' || liveCount > 0) await onSaveClose();
                    else onOpenTree();
                  }}
                  tabIndex={tabIndex}
                >
                  {closeOnly ? (
                    <X className="size-3.5" />
                  ) : n.type === 'tab' ? (
                    <TabDown className="size-3.5" />
                  ) : liveCount > 0 ? (
                    <FolderDownFilled className="size-3.5" />
                  ) : (
                    <FolderUp className="size-3.5" />
                  )}
                </HoldToCloseButton>
              )}
              {showCloseButton && n.type === 'tab' && live && !n.keepOpen && !closeOnly && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="text-muted-foreground hover:text-destructive-text"
                  aria-label={t('Close without saving {0}', [n.title])}
                  title={t('Close without saving')}
                  onClick={onClose}
                  tabIndex={tabIndex}
                >
                  <X className="size-3.5" />
                </Button>
              )}
              {/* Two steps to lose a tab: save & close first, then the X on the saved entry. */}
              {n.type === 'tab' && !live && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="text-muted-foreground hover:text-destructive-text"
                  aria-label={`${t(n.home ? (live ? 'Close saved tab' : 'Remove saved address') : live ? 'Close and remove' : 'Remove')} ${n.title}`}
                  title={
                    n.home
                      ? live
                        ? t('Close · saved address stays')
                        : t('Remove saved address')
                      : t('Close and remove tab')
                  }
                  onClick={onClose}
                  tabIndex={tabIndex}
                >
                  <X className="size-3.5" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon-xs"
                className="text-muted-foreground hover:text-foreground"
                aria-label={t('Menu for {0}', [n.title])}
                title={t('Menu for {0}', [n.title])}
                onClick={() => {
                  onSelect();
                  onDetails(!detailsOpen);
                }}
                tabIndex={tabIndex}
              >
                <MoreHorizontal className="size-3.5" />
              </Button>
            </span>
            {/* Last, so the pill stays put when the actions slide in beside it. */}
            {n.status && (
              <Popover open={statusOpen} onOpenChange={setStatusOpen}>
                <PopoverTrigger asChild>
                  <button
                    className="relative flex h-4 max-w-[45%] shrink-0 items-center gap-1 rounded-full bg-muted px-1.5 text-[10px] leading-4 font-medium text-foreground before:absolute before:inset-x-0 before:-inset-y-1 hover:ring-1 hover:ring-muted-foreground/60"
                    style={{
                      // Opaque, so the text keeps its contrast on a selected row too.
                      backgroundColor: statusTint
                        ? `color-mix(in srgb, ${statusTint} 15%, var(--background))`
                        : undefined,
                    }}
                    title={n.status}
                    aria-label={`${n.status}: ${t('Change status for {0}', [n.title])}`}
                    onClick={onSelect}
                    tabIndex={tabIndex}
                  >
                    <span
                      className="size-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: statusTint }}
                    />
                    <span className="truncate">{n.status}</span>
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  collisionPadding={8}
                  className="w-52 p-1.5"
                  aria-label={t('Folder status')}
                  onOpenAutoFocus={focusChecked}
                  onClick={(e) => e.stopPropagation()}
                >
                  {statusOpen && statusMenu?.(() => setStatusOpen(false))}
                </PopoverContent>
              </Popover>
            )}
          </div>
        </PopoverAnchor>
        {present && (
          <PopoverContent
            onKeyDownCapture={() => (keyboardMenu.current = true)}
            onPointerDownCapture={() => (keyboardMenu.current = false)}
            onCloseAutoFocus={(e) => {
              // Closed from the keyboard: back to the row, or the focus would be lost.
              if (keyboardMenu.current) {
                e.preventDefault();
                rowElement.current?.focus({ preventScroll: true });
                keyboardMenu.current = false;
              }
            }}
            align="end"
            sideOffset={3}
            collisionPadding={{ top: 8, right: 8, bottom: 12, left: 8 }}
            className="w-80 max-w-[calc(100vw-16px)] overflow-y-auto px-3 py-0"
            style={{ maxHeight: 'min(75vh, var(--radix-popover-content-available-height))' }}
          >
            {details}
          </PopoverContent>
        )}
      </Popover>
    </div>
  );
}
export function RootDrop({
  id,
  busy,
  onNewTab,
  onNewFolder,
  dragging,
}: {
  id: string;
  busy: boolean;
  onNewTab: () => void;
  onNewFolder: () => void;
  dragging: boolean;
}) {
  const drop = useDroppable({ id: `inside:${id}` });
  const { active: pointerActive } = useDndContext();
  const active = pointerActive || dragging;
  return (
    <div
      ref={drop.setNodeRef}
      data-root-drop={id}
      className={cn('root-drop', active && 'root-drop-active', drop.isOver && 'drop-in')}
    >
      {active ? (
        t('Move to workspace root')
      ) : (
        <div className="flex h-full w-full items-stretch justify-center gap-2">
          <Button
            variant="ghost"
            size="xs"
            className="h-full justify-center gap-1.5 px-3 text-[11px] text-muted-foreground hover:text-foreground"
            disabled={busy}
            onClick={onNewTab}
          >
            <Plus className="size-3.5" />
            {t('New tab')}
          </Button>
          <span aria-hidden className="my-1.5 w-px bg-border" />
          <Button
            variant="ghost"
            size="xs"
            className="h-full justify-center gap-1.5 px-3 text-[11px] text-muted-foreground hover:text-foreground"
            disabled={busy}
            onClick={onNewFolder}
          >
            <FolderPlus className="size-3.5" />
            {t('New folder')}
          </Button>
        </div>
      )}
    </div>
  );
}
