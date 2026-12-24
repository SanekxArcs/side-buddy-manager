import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Eraser, Pencil } from 'lucide-react';
import { temporaryHome } from '../core/home';
import type { TreeNode } from '../core/model';
import type { Command } from '../core/engine';
import { t } from '../lib/i18n';
import { Input } from './ui/input';
import { Button } from './ui/button';

/**
 * The Saved address action column. Its actions, then Edit and Forget; Edit swaps the
 * column for the address field in place, so only field, Cancel and Save show while editing.
 */
export function HomeEditor({
  node,
  run,
  note,
  actions,
  busy: menuBusy = false,
}: {
  node: TreeNode;
  run: (c: Command) => Promise<boolean>;
  /** The state line; hidden while editing, where the field shows the address itself. */
  note?: ReactNode;
  actions?: ReactNode;
  busy?: boolean;
}) {
  const saved = node.home?.url ?? node.url ?? '';
  // A temporary sign-in address needs a decision, so its editor starts open.
  const [open, setOpen] = useState(() => temporaryHome(saved));
  const [url, setUrl] = useState(saved);
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const refocus = useRef(false);
  const trimmed = url.trim();
  const temporary = temporaryHome(trimmed);
  const busy = menuBusy || saving;
  // Saving the address unchanged does nothing, unless it confirms keeping a sign-in address.
  const unchanged = trimmed === (node.home?.url ?? '') && !(temporary && confirmed);
  const blocked = busy || !trimmed || unchanged || (temporary && !confirmed);
  const field = `home-${node.id}`;

  const close = () => {
    // Closing removes the focused control, so focus goes back to Edit instead of the page.
    refocus.current = !!form.current?.contains(document.activeElement);
    setOpen(false);
  };
  useEffect(() => {
    if (open || !refocus.current) return;
    refocus.current = false;
    trigger.current?.focus();
  }, [open]);
  // Esc in the editor closes the editor, not the whole menu (the popover listens on document).
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !form.current?.contains(event.target as Node)) return;
      event.stopPropagation();
      event.preventDefault();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  if (!open)
    return (
      <>
        {note}
        <div className="flex flex-col gap-1">
          {actions}
          <button
            ref={trigger}
            type="button"
            className="menu-action"
            disabled={busy}
            onClick={() => {
              // Start from the address as it is now; it may have changed since the last edit.
              setUrl(node.home?.url ?? node.url ?? '');
              setConfirmed(false);
              setOpen(true);
            }}
          >
            <Pencil />
            {t('Edit saved address')}
          </button>
          <button
            type="button"
            className="menu-action menu-action-destructive"
            disabled={busy}
            onClick={() => void run({ type: 'forgetPlace', id: node.id })}
          >
            <Eraser />
            {t('Forget saved address')}
          </button>
        </div>
      </>
    );
  return (
    <form
      ref={form}
      id={field}
      className="flex flex-col gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        if (blocked) return;
        setSaving(true);
        try {
          const ok = await run({
            type: 'setHome',
            id: node.id,
            url: trimmed,
            allowTemporary: temporary && confirmed,
          });
          if (ok) close();
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="menu-field">
        <label htmlFor={`${field}-url`}>{t('Address')}</label>
        <Input
          id={`${field}-url`}
          value={url}
          type="url"
          autoFocus={!temporary}
          className="menu-input"
          onChange={(e) => {
            setUrl(e.target.value);
            setConfirmed(false);
          }}
        />
      </div>
      {temporary && (
        <>
          <p className="menu-note text-warning-text">
            {t(
              'This looks like a temporary sign-in address. Choose the application page or explicitly keep this address.',
            )}
          </p>
          <label className="flex min-h-7 items-center gap-2 text-xs">
            <input
              type="checkbox"
              className="select-check size-3.5"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            {t('Keep this sign-in address')}
          </label>
        </>
      )}
      <div className="flex justify-end gap-1">
        <Button type="button" size="xs" variant="ghost" disabled={saving} onClick={close}>
          {t('Cancel')}
        </Button>
        {/* Disabled primary reads as off, as the bulk Move button does: outline, muted text. */}
        <Button
          type="submit"
          size="xs"
          variant={blocked ? 'outline' : 'default'}
          className="disabled:text-muted-foreground disabled:opacity-100"
          disabled={blocked}
        >
          {t('Save')}
        </Button>
      </div>
    </form>
  );
}
