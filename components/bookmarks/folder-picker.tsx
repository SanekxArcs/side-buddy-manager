import { useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Folder, FolderPlus } from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from '../ui/popover';
import { Button } from './ui/button';
import { targetFolders, type BookmarkIndex, type Target } from '../../lib/bookmarks/bookmarks';
import { cn } from '../../lib/bookmarks/utils';
import { t } from '../../lib/i18n';

export function FolderPicker({
  index,
  value,
  onSelect,
  allowCreate,
  exclude = [],
  trigger,
  triggerLabel,
  placeholder = 'Choose a folder',
  align = 'start',
  className,
}: {
  index: BookmarkIndex;
  value?: string | null;
  onSelect: (target: Target) => void;
  allowCreate?: boolean;
  exclude?: string[];
  trigger?: ReactNode;
  triggerLabel?: ReactNode;
  placeholder?: string;
  align?: 'start' | 'end';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const choose = (target: Target) => {
    onSelect(target);
    setOpen(false);
    setQuery('');
  };
  const folders = targetFolders(index).filter(
    (f) => !exclude.includes(f.id) && f.path.toLowerCase().includes(query.toLowerCase()),
  );
  const parent = index.folderById.get(value ?? '');
  const step = (direction: 1 | -1) => {
    const items = [...(list.current?.querySelectorAll<HTMLElement>('[data-folder]') ?? [])];
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next =
      at < 0
        ? direction === 1
          ? 0
          : items.length - 1
        : (at + direction + items.length) % items.length;
    items[next]?.focus();
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {trigger ?? (
          <Button className={className ?? 'w-full min-w-0 justify-start font-normal'}>
            <Folder />
            <span className="min-w-0 flex-1 truncate text-left">
              {triggerLabel ?? parent?.path ?? t(placeholder)}
            </span>
            <ChevronDown className="text-muted-foreground" />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent align={align} className="z-[70] w-72 max-w-[calc(100vw-16px)] p-2">
        <input
          aria-label={t('Find bookmark folder')}
          placeholder={t('Find a folder…')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              step(e.key === 'ArrowDown' ? 1 : -1);
            }
          }}
          className="mb-2 h-8 w-full rounded border bg-background px-2 text-xs outline-none focus:border-primary"
        />
        <div ref={list} className="max-h-64 overflow-y-auto">
          {folders.map((f) => {
            const selected = f.id === value;
            return (
              <button
                key={f.id}
                type="button"
                data-folder
                aria-pressed={selected}
                className={cn(
                  'flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-xs hover:bg-muted focus-visible:bg-muted',
                  selected && 'bg-primary/10 text-foreground',
                )}
                onClick={() => choose({ type: 'existing', folderId: f.id })}
              >
                <span className="min-w-0 flex-1 truncate">{f.path}</span>
                {selected && <Check className="size-3.5 shrink-0 text-primary" />}
              </button>
            );
          })}
          {!folders.length && (
            <p className="p-2 text-xs text-muted-foreground">{t('No folders found.')}</p>
          )}
        </div>
        {allowCreate && query.trim() && (
          <Button
            size="sm"
            className="mt-2 h-auto w-full justify-start py-1.5 text-left whitespace-normal"
            onClick={() => choose({ type: 'new', name: query.trim(), parentId: value ?? null })}
          >
            <FolderPlus className="shrink-0" />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {parent
                ? t('Create “{0}” in {1}', [query.trim(), parent.path])
                : t('Create “{0}”', [query.trim()])}
            </span>
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
