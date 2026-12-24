import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { Camera, Download, ExternalLink, Trash2 } from 'lucide-react';
import {
  captureSnapshot,
  deleteSnapshot,
  downloadSnapshot,
  openSnapshot,
  snapshotDB,
  type PageSnapshot,
  type SnapshotFormat,
  type SnapshotPage,
} from '../../lib/bookmarks/snapshots';
import { snapshotSize } from '../../lib/bookmarks/snapshot-size';
import { Sheet, ConfirmDialog } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/field';
import { toast } from './toaster';
import { errorText, readLanguage, t } from '../../lib/i18n';

export function Snapshots({ page, onClose }: { page: SnapshotPage | null; onClose: () => void }) {
  const [items, setItems] = useState<PageSnapshot[]>([]);
  const [format, setFormat] = useState<SnapshotFormat>('mhtml');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState<PageSnapshot>();
  const [query, setQuery] = useState('');
  useEffect(() => {
    const subscription = liveQuery(() =>
      snapshotDB.snapshots.orderBy('createdAt').reverse().toArray(),
    ).subscribe({ next: setItems, error: (e) => setError(String(e)) });
    return () => subscription.unsubscribe();
  }, []);
  const shown = page
    ? items.filter((item) => item.url === page.url || item.bookmarkId === page.id)
    : items;
  const visible = query
    ? shown.filter((item) =>
        `${item.title} ${item.url}`.toLowerCase().includes(query.toLowerCase()),
      )
    : shown;
  const run = async () => {
    if (!page || busy) return;
    setBusy(true);
    setError('');
    try {
      await captureSnapshot(page, format);
      toast.success(t('Snapshot saved.'));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const action = (fn: () => Promise<unknown>) => void fn().catch((e) => setError(String(e)));
  return (
    <>
      <Sheet
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        title={t('Page snapshots')}
        description={page?.title}
      >
        <div className="flex flex-col gap-4 p-4">
          {page && (
            <div className="flex flex-col gap-3">
              <p className="break-all text-xs text-muted-foreground">{page.url}</p>
              <fieldset disabled={busy} className="flex flex-col gap-2">
                <legend className="mb-2 text-xs font-medium">{t('Snapshot format')}</legend>
                {(
                  [
                    [
                      'mhtml',
                      t('HTML archive (MHTML)'),
                      t('Page and loaded resources in one file. Best for offline reading.'),
                    ],
                    [
                      'png',
                      t('Full-page screenshot (PNG)'),
                      t('A full-height image of the loaded page.'),
                    ],
                    [
                      'pdf',
                      t('PDF document'),
                      t('Printable pages with selectable text, using the site’s print layout.'),
                    ],
                  ] as const
                ).map(([value, label, hint]) => (
                  <label
                    key={value}
                    className="flex items-start gap-2 rounded-md border border-border p-2 text-xs"
                  >
                    <input
                      type="radio"
                      name="snapshot-format"
                      value={value}
                      checked={format === value}
                      onChange={() => setFormat(value)}
                      className="mt-0.5 accent-primary"
                    />
                    <span className="flex min-w-0 flex-col gap-1">
                      <span>{label}</span>
                      <span className="text-muted-foreground">{hint}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <p className="text-xs text-muted-foreground">
                {t(
                  'Opens a temporary tab and captures the loaded page. Chrome shows a capture banner. Login walls, unloaded content and video may not be preserved.',
                )}
              </p>
              <Button variant="primary" loading={busy} onClick={() => void run()}>
                <Camera />
                {busy ? t('Capturing page…') : t('Create snapshot')}
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className="break-words text-xs text-destructive-text">
              {errorText(error)}
            </p>
          )}
          {shown.length > 0 && (
            <div className="flex items-center justify-between text-xs">
              <h3 className="font-medium">{t('Saved snapshots')}</h3>
              <span className="text-muted-foreground tabular-nums">
                {query ? t('{0} of {1}', [visible.length, shown.length]) : shown.length} ·{' '}
                {snapshotSize(visible.reduce((sum, item) => sum + item.size, 0))}
              </span>
            </div>
          )}
          {shown.length > 1 && (
            <Input
              type="search"
              aria-label={t('Find a snapshot')}
              placeholder={t('Find a snapshot…')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-7 text-xs"
            />
          )}
          {!shown.length && (
            <p className="text-xs text-muted-foreground">
              {page
                ? t('No snapshots of this page yet.')
                : t('No snapshots yet. Use Page snapshots in a bookmark’s menu to save one.')}
            </p>
          )}
          {shown.length > 0 && !visible.length && (
            <p className="text-xs text-muted-foreground">
              {t('No snapshots match “{0}”.', [query])}
            </p>
          )}
          {visible.map((item) => (
            <article key={item.id} className="flex flex-col gap-2 border-b border-border pb-3">
              <div>
                <p className="break-words text-xs font-medium">{item.title}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {new Date(item.createdAt).toLocaleString(readLanguage())} ·{' '}
                  {item.format.toUpperCase()} · {snapshotSize(item.size)}
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                <Button size="sm" onClick={() => action(() => openSnapshot(item.id))}>
                  <ExternalLink />
                  {t('View snapshot')}
                </Button>
                <Button size="sm" onClick={() => action(() => downloadSnapshot(item))}>
                  <Download />
                  {t('Download')}
                </Button>
                <Button
                  size="sm"
                  icon
                  aria-label={t('Delete snapshot')}
                  onClick={() => setRemoving(item)}
                >
                  <Trash2 />
                </Button>
              </div>
            </article>
          ))}
          {/* About copies that exist, so it follows them rather than splitting search from results. */}
          {visible.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {t(
                'Stored on this device, separately from bookmarks and regular backups. Download copies to keep them after uninstalling the extension.',
              )}
            </p>
          )}
        </div>
      </Sheet>
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => {
          if (!open) setRemoving(undefined);
        }}
        title={t('Delete snapshot?')}
        description={t('This removes the local copy permanently. The bookmark is kept.')}
        destructive
        confirmLabel={t('Delete')}
        onConfirm={() => {
          if (removing) action(() => deleteSnapshot(removing.id));
        }}
      />
    </>
  );
}
