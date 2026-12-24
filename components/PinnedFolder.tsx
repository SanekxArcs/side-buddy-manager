import { t } from '../lib/i18n';
import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { ArrowLeft, ChevronRight, Folder, FolderOpen } from 'lucide-react';
import { COLOR_HEX, type TreeNode } from '../core/model';
import { type Tile } from '../core/pin-grid';
import { Button } from './ui/button';
import { Popover, PopoverAnchor, PopoverContent } from './ui/popover';
import { TabFavicon } from './TreeRow';
import { cn } from '../lib/utils';
import { m, settle, useIsPresent } from './motion';
import { useGridTile } from './PinGrid';
import { useMenuFocus } from './menu-keys';

/** Shared by a folder tile and its opened view, so opening morphs the tile into the panel. */
export const folderSurfaceId = (id: string) => `pin-folder:${id}`;
/** The folder's colour mixed into the card, light enough for favicons to stay readable. */
export const folderTint = (n: TreeNode, amount = 16) =>
  `color-mix(in oklab, ${COLOR_HEX[n.color]} ${amount}%, var(--card))`;

function FolderGlyph({ node, className }: { node: TreeNode; className?: string }) {
  if (node.icon?.startsWith('data:'))
    return (
      <img
        alt=""
        src={node.icon}
        draggable={false}
        className={cn('pointer-events-none object-contain', className)}
      />
    );
  if (node.icon) return <span className={cn('leading-none', className)}>{node.icon}</span>;
  return (
    <Folder
      aria-hidden="true"
      className={className}
      style={{ color: COLOR_HEX[node.color] }}
      fill="currentColor"
      fillOpacity={0.25}
    />
  );
}

/**
 * A pinned folder in the grid: a tinted card with a mosaic of the first tabs inside.
 * Clicking opens the folder in place of the grid; right-click opens the folder menu.
 */
export function PinnedFolder({
  node,
  tile: savedTile,
  preview,
  tabs,
  live,
  activeInside,
  open,
  onOpen,
  onDetails,
  details,
  selection,
  onCheck,
  dragDisabled,
}: {
  node: TreeNode;
  tile: Tile;
  /** The first tabs inside, drawn as a 2×2 mosaic. */
  preview: TreeNode[];
  /** Tabs anywhere inside the folder. */
  tabs: number;
  /** Open tabs inside the folder. */
  live: number;
  /** The focused window's active tab is inside the folder. */
  activeInside: boolean;
  open: boolean;
  onOpen: () => void;
  onDetails: (open: boolean) => void;
  details: ReactNode;
  selection?: ReactNode;
  onCheck?: () => void;
  /** Tiles inside an opened folder are not placed on the grid. */
  dragDisabled?: boolean;
}) {
  const drag = useDraggable({
    id: dragDisabled ? `pin-folder-inner:${node.id}` : node.id,
    disabled: dragDisabled,
  });
  const label = node.customTitle ?? node.title;
  const { tile, editing, handles } = useGridTile(node.id, savedTile, label, dragDisabled);
  const big = tile.w > 1 && tile.h > 1;
  const present = useIsPresent();
  const menuFocus = useMenuFocus();
  return (
    <Popover open={open} onOpenChange={onDetails}>
      <m.div
        layout
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: drag.isDragging ? 0.3 : 1 }}
        exit={{ scale: 0.6, opacity: 0 }}
        transition={{ layout: settle }}
        className="group relative z-10 min-h-0 min-w-0 rounded-[var(--pin-radius,0.75rem)]"
        style={{
          gridColumn: `${tile.x + 1} / span ${tile.w}`,
          gridRow: `${tile.y + 1} / span ${tile.h}`,
        }}
        data-pinned-node-id={node.id}
        data-pinned-folder={node.id}
        ref={drag.setNodeRef}
        onPointerDown={(event) => drag.listeners?.onPointerDown?.(event)}
      >
        {selection}
        {handles}
        {/* The surface the opened folder grows out of and shrinks back into. */}
        <m.div
          layoutId={folderSurfaceId(node.id)}
          transition={settle}
          aria-hidden="true"
          className="absolute inset-0 rounded-[var(--pin-radius,0.75rem)]"
          style={{ backgroundColor: folderTint(node) }}
        />
        <PopoverAnchor asChild>
          <Button
            data-drag-surface
            ref={drag.setActivatorNodeRef}
            {...(dragDisabled ? {} : drag.attributes)}
            onKeyDown={(event) => drag.listeners?.onKeyDown?.(event)}
            variant="ghost"
            className={cn(
              'relative block size-full min-h-0 min-w-0 cursor-pointer overflow-hidden rounded-[var(--pin-radius,0.75rem)] border border-transparent bg-transparent p-0 shadow-none ring-1 ring-foreground/[0.06] transition-[border-color,transform,box-shadow] duration-150 hover:border-border hover:bg-transparent hover:ring-transparent active:scale-95',
              !dragDisabled && 'active:cursor-grabbing',
              activeInside && 'ring-2 ring-primary/70 hover:border-transparent',
              editing &&
                'cursor-move ring-0 outline-1 -outline-offset-1 outline-primary/50 outline-dashed hover:border-transparent hover:outline-primary',
            )}
            aria-haspopup="true"
            aria-label={t('Open pinned folder {0}', [label])}
            title={`${label} · ${t('{0} tabs · {1} open', [tabs, live])}`}
            onClick={(event) => {
              if (onCheck && (selection || event.ctrlKey || event.metaKey || event.shiftKey)) {
                event.preventDefault();
                onCheck();
              } else if (!drag.isDragging && !editing) onOpen();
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
            <span
              className={cn(
                'absolute inset-0 flex flex-col items-center gap-0.5',
                big ? 'px-1.5 pt-1.5 pb-0.5' : 'p-1',
              )}
            >
              <span className="flex min-h-0 w-full flex-1 items-center justify-center">
                {preview.length && !node.icon ? (
                  <span
                    className={cn(
                      'grid aspect-square max-h-full grid-cols-2 place-items-center',
                      big ? 'w-3/5 gap-1.5' : 'w-full max-w-7 gap-0.5',
                    )}
                  >
                    {preview.slice(0, 4).map((tab) => (
                      <TabFavicon
                        key={tab.id}
                        node={!tab.url && tab.home ? { ...tab, url: tab.home.url } : tab}
                        size={big ? 32 : 16}
                        className="size-full max-h-full max-w-full rounded-[3px] object-contain"
                      />
                    ))}
                  </span>
                ) : (
                  <FolderGlyph
                    node={node}
                    className={cn(
                      'max-h-full max-w-full',
                      big ? 'size-12 text-3xl' : 'size-5 text-lg',
                    )}
                  />
                )}
              </span>
              {big && (
                <span className="w-full shrink-0 truncate px-0.5 pb-0.5 text-2xs leading-none font-medium text-foreground">
                  {label}
                </span>
              )}
            </span>
            {tabs > 0 && (
              <span
                className="absolute right-0.5 bottom-0.5 min-w-3 rounded-full bg-background/90 px-[3px] text-center text-[10px] leading-3 font-medium tabular-nums text-muted-foreground shadow-sm"
                aria-hidden="true"
              >
                {tabs}
              </span>
            )}
          </Button>
        </PopoverAnchor>
      </m.div>
      {present && (
        <PopoverContent
          {...menuFocus}
          align="start"
          collisionPadding={8}
          className="w-80 max-w-[calc(100vw-16px)] scroll-py-14 overflow-y-auto px-3 py-0"
          style={{ maxHeight: 'min(75vh, var(--radix-popover-content-available-height))' }}
        >
          {details}
        </PopoverContent>
      )}
    </Popover>
  );
}

/**
 * An opened pinned folder, shown in place of the pinned grid. Its surface grows out of
 * the folder tile; the tabs inside pop in as tiles. Back (or Escape) steps one level up,
 * the "Pinned" crumb returns to the main pins.
 */
export function PinFolderView({
  path,
  columns,
  keepAspect,
  count,
  onNavigate,
  actions,
  children,
}: {
  /** The opened folder last, the pinned folder it was reached from first. */
  path: TreeNode[];
  columns: number;
  keepAspect: boolean;
  count: number;
  /** Shows the folder at this depth of the path; -1 returns to the main pins. */
  onNavigate: (depth: number) => void;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const folder = path.at(-1)!;
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    back.current?.focus({ preventScroll: true });
  }, [folder.id]);
  return (
    <div
      className="relative"
      role="region"
      aria-label={t('Pinned folder {0}', [folder.title])}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        if ((event.target as HTMLElement).closest('[role=dialog], input, textarea')) return;
        event.preventDefault();
        event.stopPropagation();
        onNavigate(path.length - 2);
      }}
    >
      <m.div
        layoutId={folderSurfaceId(folder.id)}
        transition={settle}
        aria-hidden="true"
        className="absolute inset-0 rounded-[var(--pin-radius,0.75rem)]"
        style={{ backgroundColor: folderTint(folder) }}
      />
      <m.div
        className="relative"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { delay: 0.06, duration: 0.16 } }}
        exit={{ opacity: 0, transition: { duration: 0.1 } }}
      >
        <div className="flex h-7 items-center gap-0.5 px-0.5 text-2xs font-medium text-muted-foreground">
          <Button
            ref={back}
            variant="ghost"
            size="icon-xs"
            className="size-6 shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={
              path.length > 1 ? t('Back to {0}', [path.at(-2)!.title]) : t('Back to pinned tabs')
            }
            title={`${t('Back')} (Esc)`}
            onClick={() => onNavigate(path.length - 2)}
          >
            <ArrowLeft className="size-3.5" />
          </Button>
          <nav aria-label={t('Folder path')} className="flex min-w-0 flex-1 items-center gap-0.5">
            <button
              type="button"
              className="shrink-0 rounded px-0.5 hover:text-foreground focus-visible:outline-2"
              onClick={() => onNavigate(-1)}
            >
              {t('Pinned tabs')}
            </button>
            {path.map((n, depth) => (
              <span key={n.id} className="flex min-w-0 items-center gap-0.5">
                <ChevronRight
                  className="size-3 shrink-0 text-muted-foreground/60"
                  aria-hidden="true"
                />
                {depth === path.length - 1 ? (
                  <span
                    aria-current="location"
                    className="flex min-w-0 items-center gap-1 truncate text-foreground"
                  >
                    <FolderOpen
                      className="size-3 shrink-0"
                      style={{ color: COLOR_HEX[n.color] }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{n.title}</span>
                    <span className="font-normal tabular-nums text-muted-foreground/70">
                      {count}
                    </span>
                  </span>
                ) : (
                  <button
                    type="button"
                    className="min-w-0 truncate rounded px-0.5 hover:text-foreground focus-visible:outline-2"
                    onClick={() => onNavigate(depth)}
                  >
                    {n.title}
                  </button>
                )}
              </span>
            ))}
          </nav>
          {actions}
        </div>
        <div className="max-h-[40vh] min-h-0 overflow-x-hidden overflow-y-auto p-1 pt-0">
          {count ? (
            <div
              className="grid w-full gap-1.5"
              style={{ gridTemplateColumns: `repeat(${columns},minmax(0,1fr))` }}
            >
              {/* Sizing cells, as in the main grid: tiles fill them and never set the height. */}
              {Array.from({ length: count }, (_, i) => (
                <div
                  key={`cell:${i}`}
                  aria-hidden="true"
                  className={keepAspect ? 'aspect-square' : 'h-12'}
                  style={{ gridColumn: (i % columns) + 1, gridRow: Math.floor(i / columns) + 1 }}
                />
              ))}
              {children}
            </div>
          ) : (
            <p className="px-1.5 py-3 text-center text-2xs text-muted-foreground">
              {t('This folder is empty. Move tabs here from the list below.')}
            </p>
          )}
        </div>
      </m.div>
    </div>
  );
}

/**
 * One side of the grid ⇄ folder swap. A pane on its way out stays until the shared surface
 * settles; it is inert and lets clicks through, so only the pane coming in can be used.
 */
export function PinPane({ className, ...props }: ComponentProps<typeof m.div>) {
  const present = useIsPresent();
  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      inert={!present}
      className={cn(!present && 'pointer-events-none', className)}
      {...props}
    />
  );
}
