import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { temporaryHome } from '../core/home';
import type { TreeNode } from '../core/model';
import type { Command } from '../core/engine';
import { t } from '../lib/i18n';
import { Input } from './ui/input';
import { Button } from './ui/button';

/** One action in the Saved address column that opens the address field in place. */
export function HomeEditor({
  node,
  run,
}: {
  node: TreeNode;
  run: (c: Command) => Promise<boolean>;
}) {
  // A temporary sign-in address needs a decision, so its editor starts open.
  const [open, setOpen] = useState(() => temporaryHome(node.home?.url ?? ''));
  const [url, setUrl] = useState(node.home?.url ?? node.url ?? '');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const trimmed = url.trim();
  const temporary = temporaryHome(trimmed);
  const field = `home-${node.id}`;
  if (!open)
    return (
      <button type="button" className="menu-action" onClick={() => setOpen(true)}>
        <Pencil />
        {t('Edit saved address')}
      </button>
    );
  return (
    <div className="flex flex-col gap-1">
      <div className="menu-field">
        <label htmlFor={field}>{t('Address')}</label>
        <Input
          id={field}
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
          <p className="menu-note text-warning">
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
        <Button size="xs" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
          {t('Cancel')}
        </Button>
        <Button
          size="xs"
          disabled={busy || !trimmed || (temporary && !confirmed)}
          onClick={async () => {
            setBusy(true);
            try {
              await run({
                type: 'setHome',
                id: node.id,
                url: trimmed,
                allowTemporary: temporary && confirmed,
              });
            } finally {
              setBusy(false);
            }
          }}
        >
          {t('Save')}
        </Button>
      </div>
    </div>
  );
}
