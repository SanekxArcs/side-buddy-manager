import { t } from '../lib/i18n';
import { type Tile } from '../core/pin-grid';
import { type ReactNode } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverAnchor } from './ui/popover';
import { cn } from '../lib/utils';
import { Volume2 } from 'lucide-react';
import { type TreeNode } from '../core/model';
import { TabFavicon } from './TreeRow';
import { m, settle, useIsPresent } from './motion';
import { useGridTile } from './PinGrid';
import { TabDown } from './icons';
import { useHoldAction } from './useHoldAction';

export function PinnedTab({
  node,
  tile: savedTile,
  windowId,
  activeTab,
  live,
  open,
  onDetails,
  onOpen,
  onSaveClose,
  onDuplicate,
  details,
  selection,
  onCheck,
  audible,
  dragDisabled,
  enterDelay = 0,
}: {
  node: TreeNode;
  tile: Tile;
  selection?: ReactNode;
  onCheck: () => void;
  onDuplicate: () => void;
  windowId?: number;
  activeTab: boolean;
  live: boolean;
  open: boolean;
  onDetails: (open: boolean) => void;
  onOpen: () => void;
  /** Press and hold runs this on an open tile; leave out where the tab must stay open. */
  onSaveClose?: () => void;
  details: ReactNode;
  /** Playing sound: a pulsing speaker sits in the tile's corner. */
  audible?: boolean;
  /** Tiles inside an opened folder are not placed on the grid. */
  dragDisabled?: boolean;
  /** Seconds before the tile pops in; an opened folder staggers its tiles. */
  enterDelay?: number;
}) {
  const drag = useDraggable({
    id: dragDisabled ? `pin-folder-inner:${node.id}` : node.id,
    disabled: dragDisabled,
  });
  const { tile, editing, handles } = useGridTile(
    node.id,
    savedTile,
    node.customTitle ?? node.title,
    dragDisabled,
  );
  const big = tile.w > 1 && tile.h > 1;
  // The icon takes the room left after the padding and the label, up to a cap,
  // so it grows with the tile but never reaches its edges.
  const iconSize = big ? 'size-16 max-h-full max-w-full' : 'size-5 max-h-full max-w-full';
  // A tile on its way out (unpinned, moved) hands its menu over to wherever the item went.
  const present = useIsPresent();
  // Press and hold an open tile to save & close it without opening the menu.
  const canHold = live && !editing && !!onSaveClose;
  const hold = useHoldAction(canHold ? onSaveClose : undefined);
  return (
    <Popover open={open} onOpenChange={onDetails}>
      <m.div
        layout
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{
          scale: 1,
          opacity: drag.isDragging ? 0.3 : 1,
          transition: enterDelay ? { ...settle, delay: enterDelay } : undefined,
        }}
        exit={{ scale: 0.6, opacity: 0 }}
        transition={{ layout: settle }}
        className="group relative z-10 min-h-0 min-w-0 rounded-[var(--pin-radius,0.75rem)]"
        style={{
          gridColumn: `${tile.x + 1} / span ${tile.w}`,
          gridRow: `${tile.y + 1} / span ${tile.h}`,
        }}
        draggable={live && !dragDisabled && !editing}
        data-native-tab={live && !dragDisabled && !editing ? node.id : undefined}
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
        {handles}
        <PopoverAnchor asChild>
          <Button
            data-drag-surface
            ref={drag.setActivatorNodeRef}
            {...(dragDisabled ? {} : drag.attributes)}
            onKeyDown={(event) => drag.listeners?.onKeyDown?.(event)}
            variant="ghost"
            className={cn(
              'relative block size-full min-h-0 min-w-0 cursor-grab overflow-hidden rounded-[var(--pin-radius,0.75rem)] border border-transparent bg-card p-0 shadow-none ring-1 ring-foreground/[0.06] transition-[border-color,background-color,transform,box-shadow] duration-150 hover:border-border hover:bg-card hover:ring-transparent active:scale-95 active:cursor-grabbing',
              !live && 'opacity-70 hover:opacity-100',
              activeTab && 'ring-2 ring-primary hover:border-transparent',
              editing &&
                'cursor-move ring-0 outline-1 -outline-offset-1 outline-primary/50 outline-dashed hover:border-transparent hover:outline-primary',
            )}
            aria-current={activeTab ? 'page' : undefined}
            aria-label={`${t(dragDisabled ? (live ? 'Switch to tab' : 'Open saved tab') : live ? 'Switch to pinned' : 'Open saved pinned')} ${node.title}`}
            title={`${node.title} · ${
              dragDisabled
                ? live
                  ? t('Open · window {0}', [windowId])
                  : t('Saved · click to reopen')
                : live
                  ? t('Pinned · window {0}', [windowId])
                  : t('Saved pinned · click to reopen')
            }${canHold ? ` · ${t('Hold to save & close')}` : ''} · ${(!live && node.home ? node.home.url : node.url) ?? ''}`}
            {...hold.handlers}
            onClick={(event) => {
              if (hold.consumeClick(event)) {
                event.preventDefault();
                return;
              }
              if (selection || event.ctrlKey || event.metaKey || event.shiftKey) {
                event.preventDefault();
                onCheck();
              } else if (!drag.isDragging && !editing) onOpen();
            }}
            onKeyDownCapture={(e) => {
              if (e.key === ' ' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                e.stopPropagation();
                onCheck();
                return;
              }
              if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
                e.preventDefault();
                onDetails(true);
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              hold.stop();
              onDetails(true);
            }}
          >
            {/* Out of flow, so the grid cells set the tile size and the icon only fills it. */}
            <span
              className={cn(
                'absolute inset-0 flex flex-col items-center gap-0.5',
                big ? 'px-1.5 pt-1 pb-0.5' : 'p-1',
              )}
            >
              <span className="flex min-h-0 w-full flex-1 items-center justify-center">
                {node.icon ? (
                  node.icon.startsWith('data:') ? (
                    <img
                      alt=""
                      src={node.icon}
                      draggable={false}
                      className={cn('pointer-events-none object-contain', iconSize)}
                    />
                  ) : (
                    <span className={cn('leading-none', big ? 'text-3xl' : 'text-lg')}>
                      {node.icon}
                    </span>
                  )
                ) : (
                  <TabFavicon
                    node={!live && node.home ? { ...node, url: node.home.url } : node}
                    size={big ? 64 : 32}
                    className={cn('object-contain', iconSize)}
                  />
                )}
              </span>
              {big && (
                <span className="w-full shrink-0 truncate px-0.5 pb-0.5 text-[11px] leading-none font-medium text-foreground">
                  {node.customTitle ?? node.title}
                </span>
              )}
            </span>
            {audible && !selection && (
              <span
                className="absolute top-0.5 right-0.5 flex rounded-full bg-background/90 p-px text-primary shadow-sm animate-in fade-in-0 zoom-in-50 duration-300"
                title={t('Playing sound · right-click for controls')}
                aria-label={t('Playing sound')}
              >
                <Volume2 className={cn('sound-wave', big ? 'size-3.5' : 'size-2.5')} />
              </span>
            )}
            {!live && !selection && (
              <span
                className="absolute top-1.5 right-1.5 size-1 rounded-full bg-muted-foreground"
                aria-label={t(dragDisabled ? 'Saved tab' : 'Saved pinned tab')}
              />
            )}
            {/* Shows only once a press outlasts a click, then fills until the tab closes. */}
            {hold.progress !== undefined && (
              <span
                data-pin-hold
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-background/75 text-primary animate-in fade-in-0 duration-150"
              >
                <svg viewBox="0 0 40 40" className="size-10 max-h-[90%] max-w-[90%]">
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    pathLength="1"
                    strokeDasharray="1"
                    strokeDashoffset={1 - hold.progress}
                    strokeLinecap="round"
                    transform="rotate(-90 20 20)"
                  />
                </svg>
                <TabDown className="absolute size-[40%] max-h-4 max-w-4" />
              </span>
            )}
          </Button>
        </PopoverAnchor>
      </m.div>
      {present && (
        <PopoverContent
          align="start"
          collisionPadding={8}
          className="w-80 max-w-[calc(100vw-16px)] overflow-y-auto px-3 py-0"
          style={{ maxHeight: 'min(75vh, var(--radix-popover-content-available-height))' }}
        >
          {details}
        </PopoverContent>
      )}
    </Popover>
  );
}
