import type { ReactNode } from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { X } from 'lucide-react';
import { cn } from '../../../lib/bookmarks/utils';
import { t } from '../../../lib/i18n';
import { Button } from './button';
import { Button as PanelButton } from '../../ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  useFocusReturn,
} from '../../ui/dialog';

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="compact-dialog">
        <DialogHeader className="text-left">
          <DialogTitle className="text-sm">{title}</DialogTitle>
          <DialogDescription className={cn('text-xs', !description && 'sr-only')}>
            {description ?? title}
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-1.5">
          <DialogClose asChild>
            <PanelButton size="xs" variant="ghost" className="h-7 px-2">
              {t('Cancel')}
            </PanelButton>
          </DialogClose>
          <PanelButton
            size="xs"
            variant={destructive ? 'destructive' : 'default'}
            className="h-7 px-3"
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            {confirmLabel ?? t('Confirm')}
          </PanelButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Side panel used for reviewing AI proposals on the full-page manager. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const back = useFocusReturn();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/50 animate-in" />
        <DialogPrimitive.Content
          className={cn(
            'fixed inset-y-0 right-0 z-40 flex w-full max-w-lg flex-col border-l border-border bg-background shadow-lg animate-in',
            className,
          )}
          onCloseAutoFocus={back.onCloseAutoFocus}
        >
          {back.opener}
          <div
            className={cn(
              'flex justify-between gap-4 border-b border-border px-4 py-3',
              description ? 'items-start' : 'items-center',
            )}
          >
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-sm font-semibold">
                {title}
              </DialogPrimitive.Title>
              <DialogPrimitive.Description
                className={cn('mt-0.5 text-xs text-muted-foreground', !description && 'sr-only')}
              >
                {description ?? title}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="sm" icon aria-label={t('Close')}>
                <X />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <div className="overflow-y-auto min-h-0 flex-1">{children}</div>
          {footer ? <div className="border-t border-border px-4 py-3">{footer}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
