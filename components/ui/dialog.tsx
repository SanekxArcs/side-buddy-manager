'use client';

import * as React from 'react';
import { t } from '../../lib/i18n';
import { cn } from '@/lib/utils';
import { XIcon } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { Button } from '@/components/ui/button';

function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0',
        className,
      )}
      {...props}
    />
  );
}

/**
 * The row, pin or button used last outside menus and dialogs: a menu opened from it is gone by
 * the time its dialog closes.
 */
const ITEM = '[data-node-id], [data-pinned-node-id]';
let lastUsed: HTMLElement | undefined;
if (typeof document !== 'undefined')
  for (const type of ['focusin', 'pointerdown'])
    document.addEventListener(
      type,
      (event) => {
        const target = event.target as HTMLElement | null;
        if (target?.closest?.('[role=dialog], [data-slot=popover-content], [role=menu]')) return;
        const used =
          target?.closest?.<HTMLElement>(ITEM) ??
          target?.closest?.<HTMLElement>('button, input, a, [tabindex]');
        if (used) lastUsed = used;
      },
      true,
    );

/** The same element, or the one drawn for the same item since. */
function again(el: HTMLElement | undefined) {
  if (!el || el.isConnected) return el;
  const id = el.dataset.nodeId ?? el.dataset.pinnedNodeId;
  return id
    ? document.querySelector<HTMLElement>(
        `[data-node-id="${CSS.escape(id)}"], [data-pinned-node-id="${CSS.escape(id)}"]`,
      )
    : undefined;
}

/** Reads the focus while rendering, before an `autoFocus` inside the dialog takes it. */
function Opener({ store }: { store: React.RefObject<HTMLElement | null> }) {
  React.useState(() => {
    store.current = document.activeElement as HTMLElement | null;
  });
  return null;
}

/**
 * Most dialogs open from state, without a trigger, so the way back is remembered here.
 * Render `opener` inside the content and pass `onCloseAutoFocus` to it.
 */
export function useFocusReturn(onCloseAutoFocus?: (event: Event) => void) {
  const store = React.useRef<HTMLElement | null>(null);
  return {
    opener: <Opener store={store} />,
    onCloseAutoFocus: (event: Event) => {
      onCloseAutoFocus?.(event);
      if (event.defaultPrevented) return;
      const now = document.activeElement;
      if (now && now !== document.body) return;
      const from = store.current;
      if (!from) return;
      // Gone, or already given up by a closing menu: the row the menu belongs to.
      const lost = !from.isConnected || from === document.body;
      const target = lost ? again(lastUsed) : from;
      if (!target) return;
      event.preventDefault();
      target.focus({ preventScroll: true });
      // A pin is a frame around its button.
      if (document.activeElement !== target)
        target.querySelector<HTMLElement>('button, a')?.focus({ preventScroll: true });
    },
  };
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean;
}) {
  const back = useFocusReturn(onCloseAutoFocus);
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          'fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-2xl border border-border/60 bg-popover p-6 shadow-dialog transition-[opacity,transform] duration-200 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 sm:max-w-lg',
          className,
        )}
        {...props}
        onCloseAutoFocus={back.onCloseAutoFocus}
      >
        {back.opener}
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="absolute top-5 right-4 flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
          >
            <XIcon />
            <span className="sr-only">{t('Close')}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-2 text-center sm:text-left', className)}
      {...props}
    />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean;
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">{t('Close')}</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('text-sm leading-tight font-semibold', className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-2xs leading-relaxed text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
