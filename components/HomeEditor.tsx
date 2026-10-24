import { useState } from 'react';
import { temporaryHome } from '../core/home';
import type { TreeNode } from '../core/model';
import type { Command } from '../core/engine';
import { t } from '../lib/i18n';
import { Input } from './ui/input';
import { Button } from './ui/button';

export function HomeEditor({
  node,
  run,
}: {
  node: TreeNode;
  run: (c: Command) => Promise<boolean>;
}) {
  const [url, setUrl] = useState(node.home?.url ?? node.url ?? '');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const trimmed = url.trim();
  const temporary = temporaryHome(trimmed);
  return (
    <details
      open={temporaryHome(node.home?.url ?? '') || undefined}
      className="rounded border p-2 text-[10px]"
    >
      <summary className="cursor-pointer font-medium">{t('Edit saved home')}</summary>
      <div className="mt-2 space-y-2">
        <label className="block space-y-1">
          {t('Home address')}
          <Input
            aria-label={t('Home address')}
            value={url}
            type="url"
            className="h-7 text-xs!"
            onChange={(e) => {
              setUrl(e.target.value);
              setConfirmed(false);
            }}
          />
        </label>
        {temporary && (
          <p className="text-warning">
            {t(
              'This looks like a temporary sign-in address. Choose the application page or explicitly keep this address.',
            )}
          </p>
        )}
        {temporary && (
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            {t('Keep this sign-in address')}
          </label>
        )}
        <div className="flex flex-wrap gap-1">
          {node.url && (
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setUrl(node.url!);
                setConfirmed(false);
              }}
            >
              {t('Use current page as home')}
            </Button>
          )}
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
            {t('Save home address')}
          </Button>
        </div>
      </div>
    </details>
  );
}
