import { t } from '../lib/i18n';
import { cn } from '../lib/utils';
import { Button } from './ui/button';

/** The question before something recorded is deleted for good, in place of its button. */
export function ConfirmDelete({
  title,
  note,
  action,
  busy,
  onConfirm,
  onCancel,
  className,
}: {
  title: string;
  note?: string;
  action: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={title}
      className={cn('space-y-2 rounded-lg border border-destructive/30 p-2.5', className)}
    >
      <p className="text-xs font-medium">{title}</p>
      {note && <p className="text-[11px] text-muted-foreground">{note}</p>}
      <div className="flex gap-1">
        <Button size="xs" variant="destructive" disabled={busy} onClick={onConfirm}>
          {action}
        </Button>
        {/* The safe choice takes focus, so the question is announced and Enter cannot delete. */}
        <Button size="xs" variant="ghost" autoFocus onClick={onCancel}>
          {t('Cancel')}
        </Button>
      </div>
    </div>
  );
}
