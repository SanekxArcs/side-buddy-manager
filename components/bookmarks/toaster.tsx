import { useSyncExternalStore } from 'react';
import { X } from 'lucide-react';
import { Button } from './ui/button';
import { errorOf, t } from '../../lib/i18n';
type Options = {
  description?: string;
  duration?: number;
  action?: { label: string; onClick: () => unknown };
};
type Notice = Options & { id: number; title: string; error?: boolean };
let notices: Notice[] = [];
let serial = 0;
const listeners = new Set<() => void>();
const publish = () => listeners.forEach((fn) => fn());
const remove = (id: number) => {
  notices = notices.filter((n) => n.id !== id);
  publish();
};
function show(title: string, options: Options = {}, error = false) {
  const id = ++serial;
  notices = [...notices, { id, title, ...options, error }].slice(-3);
  publish();
  // Undo gets a little longer than plain messages, then the toast gets out of the way.
  setTimeout(() => remove(id), options.duration ?? (options.action ? 10000 : 5000));
  return id;
}
export const toast = Object.assign(show, {
  success: show,
  error: (title: string, options?: Options) => show(title, options, true),
  info: show,
});
export function Toaster() {
  const list = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => notices,
  );
  return (
    <div className="fixed bottom-12 left-2 right-2 z-[80] space-y-1" aria-live="polite">
      {list.map((n) => (
        <div
          key={n.id}
          role={n.error ? 'alert' : 'status'}
          className="rounded-lg border bg-popover px-2.5 py-2 text-xs shadow-lg"
        >
          <div className="flex items-start gap-1.5">
            <div className="min-w-0 flex-1">
              <p className={n.error ? 'font-medium text-destructive-text' : 'font-medium'}>
                {n.title}
              </p>
              {n.description && (
                <p className="mt-0.5 break-words text-muted-foreground">{n.description}</p>
              )}
            </div>
            {n.action && (
              <Button
                size="sm"
                className="shrink-0"
                onClick={async () => {
                  try {
                    await n.action!.onClick();
                    remove(n.id);
                  } catch (e) {
                    toast.error(errorOf(e));
                  }
                }}
              >
                {n.action.label}
              </Button>
            )}
            <Button
              icon
              size="sm"
              variant="ghost"
              className="shrink-0"
              aria-label={t('Dismiss message')}
              onClick={() => remove(n.id)}
            >
              <X />
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
