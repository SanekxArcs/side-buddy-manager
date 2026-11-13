import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { cn } from '../lib/utils';
import { t } from '../lib/i18n';
import { containerItems, searchItems, type SearchItem } from '../lib/container-items';

export { containerItems, searchItems, type SearchItem };

/** A select with a search box: type the first letters to find a project in a long list. */
export function SearchSelect({
  label,
  value,
  onChange,
  items,
  disabled,
  className,
  align = 'start',
  placeholder,
}: {
  label: string;
  /** Shown in the trigger while nothing is chosen. */
  placeholder?: string;
  value: string;
  onChange: (id: string) => void;
  items: SearchItem[];
  disabled?: boolean;
  className?: string;
  align?: 'start' | 'end';
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const shown = useMemo(() => searchItems(items, query), [items, query]);
  const selected = items.find((item) => item.id === value);
  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };
  useEffect(() => {
    if (open) list.current?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' });
  }, [open, active, shown]);
  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) return;
        setQuery('');
        setActive(
          Math.max(
            0,
            items.findIndex((item) => item.id === value),
          ),
        );
      }}
    >
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-haspopup="listbox"
          disabled={disabled}
          className={cn(
            'flex h-7 max-w-full min-w-0 items-center gap-1.5 rounded-md border border-input bg-transparent px-2.5 text-xs font-normal text-foreground transition-[color,box-shadow,background-color] duration-150 outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/15 dark:hover:bg-input/30',
            className,
          )}
        >
          {selected?.name && selected.hint ? (
            // A place: the folder's own name never gets cut; the parent path gives way from its
            // start, so the nearest parent stays readable. A workspace shows its name alone.
            <span className="flex min-w-0 flex-1 text-left">
              {selected.label.endsWith(` / ${selected.name}`) && (
                <span dir="rtl" className="min-w-0 truncate whitespace-pre text-muted-foreground">
                  <bdi>
                    {selected.label.slice(0, selected.label.length - selected.name.length - 3)}
                  </bdi>
                </span>
              )}
              {/* The last separator stays outside the rtl run, so its spaces keep their sides. */}
              {selected.label.endsWith(` / ${selected.name}`) && (
                <span className="shrink-0 whitespace-pre text-muted-foreground">{' / '}</span>
              )}
              <span className="max-w-full shrink-0 truncate">{selected.name}</span>
            </span>
          ) : (
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-left',
                !selected && 'text-muted-foreground',
              )}
            >
              {selected?.label ?? placeholder}
            </span>
          )}
          <ChevronDown className="size-4 shrink-0 text-muted-foreground opacity-50" />
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align={align}
          sideOffset={4}
          collisionPadding={8}
          className="z-50 flex max-h-[min(20rem,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) max-w-[calc(100vw-16px)] min-w-56 origin-(--radix-popover-content-transform-origin) flex-col overflow-hidden rounded-lg border border-border/60 bg-popover text-popover-foreground shadow-popover outline-hidden data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
          // Inside a dialog the page scroll is locked; the list must still scroll.
          onWheel={(event) => event.stopPropagation()}
          onTouchMove={(event) => event.stopPropagation()}
        >
          <div className="flex shrink-0 items-center gap-1.5 border-b border-border/60 px-2">
            <Search className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              autoFocus
              value={query}
              aria-label={t('Search')}
              aria-controls={id}
              aria-activedescendant={shown[active] ? `${id}-${active}` : undefined}
              placeholder={t('Type to search…')}
              className="h-8 min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={(event) => {
                const last = shown.length - 1;
                if (event.key === 'ArrowDown') setActive((i) => Math.min(last, i + 1));
                else if (event.key === 'ArrowUp') setActive((i) => Math.max(0, i - 1));
                else if (event.key === 'Home') setActive(0);
                else if (event.key === 'End') setActive(Math.max(0, last));
                else if (event.key === 'Enter') {
                  if (shown[active]) choose(shown[active].id);
                } else return;
                event.preventDefault();
              }}
            />
          </div>
          <div
            ref={list}
            id={id}
            role="listbox"
            aria-label={label}
            className="min-h-0 flex-1 overflow-y-auto p-1"
          >
            {shown.map((item, i) => (
              <div
                key={item.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={item.id === value}
                aria-label={item.label}
                title={item.label}
                data-value={item.id}
                data-active={i === active ? '' : undefined}
                className="flex min-h-7 cursor-default items-center gap-1.5 rounded-md px-2 py-1 text-xs data-[active]:bg-accent data-[active]:text-accent-foreground"
                onPointerMove={() => setActive(i)}
                onClick={() => choose(item.id)}
              >
                <span className="min-w-0 flex-1 truncate">
                  {item.name ?? item.label}
                  {item.hint && (
                    <span className="ml-1.5 text-[10px] text-muted-foreground">{item.hint}</span>
                  )}
                </span>
                {item.id === value && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
              </div>
            ))}
            {!shown.length && (
              <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">
                {t('Nothing found')}
              </p>
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
