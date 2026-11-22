import { useRef, useState, type ReactNode } from 'react';
import { Check, PanelBottom, PanelTop } from 'lucide-react';
import { t } from '../lib/i18n';
import { cn } from '../lib/utils';
import { useMenuPosition, type MenuPosition } from '../lib/menu-position';
import { Popover, PopoverAnchor, PopoverContent } from './ui/popover';

/**
 * The panel's main menu bar. It sits at the top or the bottom of the panel; a right-click
 * on it (or the context-menu key) offers to move it, so the choice is found where it shows.
 */
export function MenuBar({ children }: { children: ReactNode }) {
  const [position, setPosition] = useMenuPosition();
  const bar = useRef<HTMLElement>(null);
  /** Where the menu opened, relative to the bar; undefined while closed. */
  const [menuAt, setMenuAt] = useState<{ x: number; y: number }>();
  const choose = (next: MenuPosition) => {
    setPosition(next);
    setMenuAt(undefined);
  };
  return (
    <footer
      ref={bar}
      aria-label={t(position === 'top' ? 'Top menu' : 'Bottom menu')}
      data-menu-position={position}
      className={cn(
        'relative shrink-0 bg-background',
        position === 'top' ? 'order-first border-b' : 'border-t pb-[env(safe-area-inset-bottom)]',
      )}
      onContextMenu={(event) => {
        // Text fields keep their own menu (copy, paste).
        if ((event.target as HTMLElement).closest('input, textarea, [contenteditable="true"]'))
          return;
        event.preventDefault();
        const rect = bar.current!.getBoundingClientRect();
        // The context-menu key reports no pointer position: open from the bar's middle.
        const keyboard = event.clientX === 0 && event.clientY === 0;
        setMenuAt({
          x: keyboard ? rect.width / 2 : event.clientX - rect.left,
          y: keyboard ? rect.height / 2 : event.clientY - rect.top,
        });
      }}
    >
      {children}
      <Popover open={!!menuAt} onOpenChange={(open) => !open && setMenuAt(undefined)}>
        <PopoverAnchor asChild>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-0"
            style={{ left: menuAt?.x ?? 0, top: menuAt?.y ?? 0 }}
          />
        </PopoverAnchor>
        <PopoverContent
          side={position === 'top' ? 'bottom' : 'top'}
          align="start"
          collisionPadding={8}
          className="w-auto min-w-44 p-1 text-xs"
          aria-label={t('Menu position')}
        >
          <p className="px-2 pt-1 pb-1.5 text-2xs font-medium text-muted-foreground">
            {t('Menu position')}
          </p>
          <div role="menu" aria-label={t('Menu position')}>
            {(['top', 'bottom'] as MenuPosition[]).map((option) => {
              const Icon = option === 'top' ? PanelTop : PanelBottom;
              return (
                <button
                  key={option}
                  type="button"
                  role="menuitemradio"
                  aria-checked={position === option}
                  className="flex h-7 w-full items-center gap-2 rounded-md px-2 text-left outline-none hover:bg-muted focus-visible:bg-muted"
                  onClick={() => choose(option)}
                >
                  <Icon className="size-3.5 text-muted-foreground" />
                  <span className="flex-1">
                    {t(option === 'top' ? 'Menu at the top' : 'Menu at the bottom')}
                  </span>
                  {position === option && <Check className="size-3.5 text-primary" />}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </footer>
  );
}
