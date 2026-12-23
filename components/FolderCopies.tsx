import { useMemo, useState } from 'react';
import { copiedFolders } from '../core/tidy';
import type { Command } from '../core/engine';
import { displayPath, type State } from '../core/model';
import { t } from '../lib/i18n';
import { Button } from './ui/button';

/** Folders Chrome repeated at the top of a workspace, offered for merging into the originals. */
export function FolderCopies({
  state,
  run,
}: {
  state: State;
  run: (c: Command) => Promise<boolean>;
}) {
  const found = useMemo(() => copiedFolders(state), [state]);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  if (!found.length) return null;
  const chosen = found.filter((x) => !skipped.has(x.copy.id));
  return (
    <section
      aria-label={t('Repeated folders')}
      className="min-w-0 space-y-2 rounded border p-2 text-xs"
    >
      <h3 className="font-medium">{t('Repeated folders: {0}', [found.length])}</h3>
      <p className="text-[11px] text-muted-foreground">
        {t(
          'These folders at the top repeat ones you keep elsewhere. Their tabs go back into the original folders, and links already there are not doubled. No tab closes.',
        )}
      </p>
      <div className="max-h-60 space-y-1 overflow-y-auto">
        {found.map(({ copy, original, tabs }) => (
          <label key={copy.id} className="flex min-w-0 items-start gap-2 text-[11px]">
            <input
              type="checkbox"
              className="mt-0.5 shrink-0"
              disabled={busy}
              checked={!skipped.has(copy.id)}
              onChange={() =>
                setSkipped((old) => {
                  const next = new Set(old);
                  if (!next.delete(copy.id)) next.add(copy.id);
                  return next;
                })
              }
            />
            <span className="min-w-0 break-words">
              {copy.title} · {t('{0} tabs', [tabs])}
              <span className="block text-muted-foreground">
                → {displayPath(state, original.id)}
              </span>
            </span>
          </label>
        ))}
      </div>
      <Button
        size="xs"
        disabled={busy || !chosen.length}
        onClick={async () => {
          setBusy(true);
          await run({ type: 'mergeCopies', ids: chosen.map((x) => x.copy.id) });
          setBusy(false);
        }}
      >
        {busy ? t('Working…') : t('Put folders back: {0}', [chosen.length])}
      </Button>
    </section>
  );
}
