import { useCallback, useState, type ReactNode } from 'react';
import { MANY_TABS } from '../core/tidy';
import { t } from '../lib/i18n';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';

/**
 * Asks before one click opens a lot of tabs. `confirm` resolves at once for a few of them;
 * render `dialog` anywhere in the same component.
 */
export function useOpenMany(): { confirm: (count: number) => Promise<boolean>; dialog: ReactNode } {
  const [ask, setAsk] = useState<{ count: number; answer: (yes: boolean) => void }>();
  const confirm = useCallback(
    (count: number) =>
      count <= MANY_TABS
        ? Promise.resolve(true)
        : new Promise<boolean>((answer) => setAsk({ count, answer })),
    [],
  );
  const reply = (yes: boolean) => {
    ask?.answer(yes);
    setAsk(undefined);
  };
  return {
    confirm,
    dialog: (
      <Dialog open={!!ask} onOpenChange={(open) => !open && reply(false)}>
        <DialogContent className="compact-dialog">
          <DialogHeader className="text-left">
            <DialogTitle className="text-sm">
              {t('Open {0} tabs at once?', [ask?.count ?? 0])}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              {t(
                'Chrome loads all of them together, which can slow the computer down for a while.',
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap justify-end gap-1.5">
            <Button size="xs" variant="outline" autoFocus onClick={() => reply(false)}>
              {t('Cancel')}
            </Button>
            <Button size="xs" onClick={() => reply(true)}>
              {t('Open {0} tabs', [ask?.count ?? 0])}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    ),
  };
}
