import { useEffect, useState } from 'react';
import { AppWindow } from 'lucide-react';
import { t } from '../lib/i18n';
import { mainWindowId, type PanelState } from '../core/model';
import type { Command } from '../core/engine';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { IconButton } from './CompactControls';
import { cn } from '../lib/utils';

type WindowRow = { id: number; tabs: number; focused: boolean; active?: string };

/**
 * Every normal Chrome window at a glance: how many tabs it holds, which page is in front,
 * one click to focus it, and one button to bring every tab back to the main window.
 */
export function WindowsOverview({
  state,
  busy,
  focusedWindowId,
  run,
}: {
  state: PanelState;
  busy: boolean;
  focusedWindowId?: number;
  run: (command: Command) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<WindowRow[]>([]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    const load = async () => {
      const windows = await chrome.windows.getAll({ windowTypes: ['normal'], populate: true });
      if (!live) return;
      setRows(
        windows
          .filter((w) => !w.incognito && w.id != null)
          .map((w) => ({
            id: w.id!,
            tabs: w.tabs?.length ?? 0,
            focused: w.id === focusedWindowId,
            active: w.tabs?.find((tab) => tab.active)?.title,
          })),
      );
    };
    void load().catch(() => {});
    return () => {
      live = false;
    };
  }, [open, focusedWindowId, state.revision]);
  const main = mainWindowId(state);
  const separated =
    main === undefined ? 0 : state.bindings.filter((b) => b.windowId !== main).length;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <span className="flex">
          <IconButton
            label={t('Windows')}
            className={cn(separated > 0 && 'w-auto gap-0.5 px-1 text-warning')}
          >
            <AppWindow className="size-3.5" />
            {separated > 0 && <span className="text-[10px] tabular-nums">{separated}</span>}
          </IconButton>
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={8} className="w-64 space-y-2 p-2 text-xs">
        <p className="px-1 text-[11px] font-medium">{t('Windows')}</p>
        <ul className="space-y-0.5" aria-label={t('Open windows')}>
          {rows.map((w, i) => (
            <li key={w.id}>
              <button
                className={cn(
                  'flex w-full items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-muted/80',
                  w.focused && 'bg-accent',
                )}
                onClick={() => {
                  setOpen(false);
                  void chrome.windows.update(w.id, { focused: true }).catch(() => {});
                }}
              >
                <AppWindow className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">
                    {w.id === main ? t('Main window') : t('Window {0}', [i + 1])}
                    {w.focused ? ` · ${t('focused')}` : ''}
                  </span>
                  {w.active && (
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {w.active}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                  {t('{0} tabs', [w.tabs])}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {separated > 0 && (
          <Button
            size="xs"
            variant="outline"
            className="w-full"
            disabled={busy}
            onClick={() => {
              setOpen(false);
              void run({ type: 'returnSeparated' });
            }}
          >
            {t('Bring back {0} tabs from other windows', [separated])}
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
