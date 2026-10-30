import { t } from '../lib/i18n';
import { type Tile } from '../core/pin-grid';
import { type ReactNode } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverAnchor } from './ui/popover';
import { cn } from '../lib/utils';
import { type TreeNode } from '../core/model';
import { TabFavicon } from './TreeRow';
import { m, settle, useIsPresent } from './motion';

export function PinnedTab({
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
  onCheck,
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
  details: ReactNode;
}) {
  const drag = useDraggable({ id: node.id });
  // A tile on its way out (unpinned, moved) hands its menu over to wherever the item went.
  const present = useIsPresent();
  return (
    <Popover open={open} onOpenChange={onDetails}>
      <m.div
        layout
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: drag.isDragging ? 0.3 : 1 }}
        exit={{ scale: 0.6, opacity: 0 }}
        transition={{ layout: settle }}
        className="group relative z-10 min-h-0 min-w-0 rounded-lg"
        style={{
          gridColumn: `${tile.x + 1} / span ${tile.w}`,
          gridRow: `${tile.y + 1} / span ${tile.h}`,
        }}
        draggable={live}
        data-native-tab={live ? node.id : undefined}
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
              'relative flex size-full min-h-0 min-w-0 flex-col gap-1 overflow-hidden cursor-grab rounded-lg border-border/80 bg-muted/40 p-0 shadow-none hover:-translate-y-px hover:border-primary/40 hover:bg-accent hover:shadow-sm active:translate-y-0 active:scale-95 active:cursor-grabbing',
              activeTab && 'border-primary bg-accent ring-1 ring-primary/50',
            )}
            aria-current={activeTab ? 'page' : undefined}
            aria-label={`${t(live ? 'Switch to pinned' : 'Open saved pinned')} ${node.title}`}
            title={`${node.title}\n${live ? t('Pinned · window {0}', [windowId]) : t('Saved pinned · click to reopen')}\n${(!live && node.home ? node.home.url : node.url) ?? ''}`}
            onClick={(event) => {
              if (event.ctrlKey || event.metaKey || event.shiftKey) {
                event.preventDefault();
                onCheck();
              } else if (!drag.isDragging) onOpen();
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
                aria-label={t('Saved pinned tab')}
              />
            )}
          </Button>
        </PopoverAnchor>
      </m.div>
      {present && (
        <PopoverContent
          align="start"
          collisionPadding={8}
          className="w-64 max-h-[75vh] overflow-y-auto p-3"
        >
          {details}
        </PopoverContent>
      )}
    </Popover>
  );
}
