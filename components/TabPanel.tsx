import { TreeLines, treeGuides, type Guide } from './TreeLines';
import { treeCollision } from '../lib/tree-drop';
import { folderSections, isArchived, type FolderRow } from '../core/folder-archive';
import { PinGrid, PinGridSettings, PinTileSettings } from './PinGrid';
import { pinLayout, type Tile } from '../core/pin-grid';
import { FolderStatusPicker } from './StatusSettings';
import { ActivityTracker } from './ActivityTracker';
import { useTheme, isDarkTheme } from '../lib/theme';
import { GeneralSettings } from './GeneralSettings';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  DndContext,
  pointerWithin,
  closestCenter,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  Archive,
  Play,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  FileText,
  Folder,
  FolderPlus,
  GripVertical,
  Home,
  Layers3,
  Link2,
  Moon,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Sun,
  X,
} from 'lucide-react';
import { AITools } from './AITools';
import { UnifiedSearch } from './UnifiedSearch';
import { ItemExtras, Library } from './ItemExtras';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Popover, PopoverContent, PopoverTrigger, PopoverAnchor } from './ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Separator } from './ui/separator';
import { Switch } from './ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';
import { cn } from '../lib/utils';
import {
  COLOR_HEX as colors,
  statusColor as getStatusColor,
  pinnedNodes,
  children,
  ancestors,
  workspace,
  getNode,
  INBOX,
  subtree,
  type Color,
  type State,
  type TreeNode,
} from '../core/model';
import type { Command } from '../core/engine';
import { BUILD_VERSION, PROTOCOL_VERSION } from '../shared/protocol';

let connection: Promise<void> | undefined;
async function verifyBackground(): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const result = await Promise.race([
    chrome.runtime
      .sendMessage({ channel: 'nested-tabs', command: { type: 'handshake' } })
      .catch(() => undefined),
    new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), 4000);
    }),
  ]).finally(() => clearTimeout(timer));
  if (
    result?.ok &&
    result.value?.version === BUILD_VERSION &&
    result.value?.protocol === PROTOCOL_VERSION
  )
    return;
  const stored = await chrome.storage.local.get('backgroundUpgrade');
  const prior = stored.backgroundUpgrade as { version?: string; time?: number } | undefined;
  if (prior?.version !== BUILD_VERSION || Date.now() - (prior.time ?? 0) > 60000) {
    await chrome.storage.local.set({
      backgroundUpgrade: { version: BUILD_VERSION, time: Date.now() },
    });
    chrome.runtime.reload();
    throw new Error('Updating the background service. Reopen Nested Tabs from its toolbar icon.');
  }
  throw new Error(
    'The panel and background versions do not match. Reload Nested Tab Manager in chrome://extensions, then reopen the panel.',
  );
}

async function request(command: Command): Promise<State | string> {
  connection ??= verifyBackground().catch((error) => {
    connection = undefined;
    throw error;
  });
  await connection;
  const response = await chrome.runtime.sendMessage({ channel: 'nested-tabs', command });
  if (!response?.ok)
    throw new Error(
      response?.error || 'Background service unavailable. Reload the extension and try again.',
    );
  return response.value;
}
class RowPointerSensor extends PointerSensor {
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
          target.closest('input,select,textarea,a,[role=switch]')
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
type Form = {
  kind: 'workspace' | 'folder' | 'tab' | 'edit';
  parentId?: string;
  id?: string;
  title: string;
  url: string;
};
function IconButton({
  label,
  children,
  onClick,
  disabled,
  className,
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          className={cn('text-muted-foreground', className)}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="px-2 py-1 text-[10px]">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
function CompactSelect({
  label,
  value,
  onChange,
  items,
  disabled,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  items: { id: string; label: string }[];
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger aria-label={label} className={cn('compact-select min-w-0', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="end" className="max-h-60 min-w-36">
        <div className="max-w-64">
          {items.map((item) => (
            <SelectItem
              key={item.id}
              value={item.id}
              data-value={item.id}
              className="min-h-7 py-1 text-xs"
            >
              <span className="truncate">{item.label}</span>
            </SelectItem>
          ))}
        </div>
      </SelectContent>
    </Select>
  );
}
type RowProps = {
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
};
function TabFavicon({ node, className }: { node: TreeNode; className?: string }) {
  const [failed, setFailed] = useState(false);
  const icon = new URL(chrome.runtime.getURL('/_favicon/'));
  icon.searchParams.set('pageUrl', node.url ?? 'about:blank');
  icon.searchParams.set('size', '32');
  useEffect(() => setFailed(false), [node.url]);
  return failed ? (
    <FileText aria-hidden="true" className={cn('size-3.5 text-muted-foreground/70', className)} />
  ) : (
    <img
      draggable={false}
      src={icon.href}
      alt=""
      className={cn('size-3.5 shrink-0 rounded-sm', className)}
      onError={() => setFailed(true)}
    />
  );
}
function Row({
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
}: RowProps) {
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
            onPointerDown={(event) => drag.listeners?.onPointerDown?.(event)}
            className={cn(
              'tree-row group select-none',
              context && 'text-muted-foreground',
              (selected || checked) && 'selected',
              activeTab && 'bg-primary/10 border-l-2 border-primary',
              inside.isOver && 'drop-in',
              drag.isDragging && 'dragging',
            )}
            style={{ paddingLeft: 4 + Math.min(depth, 6) * 12 }}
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
            {before.isOver && (
              <span
                data-drop-indicator="before"
                className="pointer-events-none absolute -top-px right-0 left-0 z-20 h-0.5 rounded bg-primary"
              />
            )}
            {after.isOver && (
              <span
                data-drop-indicator="after"
                className="pointer-events-none absolute -bottom-px right-0 left-0 z-20 h-0.5 rounded bg-primary"
              />
            )}
            {multi && (
              <input
                type="checkbox"
                aria-label={`Select ${n.title}`}
                checked={checked}
                onChange={onCheck}
                className="mx-1 size-3 accent-emerald-500"
              />
            )}
            <button
              className="drag-handle flex h-5 w-3 shrink-0 touch-none items-center text-muted-foreground/30 opacity-0 outline-none group-hover:opacity-100 focus-visible:opacity-100"
              ref={drag.setActivatorNodeRef}
              {...drag.attributes}
              onKeyDown={(event) => drag.listeners?.onKeyDown?.(event)}
              aria-label={`Drag ${n.title}`}
            >
              <GripVertical className="size-3" />
            </button>
            {n.type === 'folder' ? (
              <button
                className="flex size-4 shrink-0 items-center text-muted-foreground"
                aria-label={n.expanded ? 'Collapse folder' : 'Expand folder'}
                onClick={onToggle}
              >
                {n.expanded || searching ? (
                  <ChevronDown className="size-3" />
                ) : (
                  <ChevronRight className="size-3" />
                )}
              </button>
            ) : (
              <span
                className="relative flex size-4 shrink-0 items-center justify-center"
                title={live ? `Live · window ${windowId}` : n.pending ? 'Pending closure' : 'Saved'}
              >
                <TabFavicon node={!live && n.home ? { ...n, url: n.home.url } : n} />
                {live && (
                  <span className="absolute -right-0.5 -bottom-0.5 size-1.5 rounded-full border border-background bg-emerald-500" />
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
            >
              {n.type === 'folder' && (
                <span className="flex size-3.5 shrink-0 items-center justify-center">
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
              <span className="truncate">{n.title}</span>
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
                  aria-label={`Change status for ${n.title}`}
                  onClick={onSelect}
                >
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: statusTint }}
                  />
                  <span className="truncate">{n.status}</span>
                </button>
              </PopoverTrigger>
            )}
            {n.favorite && (
              <span className="text-[10px] text-amber-400" title="Favorite">
                ★
              </span>
            )}
            {n.nativeEnabled && (
              <Layers3
                className="size-3 shrink-0 text-primary/60"
                aria-label="Mapped Chrome group"
              />
            )}
            {n.pending && (
              <Clock3 className="size-3 shrink-0 text-amber-500" aria-label="Pending closure" />
            )}
            {n.type === 'folder' && (
              <span className="min-w-3 text-right text-[10px] tabular-nums text-muted-foreground/70">
                {count}
              </span>
            )}
            {((n.type === 'tab' && live) || (n.type === 'folder' && count > 0)) && (
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-5 shrink-0 text-muted-foreground/70 hover:text-primary"
                aria-label={`${n.type === 'tab' ? 'Save and close' : liveCount > 0 ? 'Save and close group' : 'Open group'} ${n.title}`}
                title={
                  n.type === 'tab'
                    ? 'Save & close · keep in extension'
                    : liveCount > 0
                      ? `Save & close all ${liveCount} open tabs · keep group`
                      : `Open all ${count} saved tabs`
                }
                onClick={n.type === 'tab' || liveCount > 0 ? onSaveClose : onOpenTree}
              >
                {n.type === 'folder' && liveCount === 0 ? (
                  <Play className="size-3" />
                ) : (
                  <Archive className="size-3" />
                )}
              </Button>
            )}
            {n.type === 'tab' && (
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-5 shrink-0 text-muted-foreground/70"
                aria-label={`${n.home ? (live ? 'Close saved tab' : 'Remove saved place') : live ? 'Close and remove' : 'Remove'} ${n.title}`}
                title={
                  n.home
                    ? live
                      ? 'Close · saved home stays'
                      : 'Remove saved place'
                    : 'Close and remove tab'
                }
                onClick={onClose}
              >
                <X className="size-3" />
              </Button>
            )}
            {n.home && (
              <button
                aria-label={`Return home ${n.title}`}
                title={
                  live && n.url !== n.home.url
                    ? 'Away from home · return to saved address'
                    : 'Saved home'
                }
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                  live && n.url !== n.home.url ? 'text-amber-400' : 'text-primary/80',
                )}
                onClick={onHome}
              >
                <Home className="size-3.5" />
              </button>
            )}
          </div>
        </PopoverAnchor>
        <PopoverContent
          align="end"
          sideOffset={3}
          collisionPadding={8}
          className="w-64 overflow-y-auto p-3"
          style={{ maxHeight: 'min(460px, var(--radix-popover-content-available-height))' }}
        >
          {details}
        </PopoverContent>
      </Popover>
    </div>
  );
}
function RootDrop({ id }: { id: string }) {
  const drop = useDroppable({ id: `inside:${id}` });
  return (
    <div ref={drop.setNodeRef} className={cn('root-drop', drop.isOver && 'drop-in')}>
      Drop here for workspace root
    </div>
  );
}

function PinnedTab({
  node,
  tile,
  windowId,
  activeTab,
  live,
  open,
  onDetails,
  onOpen,
  onDuplicate,
  details,
  selection,
}: {
  node: TreeNode;
  tile: Tile;
  selection?: ReactNode;
  onDuplicate: () => void;
  windowId?: number;
  activeTab: boolean;
  live: boolean;
  open: boolean;
  onDetails: (open: boolean) => void;
  onOpen: () => void;
  details: ReactNode;
}) {
  const drag = useDraggable({ id: node.id });
  return (
    <Popover open={open} onOpenChange={onDetails}>
      <div
        className={cn(
          'group relative z-10 min-h-0 min-w-0 rounded-lg',
          drag.isDragging && 'opacity-30',
        )}
        style={{
          gridColumn: `${tile.x + 1} / span ${tile.w}`,
          gridRow: `${tile.y + 1} / span ${tile.h}`,
        }}
        data-pinned-node-id={node.id}
        ref={(element) => {
          drag.setNodeRef(element);
        }}
        onPointerDown={(event) => drag.listeners?.onPointerDown?.(event)}
        onMouseDown={(e) => {
          if (e.button === 1) e.preventDefault();
        }}
        onAuxClick={(e) => {
          if (e.button === 1) {
            e.preventDefault();
            onDuplicate();
          }
        }}
      >
        {selection}
        <PopoverAnchor asChild>
          <Button
            data-drag-surface
            ref={drag.setActivatorNodeRef}
            {...drag.attributes}
            onKeyDown={(event) => drag.listeners?.onKeyDown?.(event)}
            variant="outline"
            className={cn(
              'relative flex size-full min-h-0 min-w-0 flex-col gap-1 overflow-hidden cursor-grab rounded-lg border-border/80 bg-muted/40 p-0 shadow-none hover:border-primary/40 hover:bg-accent active:cursor-grabbing',
              activeTab && 'border-primary bg-accent ring-1 ring-primary/50',
            )}
            aria-current={activeTab ? 'page' : undefined}
            aria-label={`${live ? 'Switch to pinned' : 'Open saved pinned'} ${node.title}`}
            title={`${node.title}\n${live ? `Pinned · window ${windowId}` : 'Saved pinned · click to reopen'}\n${(!live && node.home ? node.home.url : node.url) ?? ''}`}
            onClick={() => {
              if (!drag.isDragging) onOpen();
            }}
            onKeyDownCapture={(e) => {
              if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                e.preventDefault();
                onDetails(true);
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              onDetails(true);
            }}
          >
            {node.icon ? (
              node.icon.startsWith('data:') ? (
                <img
                  alt=""
                  src={node.icon}
                  draggable={false}
                  className={cn(
                    'pointer-events-none object-contain',
                    tile.w > 1 && tile.h > 1
                      ? 'size-10 max-h-[60%] max-w-[75%]'
                      : 'size-5 max-h-[75%] max-w-[75%]',
                  )}
                />
              ) : (
                <span className={tile.w > 1 && tile.h > 1 ? 'text-3xl' : 'text-lg'}>
                  {node.icon}
                </span>
              )
            ) : (
              <TabFavicon
                node={!live && node.home ? { ...node, url: node.home.url } : node}
                className={tile.w > 1 && tile.h > 1 ? 'size-8' : 'size-4'}
              />
            )}
            {tile.w > 1 && tile.h > 1 && (
              <span className="w-full truncate px-1 text-[10px] font-medium">
                {node.customTitle ?? node.title}
              </span>
            )}
            {!live && (
              <span
                className="absolute bottom-1 left-1 size-1 rounded-full bg-muted-foreground/70"
                aria-label="Saved pinned tab"
              />
            )}
          </Button>
        </PopoverAnchor>
      </div>
      <PopoverContent
        align="start"
        collisionPadding={8}
        className="w-64 max-h-[75vh] overflow-y-auto p-3"
      >
        {details}
      </PopoverContent>
    </Popover>
  );
}

export default function TabPanel() {
  const [theme, setTheme] = useTheme();
  const [archiveExpanded, setArchiveExpanded] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('nested-archive-expanded') ?? '{}');
    } catch {
      return {};
    }
  });
  useEffect(() => {
    localStorage.setItem('nested-archive-expanded', JSON.stringify(archiveExpanded));
  }, [archiveExpanded]);
  const [panelView, setPanelView] = useState<'tabs' | 'tracker'>('tabs');
  const [state, setState] = useState<State>();
  const [active, setActive] = useState(() => localStorage.getItem('nested-workspace') || INBOX);
  const [multi, setMulti] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [bulkTarget, setBulkTarget] = useState(INBOX);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [dragPin, setDragPin] = useState<string>();
  const [statusRequest, setStatusRequest] = useState(0);
  const focusToken = useRef(localStorage.getItem('nested-focus-token') ?? '');
  useEffect(() => {
    localStorage.setItem('nested-workspace', active);
    setChecked(new Set());
  }, [active]);
  useEffect(() => {
    const f = state?.focusRequest;
    if (!state || !f || focusToken.current === f.token || !state.nodes.some((n) => n.id === f.id))
      return;
    focusToken.current = f.token;
    localStorage.setItem('nested-focus-token', f.token);
    setActive(workspace(state, f.id).id);
    setSelected(f.id);
    if (isArchived(state, f.id))
      setArchiveExpanded((old) => ({
        ...old,
        [workspace(state, f.id).id]: true,
        ...Object.fromEntries(
          ancestors(state, f.id)
            .filter((n) => n.type === 'folder')
            .map((n) => [`path:${n.id}`, true]),
        ),
        ...Object.fromEntries(
          ancestors(state, f.id)
            .filter((n) => n.type === 'folder' && n.archived && n.parentId)
            .map((n) => [n.parentId!, true]),
        ),
      }));
    const timer = setTimeout(() => {
      const element = [
        ...document.querySelectorAll<HTMLElement>('[data-node-id], [data-pinned-node-id]'),
      ].find((el) => el.dataset.nodeId === f.id || el.dataset.pinnedNodeId === f.id);
      element?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }, 100);
    return () => clearTimeout(timer);
  }, [state?.focusRequest?.token]);
  const [selected, setSelected] = useState<string>();
  const [detailsId, setDetailsId] = useState<string>();
  const [detailsView, setDetailsView] = useState('main');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Form>();
  const [deleteId, setDeleteId] = useState<string>();
  const [pendingOpen, setPendingOpen] = useState(false);
  const actionQueue = useRef<Promise<unknown>>(Promise.resolve());
  const pendingActions = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const refresh = useCallback(async () => {
    try {
      const value = (await request({ type: 'read' })) as State;
      setState(value);
      if (value.error) setError(value.error);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => {
    void refresh();
    const listener = (m: { type?: string }) => {
      if (m.type === 'stateChanged') void refresh();
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [refresh]);
  const lastLocated = useRef('');
  const lastFocusedWindow = useRef<number | undefined>(undefined);
  const locateGeneration = useRef(0);
  const [focusedWindowId, setFocusedWindowId] = useState<number>();
  const locateActive = useCallback(async (force = false, windowHint?: number) => {
    const generation = ++locateGeneration.current;
    const preferred = windowHint ?? lastFocusedWindow.current;
    const window =
      preferred === undefined
        ? await chrome.windows.getLastFocused({ windowTypes: ['normal'] })
        : await chrome.windows
            .get(preferred)
            .catch(() => chrome.windows.getLastFocused({ windowTypes: ['normal'] }));
    if (!window.focused || window.incognito || window.type !== 'normal' || window.id === undefined)
      return;
    lastFocusedWindow.current = window.id;
    setFocusedWindowId(window.id);
    const [tab] = await chrome.tabs.query({ active: true, windowId: window.id });
    if (!tab?.id || tab.incognito || (tab.url ?? '').startsWith(chrome.runtime.getURL('/'))) return;
    const key = `${window.id}:${tab.id}`;
    if (!force && lastLocated.current === key) return;
    const fresh = (await request({ type: 'read' })) as State;
    if (generation !== locateGeneration.current) return;
    const binding = fresh.bindings.find((b) => b.tabId === tab.id);
    if (!binding) return;
    const revealed = await request({ type: 'reveal', id: binding.nodeId });
    if (generation !== locateGeneration.current) return;
    lastLocated.current = key;
    if (typeof revealed !== 'string') setState(revealed);
  }, []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = (force = false, windowHint?: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => void locateActive(force, windowHint).catch(() => {}), 80);
    };
    const activated = (info: { windowId: number }) => schedule(false, info.windowId);
    const focused = (id: number) => {
      if (id !== chrome.windows.WINDOW_ID_NONE) schedule(true, id);
    };
    const visible = () => {
      if (document.visibilityState === 'visible') schedule(true);
    };
    chrome.tabs.onActivated.addListener(activated);
    chrome.windows.onFocusChanged.addListener(focused);
    document.addEventListener('visibilitychange', visible);
    schedule(true);
    return () => {
      clearTimeout(timer);
      locateGeneration.current++;
      chrome.tabs.onActivated.removeListener(activated);
      chrome.windows.onFocusChanged.removeListener(focused);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [locateActive]);
  const run = async (command: Command) => {
    pendingActions.current++;
    setBusy(true);
    const task = actionQueue.current.then(async () => {
      setError('');
      try {
        const value = await request(command);
        if (typeof value !== 'string') setState(value);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        await refresh();
        return false;
      } finally {
        pendingActions.current--;
        setBusy(pendingActions.current > 0);
      }
    });
    actionQueue.current = task.catch(() => undefined);
    return task;
  };
  const sensors = useSensors(
    useSensor(RowPointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );
  if (!state)
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-5">
        <Layers3 className="size-7 text-primary" />
        <h1 className="text-sm font-semibold">Nested Tabs</h1>
        <p role="status" className="text-center text-xs text-muted-foreground">
          {error || 'Finding your tabs…'}
        </p>
        <Button variant="outline" size="xs" onClick={() => void refresh()}>
          Try again
        </Button>
      </main>
    );
  const current =
    state.nodes.find((n) => n.id === active && n.type === 'workspace') ?? getNode(state, INBOX);
  const chosen = state.nodes.find((n) => n.id === selected);
  const destination =
    chosen && chosen.type !== 'tab' ? chosen.id : (chosen?.parentId ?? current.id);
  const scope = subtree(state, current.id);
  const bindings = new Map(state.bindings.map((b) => [b.nodeId, b]));
  const pending = state.nodes.filter((n) => n.pending);
  const liveCount = scope.filter((n) => bindings.has(n.id)).length;
  const savedCount = scope.filter(
    (n) => n.type === 'tab' && !n.pending && !bindings.has(n.id),
  ).length;
  const scopeIds = new Set(scope.map((n) => n.id));
  const pinned = pinnedNodes(state).filter((n) => scopeIds.has(n.id) && !isArchived(state, n.id));
  const gridLayout = pinLayout(state, current.id);
  const folderLists = folderSections(state, current.id, archiveExpanded);
  const normalGuides = treeGuides(folderLists.guides);
  const globalGuides = treeGuides(
    folderLists.archived.map((r) => ({ id: `global:${r.n.id}`, depth: r.depth })),
  );
  const rows = [
    ...folderLists.normal,
    ...(archiveExpanded[current.id] ? folderLists.archived : []),
  ].filter(
    (item, index, all) =>
      !item.context && all.findIndex((other) => other.n.id === item.n.id) === index,
  );
  const newItem = (kind: Form['kind']) => {
    setDetailsId(undefined);
    setForm({ kind, parentId: destination, title: '', url: '' });
  };
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || busy) return;
    const target = String(e.over.id);
    const id = String(e.active.data.current?.nodeId ?? e.active.id);
    const targetId = String(e.over.data.current?.nodeId ?? target.slice(target.indexOf(':') + 1));
    if (target.startsWith('pin-cell:')) {
      const tile = gridLayout.tiles.get(id);
      if (tile) {
        const [x, y] = target.slice(9).split(':').map(Number);
        void run({
          type: 'pinTile',
          id,
          tile: { ...tile, x: Math.min(x!, gridLayout.columns - tile.w), y: y! },
        });
      }
      return;
    }
    if (target.startsWith('inside:')) {
      if (id === targetId) return;
      if (multi && checked.has(id))
        void run({ type: 'bulk', ids: [...checked], action: 'move', parentId: targetId });
      else void run({ type: 'move', id, parentId: targetId });
    } else if (target.startsWith('before:') || target.startsWith('after:')) {
      const destination = getNode(state, targetId);
      if (!destination.parentId || id === targetId) return;
      const moving = multi && checked.has(id) ? new Set(checked) : new Set([id]);
      if (moving.has(destination.id)) return;
      const siblings = children(state, destination.parentId),
        index = siblings.findIndex((n) => n.id === targetId);
      const beforeId = target.startsWith('before:')
        ? targetId
        : siblings.slice(index + 1).find((n) => !moving.has(n.id))?.id;
      if (moving.size > 1)
        void run({
          type: 'bulk',
          ids: [...moving],
          action: 'move',
          parentId: destination.parentId,
          beforeId,
        });
      else void run({ type: 'move', id, parentId: destination.parentId, beforeId });
    }
  };
  const exportFile = async () => {
    try {
      const text = (await request({ type: 'export' })) as string;
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `nested-tabs-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(String(e));
    }
  };
  const errorMessage = error && (
    <div
      role="alert"
      className="flex items-start justify-between gap-2 rounded-md bg-destructive/5 px-2 py-1.5 text-[11px] text-destructive"
    >
      <span className="min-w-0 break-words">{error}</span>
      <button aria-label="Dismiss error" onClick={() => setError('')}>
        <X className="size-3" />
      </button>
    </div>
  );
  const details = (n: TreeNode) => {
    const live = bindings.get(n.id);
    const excluded = new Set(subtree(state, n.id).map((a) => a.id));
    return (
      <section aria-label="Selected item" className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-xs font-semibold">{n.title}</h2>
            <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
              {n.type === 'tab'
                ? n.url
                : n.type === 'workspace'
                  ? 'Workspace · all windows'
                  : 'Folder settings'}
            </p>
          </div>
          <Button
            size="icon-xs"
            variant="ghost"
            className="size-4 text-muted-foreground"
            aria-label="Close item details"
            onClick={() => setDetailsId(undefined)}
          >
            <X className="size-3" />
          </Button>
        </div>
        {n.type !== 'tab' && (
          <FolderStatusPicker
            node={n}
            state={state}
            run={run}
            onManage={() => {
              setDetailsId(undefined);
              setStatusRequest((value) => value + 1);
            }}
          />
        )}
        <div className="flex flex-wrap gap-1">
          {n.type === 'tab' ? (
            <>
              <Button
                size="xs"
                variant="secondary"
                disabled={busy}
                onClick={() => void run({ type: 'open', id: n.id })}
              >
                {live ? 'Switch to tab ↗' : 'Open link ↗'}
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run({ type: 'pin', id: n.id, pinned: !(live?.pinned ?? n.home?.pinned) })
                }
              >
                <Pin className="size-3" />
                {(live?.pinned ?? n.home?.pinned) ? 'Unpin' : 'Pin'}
              </Button>
              {live ? (
                <>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void run({ type: 'saveClose', id: n.id })}
                  >
                    Save & close
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void run({ type: 'close', id: n.id })}
                  >
                    Close
                  </Button>
                </>
              ) : (
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void run({ type: n.home ? 'forgetPlace' : 'remove', id: n.id })}
                >
                  Remove
                </Button>
              )}
            </>
          ) : (
            <>
              <Button
                size="xs"
                variant="outline"
                onClick={() => {
                  setDetailsId(undefined);
                  setForm({ kind: 'edit', id: n.id, title: n.title, url: '' });
                }}
              >
                Rename
              </Button>
              <Button
                size="xs"
                variant="ghost"
                onClick={() => {
                  setSelected(n.id);
                  setDetailsId(undefined);
                  setForm({ kind: 'folder', parentId: n.id, title: '', url: '' });
                }}
              >
                <FolderPlus />
                Folder
              </Button>
              {n.type === 'folder' && (
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={busy}
                  onClick={async () => {
                    if (await run({ type: 'edit', id: n.id, archived: !n.archived }))
                      setDetailsId(undefined);
                  }}
                >
                  <Archive className="size-3" />
                  {n.archived ? 'Restore folder' : 'Archive folder'}
                </Button>
              )}
              {n.id !== INBOX && (
                <Button
                  size="xs"
                  variant="ghost"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    setDetailsId(undefined);
                    setDeleteId(n.id);
                  }}
                >
                  Delete
                </Button>
              )}
            </>
          )}
        </div>
        <Separator />
        {n.type !== 'workspace' && (
          <div className="flex items-center justify-between gap-2">
            <span className="shrink-0 text-[11px] text-muted-foreground">Move to</span>
            <CompactSelect
              label="Move selected item to"
              value={n.parentId ?? INBOX}
              className="max-w-40"
              disabled={busy}
              onChange={(parentId) => void run({ type: 'move', id: n.id, parentId })}
              items={state.nodes
                .filter((a) => a.type !== 'tab' && !excluded.has(a.id))
                .map((a) => ({
                  id: a.id,
                  label: `${a.type === 'workspace' ? '◈' : '↳'} ${a.title}`,
                }))}
            />
          </div>
        )}
        {n.type === 'folder' && (
          <>
            <div className="flex items-center justify-between">
              <label htmlFor={`native-${n.id}`} className="text-[11px]">
                Chrome groups
              </label>
              <Switch
                id={`native-${n.id}`}
                size="sm"
                disabled={busy}
                checked={n.nativeEnabled}
                onCheckedChange={(enabled) => void run({ type: 'native', id: n.id, enabled })}
              />
            </div>
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              Direct live tabs. One group per window.
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">Color</span>
              <CompactSelect
                label="Folder color"
                value={n.color}
                disabled={busy}
                onChange={(color) => void run({ type: 'edit', id: n.id, color: color as Color })}
                items={Object.keys(colors).map((color) => ({ id: color, label: color }))}
              />
            </div>
          </>
        )}
        {n.type === 'workspace' && (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">On close</span>
              <CompactSelect
                label="When a tab closes"
                value={n.closePolicy}
                disabled={busy}
                onChange={(closePolicy) =>
                  void run({
                    type: 'edit',
                    id: n.id,
                    closePolicy: closePolicy as 'ask' | 'save' | 'remove',
                  })
                }
                items={[
                  { id: 'ask', label: 'Ask every time' },
                  { id: 'save', label: 'Save link' },
                  { id: 'remove', label: 'Remove entry' },
                ]}
              />
            </div>
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              Ask keeps closed links in Pending until you decide.
            </p>
          </>
        )}
        {gridLayout.tiles.has(n.id) && <PinTileSettings node={n} state={state} run={run} />}
        <ItemExtras key={n.id} node={n} state={state} run={run} />
        {errorMessage}
      </section>
    );
  };
  const renderRow = ({ n, depth, view = 'main', context }: FolderRow) => {
    const guide = (view === 'global' ? globalGuides : normalGuides).get(`${view}:${n.id}`);
    if (context)
      return (
        <div
          key={`context:${n.id}`}
          role="treeitem"
          data-archive-context-id={n.id}
          aria-level={depth + 1}
          aria-expanded={archiveExpanded[`path:${n.id}`] ?? true}
        >
          <button
            type="button"
            onClick={() =>
              setArchiveExpanded((old) => ({
                ...old,
                [`path:${n.id}`]: !(old[`path:${n.id}`] ?? true),
              }))
            }
            className="relative flex h-7 w-full min-w-0 items-center gap-1.5 rounded pr-2 text-left text-xs text-muted-foreground hover:bg-muted/50"
            style={{ paddingLeft: 21 + Math.min(depth, 6) * 12 }}
          >
            <TreeLines guide={guide} />
            {(archiveExpanded[`path:${n.id}`] ?? true) ? (
              <ChevronDown className="size-3 shrink-0" />
            ) : (
              <ChevronRight className="size-3 shrink-0" />
            )}
            <Folder className="size-3.5 shrink-0" />
            <span className="truncate">{n.title}</span>
          </button>
        </div>
      );
    return (
      <Row
        key={`${view}:${n.id}`}
        node={n}
        view={view}
        context={context}
        guide={guide}
        depth={depth}
        multi={multi}
        checked={checked.has(n.id)}
        activeTab={!!bindings.get(n.id)?.active && bindings.get(n.id)?.windowId === focusedWindowId}
        onGesture={(range) => {
          setMulti(true);
          setChecked((old) => {
            const next = new Set(old);
            const start = rows.findIndex((r) => r.n.id === selected);
            const end = rows.findIndex((r) => r.n.id === n.id);
            if (range && start >= 0) {
              for (const r of rows.slice(Math.min(start, end), Math.max(start, end) + 1))
                next.add(r.n.id);
            } else next.has(n.id) ? next.delete(n.id) : next.add(n.id);
            return next;
          });
          setSelected(n.id);
        }}
        onCheck={() =>
          setChecked((old) => {
            const next = new Set(old);
            next.has(n.id) ? next.delete(n.id) : next.add(n.id);
            return next;
          })
        }
        onHome={() => void run({ type: 'returnHome', id: n.id })}
        onDuplicate={() => void run({ type: 'duplicate', id: n.id })}
        onSaveClose={() =>
          void run({
            type: n.type === 'tab' ? 'saveClose' : 'saveCloseTree',
            id: n.id,
          })
        }
        onOpenTree={() => void run({ type: 'openTree', id: n.id })}
        liveCount={
          n.type === 'folder'
            ? subtree(state, n.id).filter((a) => a.type === 'tab' && bindings.has(a.id)).length
            : 0
        }
        live={bindings.has(n.id)}
        windowId={bindings.get(n.id)?.windowId}
        selected={selected === n.id}
        detailsOpen={detailsId === n.id && detailsView === view}
        statusTint={n.status ? colors[getStatusColor(state, n.status) ?? n.color] : undefined}
        searching={false}
        count={
          n.type === 'folder' ? subtree(state, n.id).filter((a) => a.type === 'tab').length : 0
        }
        onSelect={() => setSelected(n.id)}
        onDetails={(open) => {
          setDetailsId(open ? n.id : undefined);
          if (open) {
            setSelected(n.id);
            setDetailsView(view);
          }
        }}
        onToggle={() => void run({ type: 'edit', id: n.id, expanded: !n.expanded })}
        onOpen={() => (n.type === 'tab' ? void run({ type: 'open', id: n.id }) : setSelected(n.id))}
        onClose={() =>
          void run({
            type: n.home && !bindings.has(n.id) ? 'forgetPlace' : 'closeRemove',
            id: n.id,
          })
        }
        details={details(n)}
      />
    );
  };
  const renderNormal = (parentId: string, depth: number, all = false, view = 'main'): ReactNode =>
    children(state, parentId)
      .filter((n) => all || n.type !== 'folder' || !n.archived)
      .map((n) => {
        const visible = all || !(bindings.get(n.id)?.pinned ?? n.home?.pinned);
        const archivedChildren = children(state, n.id).filter(
          (c) => c.type === 'folder' && c.archived,
        );
        return (
          <div key={`${view}:${n.id}`}>
            {visible && renderRow({ n, depth, view })}
            {n.type === 'folder' && n.expanded && (
              <>
                {renderNormal(n.id, depth + 1, all, view)}
                {!all && archivedChildren.length > 0 && (
                  <div data-local-archive={n.id}>
                    <button
                      type="button"
                      style={{ paddingLeft: 21 + Math.min(depth + 1, 6) * 12 }}
                      aria-label={`Toggle archive in ${n.title}`}
                      aria-expanded={!!archiveExpanded[n.id]}
                      onClick={() => setArchiveExpanded((old) => ({ ...old, [n.id]: !old[n.id] }))}
                      className="relative flex h-7 w-full items-center gap-1.5 rounded px-2 text-[10px] text-muted-foreground hover:bg-muted/50"
                    >
                      <TreeLines guide={normalGuides.get(`archive:${n.id}`)} />
                      {archiveExpanded[n.id] ? (
                        <ChevronDown className="size-3" />
                      ) : (
                        <ChevronRight className="size-3" />
                      )}
                      <Archive className="size-3" />
                      <span>Archive</span>
                      <span className="ml-auto pr-1">{archivedChildren.length}</span>
                    </button>
                    {archiveExpanded[n.id] && (
                      <div role="group" aria-label={`Archive in ${n.title}`}>
                        {archivedChildren.map((child) => (
                          <div key={child.id}>
                            {renderRow({ n: child, depth: depth + 1, view: `local:${n.id}` })}
                            {child.expanded &&
                              renderNormal(child.id, depth + 2, true, `local:${n.id}`)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        );
      });
  return (
    <TooltipProvider delayDuration={450}>
      <main aria-busy={busy} className="flex h-dvh min-w-0 flex-col overflow-hidden">
        <header className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
          <span className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Layers3 className="size-3.5" />
          </span>
          <h1 className="mr-auto shrink-0 text-xs font-semibold tracking-tight">Nested Tabs</h1>
          <span
            className="hidden text-[9px] text-muted-foreground/60 min-[300px]:inline"
            title="Running panel version"
          >
            v{BUILD_VERSION}
          </span>
          <Badge
            variant="secondary"
            className="ml-auto hidden h-4.5 gap-1 min-[360px]:flex rounded px-1.5 text-[9px] font-normal text-muted-foreground"
          >
            <span className="size-1 rounded-full bg-emerald-500" />
            Local
          </Badge>
          <IconButton
            label="Search all projects · Alt+Shift+K"
            onClick={() => setGlobalSearchOpen(true)}
          >
            <Search className="size-3.5" />
          </IconButton>
          <IconButton
            label={isDarkTheme(theme) ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={() => setTheme(isDarkTheme(theme) ? 'light' : 'dark')}
          >
            {isDarkTheme(theme) ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
          </IconButton>
          <GeneralSettings
            statusRequest={statusRequest}
            state={state}
            run={run}
            theme={theme}
            onThemeChange={setTheme}
            activeWorkspace={current.id}
            onImport={() => fileRef.current?.click()}
            onExport={() => void exportFile()}
            onRecovery={() => setLibraryOpen(true)}
          />
        </header>
        <nav
          aria-label="Panel views"
          className="flex h-8 shrink-0 items-center gap-1 border-b px-2.5"
        >
          <Button
            size="xs"
            variant={panelView === 'tabs' ? 'secondary' : 'ghost'}
            aria-pressed={panelView === 'tabs'}
            onClick={() => {
              setPanelView('tabs');
              void locateActive(true).catch(() => {});
            }}
          >
            <Layers3 className="size-3" />
            Tabs
          </Button>
          <Button
            size="xs"
            variant={panelView === 'tracker' ? 'secondary' : 'ghost'}
            aria-pressed={panelView === 'tracker'}
            onClick={() => setPanelView('tracker')}
          >
            <Clock3 className="size-3" />
            Tracker
          </Button>
          <Button
            size="xs"
            variant="secondary"
            className="ml-auto h-6 gap-1 px-2 text-[10px]"
            aria-label="New tab"
            title="Open a new Chrome tab in this workspace"
            disabled={busy}
            onClick={() => {
              setPanelView('tabs');
              void run({ type: 'newTab', parentId: current.id });
            }}
          >
            <Plus className="size-3" />
            New tab
          </Button>
        </nav>
        {panelView === 'tracker' ? (
          <ActivityTracker />
        ) : (
          <>
            <section className="shrink-0 space-y-2 px-2.5 pt-2.5 pb-2">
              <div className="flex items-center gap-1">
                <Layers3 className="mx-1 size-3.5 shrink-0 text-muted-foreground" />
                <CompactSelect
                  label="Workspace"
                  value={current.id}
                  className="flex-1 border-transparent bg-muted/60 font-medium"
                  items={children(state, null).map((n) => ({ id: n.id, label: n.title }))}
                  onChange={(id) => {
                    setActive(id);
                    setSelected(undefined);
                    setDetailsId(undefined);
                  }}
                />
                <Popover
                  open={detailsId === current.id}
                  onOpenChange={(open) => {
                    setDetailsId(open ? current.id : undefined);
                    if (open) setDetailsView('main');
                    if (open) setSelected(current.id);
                  }}
                >
                  <PopoverTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="Workspace settings"
                      className="text-muted-foreground"
                    >
                      <Settings2 className="size-3.5" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    collisionPadding={8}
                    className="w-64 max-h-[75vh] overflow-y-auto p-3"
                  >
                    {details(current)}
                  </PopoverContent>
                </Popover>
                <IconButton label="New workspace" onClick={() => newItem('workspace')}>
                  <Plus className="size-3.5" />
                </IconButton>
              </div>
            </section>
            <div className="flex h-7 shrink-0 items-center justify-between px-3">
              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <span className="size-1 rounded-full bg-emerald-500" />
                {liveCount} live<span className="text-border">/</span>
                {savedCount} saved
              </div>
              <div className="flex items-center gap-0.5">
                <AITools state={state} onState={setState} />
                <Button
                  variant="ghost"
                  size="xs"
                  className="h-5 px-1.5 text-[10px] text-muted-foreground"
                  disabled={busy}
                  onClick={() => newItem('folder')}
                >
                  <FolderPlus className="size-3" />
                  Folder
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  className="h-5 px-1.5 text-[10px] text-muted-foreground"
                  disabled={busy}
                  onClick={() => newItem('tab')}
                >
                  <Link2 className="size-3" />
                  Link
                </Button>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-1 px-3 pb-1">
              <Button
                size="xs"
                variant={multi ? 'secondary' : 'ghost'}
                className="h-5 px-1.5 text-[10px]"
                onClick={() => {
                  setMulti(!multi);
                  setChecked(new Set());
                }}
              >
                Select
              </Button>
              {multi && (
                <>
                  <Button
                    size="xs"
                    variant="ghost"
                    className="h-5 text-[10px]"
                    onClick={() =>
                      setChecked(new Set([...rows.map((r) => r.n.id), ...pinned.map((n) => n.id)]))
                    }
                  >
                    Select visible
                  </Button>
                  <span className="text-[10px] text-muted-foreground">{checked.size} selected</span>
                </>
              )}
              <Button
                size="xs"
                variant="ghost"
                className="ml-auto h-5 px-1.5 text-[10px] text-muted-foreground"
                title="Automatically follows active tabs; click to locate again"
                onClick={() => void locateActive(true).catch((e) => setError(String(e)))}
              >
                Locate active
              </Button>
            </div>
            {multi && checked.size > 0 && (
              <div className="mx-2 mb-2 shrink-0 space-y-1 rounded-md border bg-muted/40 p-2">
                <div className="flex gap-1">
                  <CompactSelect
                    label="Move selected items to"
                    value={bulkTarget}
                    items={state.nodes
                      .filter((n) => n.type !== 'tab' && !checked.has(n.id))
                      .map((n) => ({ id: n.id, label: n.title }))}
                    onChange={setBulkTarget}
                  />
                  <Button
                    size="xs"
                    onClick={() =>
                      void run({
                        type: 'bulk',
                        ids: [...checked],
                        action: 'move',
                        parentId: bulkTarget,
                      })
                    }
                  >
                    Move
                  </Button>
                </div>
                <div className="flex gap-1">
                  {(['save', 'open', 'close'] as const).map((action) => (
                    <Button
                      key={action}
                      size="xs"
                      variant="ghost"
                      onClick={() => void run({ type: 'bulk', ids: [...checked], action })}
                    >
                      {action === 'close'
                        ? 'Save & close'
                        : action === 'save'
                          ? 'Save homes'
                          : 'Open'}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            {error && !form && !deleteId && !detailsId && (
              <div className="mx-2 my-1 shrink-0">{errorMessage}</div>
            )}
            {pending.length > 0 && (
              <section className="mx-2 mb-1 shrink-0 overflow-hidden rounded-md border border-amber-200/70 bg-amber-50/60 dark:border-amber-800/60 dark:bg-amber-950/40">
                <button
                  className="flex h-7 w-full items-center gap-1.5 px-2 text-[11px] text-amber-800 dark:text-amber-300"
                  aria-expanded={pendingOpen}
                  onClick={() => setPendingOpen(!pendingOpen)}
                >
                  <Clock3 className="size-3" />
                  Pending closures
                  <Badge
                    variant="secondary"
                    className="h-4 rounded bg-amber-100 px-1 text-[9px] text-amber-800 dark:bg-amber-900/60 dark:text-amber-300"
                  >
                    {pending.length}
                  </Badge>
                  <ChevronDown className={cn('ml-auto size-3', pendingOpen && 'rotate-180')} />
                </button>
                {pendingOpen && (
                  <div className="max-h-44 overflow-y-auto border-t border-amber-100 p-1.5 dark:border-amber-800/50">
                    <p className="px-0.5 pb-1 text-[10px] text-amber-800/65 dark:text-amber-300/70">
                      Keep these closed links, or remove them.
                    </p>
                    {pending.map((n) => (
                      <div key={n.id} className="flex items-center gap-1 py-0.5">
                        <span className="min-w-0 flex-1 truncate text-[11px]" title={n.url}>
                          {n.title}
                        </span>
                        <Button
                          variant="ghost"
                          size="xs"
                          className="h-5 px-1.5 text-[10px]"
                          disabled={busy}
                          onClick={() => void run({ type: 'resolve', id: n.id, decision: 'save' })}
                        >
                          Save
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          className="h-5 px-1.5 text-[10px] text-muted-foreground"
                          disabled={busy}
                          onClick={() =>
                            void run({ type: 'resolve', id: n.id, decision: 'remove' })
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-2">
              <DndContext
                sensors={sensors}
                collisionDetection={(args) => {
                  if (
                    gridLayout.tiles.has(String(args.active.data.current?.nodeId ?? args.active.id))
                  ) {
                    const cells = args.droppableContainers.filter((c) =>
                      String(c.id).startsWith('pin-cell:'),
                    );
                    const hits = pointerWithin({ ...args, droppableContainers: cells });
                    if (hits.length) return hits;
                    if (!args.pointerCoordinates)
                      return closestCenter({ ...args, droppableContainers: cells });
                  }
                  return treeCollision(args);
                }}
                onDragStart={(e) => {
                  setDetailsId(undefined);
                  setDragPin(
                    gridLayout.tiles.has(String(e.active.id)) ? String(e.active.id) : undefined,
                  );
                }}
                onDragCancel={() => setDragPin(undefined)}
                onDragEnd={(e) => {
                  setDragPin(undefined);
                  onDragEnd(e);
                }}
              >
                {pinned.length > 0 && (
                  <section aria-label="Pinned tabs" className="mx-2 mb-2 shrink-0 border-b pb-2">
                    <div className="flex h-5 items-center gap-1 px-0.5 text-[9px] font-medium tracking-wide text-muted-foreground">
                      <Pin className="size-2.5" />
                      PINNED
                      <span className="ml-0.5 font-normal tabular-nums text-muted-foreground/60">
                        {pinned.length}
                      </span>
                      <PinGridSettings key={current.id} node={current} run={run} />
                    </div>
                    <PinGrid state={state} workspaceId={current.id}>
                      {pinned.map((n) => (
                        <PinnedTab
                          key={n.id}
                          node={n}
                          tile={gridLayout.tiles.get(n.id)!}
                          selection={
                            multi ? (
                              <input
                                type="checkbox"
                                aria-label={`Select pinned ${n.title}`}
                                checked={checked.has(n.id)}
                                onChange={() =>
                                  setChecked((old) => {
                                    const next = new Set(old);
                                    next.has(n.id) ? next.delete(n.id) : next.add(n.id);
                                    return next;
                                  })
                                }
                                className="absolute -top-1 -left-1 z-10 size-3 accent-emerald-500"
                              />
                            ) : undefined
                          }
                          onDuplicate={() => void run({ type: 'duplicate', id: n.id })}
                          windowId={bindings.get(n.id)?.windowId}
                          activeTab={
                            !!bindings.get(n.id)?.active &&
                            bindings.get(n.id)?.windowId === focusedWindowId
                          }
                          live={bindings.has(n.id)}
                          open={detailsId === n.id}
                          onDetails={(open) => {
                            setDetailsId(open ? n.id : undefined);
                            if (open) {
                              setSelected(n.id);
                              setDetailsView('main');
                            }
                          }}
                          onOpen={() => void run({ type: 'open', id: n.id })}
                          details={details(n)}
                        />
                      ))}
                    </PinGrid>
                  </section>
                )}
                <div data-testid="tab-list-scroll" className="min-h-0 flex-1 overflow-y-auto">
                  <div className="tree px-1.5" role="tree" aria-label="Workspace folders and tabs">
                    {renderNormal(current.id, 0)}
                    {folderLists.normal.length === 0 &&
                      folderLists.roots.length === 0 &&
                      pinned.length === 0 && (
                        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                          <Folder className="size-7 stroke-1 text-muted-foreground/30" />
                          <h2 className="text-xs font-medium">A fresh workspace</h2>
                          <p className="max-w-48 text-[11px] leading-relaxed text-muted-foreground">
                            Add a folder or a saved link. Your open tabs are in Inbox.
                          </p>
                        </div>
                      )}
                  </div>
                  <RootDrop id={current.id} />
                  {folderLists.roots.length > 0 && (
                    <section aria-label="Folder archive" className="mx-1.5 mt-3 border-t pt-1">
                      <button
                        type="button"
                        aria-label="Toggle folder archive"
                        aria-expanded={!!archiveExpanded[current.id]}
                        aria-controls="folder-archive-tree"
                        onClick={() =>
                          setArchiveExpanded((old) => ({ ...old, [current.id]: !old[current.id] }))
                        }
                        className="flex h-8 w-full min-w-0 items-center gap-1.5 rounded px-2 text-left text-[11px] text-muted-foreground hover:bg-muted/50"
                      >
                        {archiveExpanded[current.id] ? (
                          <ChevronDown className="size-3" />
                        ) : (
                          <ChevronRight className="size-3" />
                        )}
                        <Archive className="size-3" />
                        <span>Archive</span>
                        <span className="ml-auto text-[10px] tabular-nums">
                          {folderLists.roots.length}
                        </span>
                      </button>
                      {archiveExpanded[current.id] && (
                        <div
                          id="folder-archive-tree"
                          role="tree"
                          aria-label="Archived folders"
                          className="tree"
                        >
                          {folderLists.archived.map(renderRow)}
                        </div>
                      )}
                    </section>
                  )}
                </div>
                <DragOverlay dropAnimation={null}>
                  {dragPin &&
                    (() => {
                      const n = getNode(state, dragPin);
                      return (
                        <div className="pointer-events-none flex size-full items-center justify-center overflow-hidden rounded-lg border border-primary bg-popover/95 shadow-xl">
                          {n.icon ? (
                            n.icon.startsWith('data:') ? (
                              <img
                                alt=""
                                src={n.icon}
                                className="size-8 max-h-[75%] max-w-[75%] object-contain"
                              />
                            ) : (
                              <span className="text-2xl">{n.icon}</span>
                            )
                          ) : (
                            <TabFavicon node={n} className="size-5" />
                          )}
                        </div>
                      );
                    })()}
                </DragOverlay>
              </DndContext>
            </div>
            <footer className="flex h-8 shrink-0 items-center justify-between gap-1 border-t px-3">
              <span className="flex items-center gap-1 text-[9px] text-muted-foreground">
                <Check className="size-2.5 text-primary/70" />
                {busy ? 'Saving…' : 'Saved locally'}
              </span>
              <div className="flex items-center gap-0.5">
                <Button
                  variant="ghost"
                  size="xs"
                  className="h-5 px-1.5 text-[10px] text-muted-foreground"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                >
                  Import
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  className="h-5 px-1.5 text-[10px] text-muted-foreground"
                  disabled={busy}
                  onClick={() => void exportFile()}
                >
                  Export
                </Button>
                <IconButton label="Snapshots and recovery" onClick={() => setLibraryOpen(true)}>
                  <Clock3 className="size-3" />
                </IconButton>
                <IconButton
                  label="Refresh tabs"
                  disabled={busy}
                  onClick={() => void run({ type: 'reconcile' })}
                >
                  <RefreshCw className={cn('size-3', busy && 'animate-spin')} />
                </IconButton>
              </div>
            </footer>
          </>
        )}
        <Dialog open={globalSearchOpen} onOpenChange={setGlobalSearchOpen}>
          <DialogContent className="compact-dialog flex h-[min(600px,85vh)] flex-col gap-0 p-0 [&>button]:hidden">
            <DialogHeader className="sr-only">
              <DialogTitle>Search everything</DialogTitle>
              <DialogDescription>
                Ranked local search and optional AI across tabs, projects and bookmarks.
              </DialogDescription>
            </DialogHeader>
            <UnifiedSearch
              onClose={() => setGlobalSearchOpen(false)}
              onOpened={() => setGlobalSearchOpen(false)}
            />
          </DialogContent>
        </Dialog>
        <Dialog open={libraryOpen} onOpenChange={setLibraryOpen}>
          <DialogContent className="compact-dialog max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Snapshots & recovery</DialogTitle>
              <DialogDescription>Local project history and saved copies.</DialogDescription>
            </DialogHeader>
            <Library state={state} run={run} />
          </DialogContent>
        </Dialog>
        <input
          ref={fileRef}
          hidden
          type="file"
          accept="application/json,.json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            if (file.size > 20 * 1024 * 1024) {
              setError('Backup exceeds 20 MB.');
              return;
            }
            await run({ type: 'import', text: await file.text() });
          }}
        />
        <Dialog
          open={!!form}
          onOpenChange={(open) => {
            if (!open) setForm(undefined);
          }}
        >
          <DialogContent className="compact-dialog">
            <DialogHeader className="gap-1 text-left">
              <DialogTitle className="text-sm">
                {form?.kind === 'edit'
                  ? 'Rename'
                  : `New ${form?.kind === 'tab' ? 'saved link' : (form?.kind ?? 'item')}`}
              </DialogTitle>
              <DialogDescription className="text-[11px]">
                {form?.kind === 'workspace'
                  ? 'A separate space for your next project.'
                  : 'Keep your tree organized, one item at a time.'}
              </DialogDescription>
            </DialogHeader>
            {form && (
              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await run(
                    form.kind === 'edit'
                      ? { type: 'edit', id: form.id!, title: form.title }
                      : {
                          type: 'create',
                          kind: form.kind,
                          parentId: form.parentId,
                          title: form.title,
                          url: form.url,
                        },
                  );
                  if (ok) setForm(undefined);
                }}
              >
                <label className="block space-y-1 text-[11px]">
                  Name
                  <Input
                    autoFocus
                    required
                    maxLength={500}
                    className="mt-1 h-8 text-xs!"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                  />
                </label>
                {form.kind === 'tab' && (
                  <label className="block space-y-1 text-[11px]">
                    URL
                    <Input
                      required
                      type="url"
                      placeholder="https://"
                      className="mt-1 h-8 text-xs!"
                      value={form.url}
                      onChange={(e) => setForm({ ...form, url: e.target.value })}
                    />
                  </label>
                )}
                {errorMessage}
                <div className="flex justify-end gap-1.5 pt-1">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => setForm(undefined)}
                  >
                    Cancel
                  </Button>
                  <Button size="xs" disabled={busy}>
                    {form.kind === 'edit' ? 'Save' : 'Create'}
                  </Button>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>
        <Dialog
          open={!!deleteId}
          onOpenChange={(open) => {
            if (!open) setDeleteId(undefined);
          }}
        >
          <DialogContent className="compact-dialog">
            <DialogHeader className="text-left">
              <DialogTitle className="text-sm">Delete this container?</DialogTitle>
              <DialogDescription className="text-xs leading-relaxed">
                Its folders and tabs move to its parent, or Inbox for a workspace. Open tabs and
                saved links are kept.
              </DialogDescription>
            </DialogHeader>
            {errorMessage}
            <div className="flex justify-end gap-1.5">
              <Button size="xs" variant="outline" onClick={() => setDeleteId(undefined)}>
                Cancel
              </Button>
              <Button
                size="xs"
                disabled={busy}
                onClick={async () => {
                  if (deleteId && (await run({ type: 'deleteContainer', id: deleteId }))) {
                    setDeleteId(undefined);
                    setSelected(undefined);
                  }
                }}
              >
                Delete & keep contents
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </main>
    </TooltipProvider>
  );
}
