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
  Archive,
  Play,
  ChevronRight,
  Clock3,
  FileText,
  Folder,
  Home,
  Layers3,
  Lock,
  Moon,
  Plus,
  X,
} from 'lucide-react';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger, PopoverAnchor } from './ui/popover';
import { cn } from '../lib/utils';
import { Ticker, m, useIsPresent } from './motion';
import { COLOR_HEX as colors, type TreeNode } from '../core/model';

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
  depth: number;
  live: boolean;
  windowId?: number;
  selected: boolean;
  detailsOpen: boolean;
  onSelect: () => void;
  onDetails: (open: boolean) => void;
  onOpen: () => void;
  onClose: () => void;
  onSaveClose: () => void;
  onOpenTree: () => void;
  liveCount: number;
  onToggle: () => void;
  searching: boolean;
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
  /** Live in a window other than the main one; the mark moves it back. */
  onMoveBack?: () => void;
  /** Chrome unloaded this open tab; it reloads when you switch to it. */
  sleeping?: boolean;
  /** Present when the tab, or some tab in the folder, can be put to sleep. */
  onSleep?: () => void;
};
export function TabFavicon({
  node,
  className,
  size = 32,
}: {
  node: TreeNode;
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
export function Row({
  tabIndex,
  onNavigate,
  guide,
  view = 'main',
  context = false,
  node: n,
  depth,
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
  liveCount,
  onToggle,
  searching,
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
  onMoveBack,
  sleeping,
  onSleep,
}: RowProps) {
  const rowElement = useRef<HTMLDivElement>(null);
  // A row on its way out (pinned, moved away) hands its menu over to wherever the item went.
  const present = useIsPresent();
  const keyboardMenu = useRef(false);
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
      className="rounded outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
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
              n.type === 'folder' && (n.expanded || searching) && 'open-folder',
              (selected || checked) && 'selected',
              activeTab && 'bg-primary/10',
              inside.isOver && 'drop-in',
              drag.isDragging && 'dragging',
            )}
            style={{ paddingLeft: rowIndent(depth) }}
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
                if (n.type === 'tab') onOpen();
                else onToggle();
              }
            }}
          >
            <TreeLines guide={guide} />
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
              <input
                type="checkbox"
                aria-label={t('Select {0}', [n.title])}
                checked={checked}
                onChange={onCheck}
                className="mx-1 size-3 accent-primary"
                tabIndex={tabIndex}
              />
            )}
            {/* The whole row drags with the pointer; this stays only for keyboard dragging. */}
            <button
              className="drag-handle sr-only"
              ref={drag.setActivatorNodeRef}
              {...drag.attributes}
              onKeyDown={(event) => drag.listeners?.onKeyDown?.(event)}
              aria-label={t('Drag {0}', [n.title])}
              tabIndex={tabIndex}
            />
            {n.type === 'folder' ? (
              <button
                className="flex h-4 w-3 shrink-0 items-center justify-center text-muted-foreground"
                aria-label={n.expanded ? t('Collapse folder') : t('Expand folder')}
                onClick={onToggle}
                tabIndex={tabIndex}
              >
                <ChevronRight
                  className={cn(
                    'size-3 transition-transform duration-200',
                    (n.expanded || searching) && 'rotate-90',
                  )}
                />
              </button>
            ) : (
              <span
                className="relative flex size-4 shrink-0 items-center justify-center"
                title={
                  live
                    ? sleeping
                      ? t('Sleeping · window {0} · reloads when opened', [windowId])
                      : t('Live · window {0}', [windowId])
                    : n.pending
                      ? t('Pending closure')
                      : t('Saved')
                }
              >
                <TabFavicon
                  node={!live && n.home ? { ...n, url: n.home.url } : n}
                  className={sleeping ? 'opacity-40 grayscale' : undefined}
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
            )}
            <button
              className="row-title"
              onClick={() => {
                onSelect();
                onDetails(false);
                if (n.type === 'tab') onOpen();
                else onToggle();
              }}
              title={(!live && n.home ? n.home.url : n.url) || n.title}
              tabIndex={tabIndex}
            >
              {n.type === 'folder' && (
                <span className="flex size-4 shrink-0 items-center justify-center">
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
                    <Folder
                      className="size-3.5 shrink-0"
                      style={{ color: colors[n.color], fill: colors[n.color], fillOpacity: 0.25 }}
                    />
                  )}
                </span>
              )}
              <span className={cn('truncate', sleeping && 'text-muted-foreground')}>{n.title}</span>
            </button>
            {n.status && (
              <PopoverTrigger asChild>
                <button
                  className="flex max-w-20 shrink-0 items-center gap-1 rounded border px-1 text-[9px] text-foreground"
                  style={{
                    backgroundColor: statusTint ? `${statusTint}20` : undefined,
                    borderColor: statusTint ? `${statusTint}50` : undefined,
                  }}
                  title={n.status}
                  aria-label={t('Change status for {0}', [n.title])}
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
            )}
            {onMoveBack && (
              <button
                className="flex size-4 shrink-0 items-center justify-center rounded text-warning/80 hover:text-primary"
                aria-label={t('Move back to main window {0}', [n.title])}
                title={t('Open in another window · click to move back to the main window')}
                onClick={onMoveBack}
                tabIndex={tabIndex}
              >
                <AppWindow className="size-3" />
              </button>
            )}
            {n.favorite && (
              <span className="text-[10px] text-warning" title={t('Favorite')}>
                ★
              </span>
            )}
            {n.nativeEnabled && (
              <Layers3
                className="size-3 shrink-0 text-primary/60"
                aria-label={t('Mapped Chrome group')}
              />
            )}
            {n.pending && (
              <Clock3 className="size-3 shrink-0 text-warning" aria-label={t('Pending closure')} />
            )}
            {n.type === 'folder' && (
              <span className="min-w-3 text-right text-[10px] tabular-nums text-muted-foreground/70">
                <Ticker value={count} />
              </span>
            )}
            {onSleep && (
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-5 shrink-0 text-muted-foreground/70 opacity-0 group-hover:opacity-100 hover:text-primary focus-visible:opacity-100"
                aria-label={`${t(n.type === 'tab' ? 'Sleep' : 'Sleep all tabs')} ${n.title}`}
                title={
                  n.type === 'tab'
                    ? t('Sleep · free memory, keep the tab open')
                    : t('Sleep all open tabs · free memory, keep them open')
                }
                onClick={onSleep}
                tabIndex={tabIndex}
              >
                <Moon className="size-3" />
              </Button>
            )}
            {n.type === 'tab' && live && n.keepOpen && (
              <span
                className="flex size-5 shrink-0 items-center justify-center text-muted-foreground/70"
                role="img"
                aria-label={t('Kept open {0}', [n.title])}
                title={t('Kept open · close actions skip this tab. Turn off in its menu.')}
              >
                <Lock className="size-3" />
              </span>
            )}
            {((n.type === 'tab' && live && !n.keepOpen) || (n.type === 'folder' && count > 0)) && (
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-5 shrink-0 text-muted-foreground/70 hover:text-primary"
                aria-label={`${t(n.type === 'tab' ? 'Save and close' : liveCount > 0 ? 'Save and close group' : 'Open group')} ${n.title}`}
                title={
                  n.type === 'tab'
                    ? t('Save & close · keep in extension')
                    : liveCount > 0
                      ? t('Save & close all {0} open tabs · keep group', [liveCount])
                      : t('Open all {0} saved tabs', [count])
                }
                onClick={n.type === 'tab' || liveCount > 0 ? onSaveClose : onOpenTree}
                tabIndex={tabIndex}
              >
                {n.type === 'folder' && liveCount === 0 ? (
                  <Play className="size-3" />
                ) : (
                  <Archive className="size-3" />
                )}
              </Button>
            )}
            {n.type === 'tab' && !(live && n.keepOpen) && (
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-5 shrink-0 text-muted-foreground/70"
                aria-label={`${t(n.home ? (live ? 'Close saved tab' : 'Remove saved place') : live ? 'Close and remove' : 'Remove')} ${n.title}`}
                title={
                  n.home
                    ? live
                      ? t('Close · saved home stays')
                      : t('Remove saved place')
                    : t('Close and remove tab')
                }
                onClick={onClose}
                tabIndex={tabIndex}
              >
                <X className="size-3" />
              </Button>
            )}
            {n.home && (
              <button
                aria-label={t('Return home {0}', [n.title])}
                title={
                  live && n.url !== n.home.url
                    ? t('Away from home · return to saved address')
                    : t('Saved home')
                }
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                  live && n.url !== n.home.url ? 'text-warning' : 'text-primary/80',
                )}
                onClick={onHome}
                tabIndex={tabIndex}
              >
                <Home className="size-3.5" />
              </button>
            )}
          </div>
        </PopoverAnchor>
        {present && (
          <PopoverContent
            onCloseAutoFocus={(e) => {
              if (keyboardMenu.current) {
                e.preventDefault();
                rowElement.current?.focus({ preventScroll: true });
                keyboardMenu.current = false;
              }
            }}
            align="end"
            sideOffset={3}
            collisionPadding={8}
            className="w-64 overflow-y-auto p-3"
            style={{ maxHeight: 'min(460px, var(--radix-popover-content-available-height))' }}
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
  dragging,
}: {
  id: string;
  busy: boolean;
  onNewTab: () => void;
  dragging: boolean;
}) {
  const drop = useDroppable({ id: `inside:${id}` });
  const { active: pointerActive } = useDndContext();
  const active = pointerActive || dragging;
  return (
    <div
      ref={drop.setNodeRef}
      data-root-drop={id}
      className={cn('root-drop', !active && 'border-solid', drop.isOver && 'drop-in')}
    >
      {active ? (
        t('Move to workspace root')
      ) : (
        <Button
          variant="ghost"
          size="xs"
          className="h-full w-full justify-center gap-1 text-[10px]"
          aria-label={t('New tab')}
          disabled={busy}
          onClick={onNewTab}
        >
          <Plus className="size-3" />
          {t('New tab')}
        </Button>
      )}
    </div>
  );
}
