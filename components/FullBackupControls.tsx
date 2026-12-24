import { useEffect, useRef, useState } from 'react';
import { featureRequest } from '../shared/features';
import {
  MAX_FULL_BACKUP_BYTES,
  TRANSFER_CHARS,
  parseFullBackup,
  type BackupPreferences,
} from '../core/full-backup-format';
import { readBackupPreferences } from '../lib/backup-preferences';
import { t, errorText, readLanguage, useLanguage } from '../lib/i18n';
import { Button } from './ui/button';

type Preview = {
  workspaces: number;
  folders: number;
  tabs: number;
  rules: number;
  snapshots: number;
  trash: number;
  history: number;
  intervals: number;
  summaries: number;
  tasks?: number;
  hasApiKey: boolean;
  createdAt: number;
  appVersion: string;
  access: { bookmarks: boolean; gemini: boolean };
};
const release = (id: string) =>
  featureRequest({ type: 'fullBackupRelease', id }).catch(() => undefined);
export function FullBackupControls({
  incomingFile,
  onConsumed,
}: {
  incomingFile?: File;
  onConsumed?: () => void;
}) {
  useLanguage();
  const [includeApiKey, setIncludeApiKey] = useState(false);
  const [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(''),
    [error, setError] = useState('');
  const [preview, setPreview] = useState<(Preview & { id: string }) | null>(null);
  const [confirmed, setConfirmed] = useState(false),
    [restored, setRestored] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    job = useRef<string | undefined>(undefined);
  useEffect(
    () => () => {
      if (job.current) void release(job.current);
    },
    [],
  );
  async function exportAll() {
    setBusy(true);
    setError('');
    setProgress(t('Preparing full backup…'));
    let id: string | undefined;
    try {
      const result = await featureRequest<{ id: string; parts: number }>({
        type: 'fullBackupExport',
        preferences: readBackupPreferences(),
        includeApiKey,
      });
      id = result.id;
      const chunks: string[] = [];
      for (let index = 0; index < result.parts; index++) {
        chunks.push(await featureRequest<string>({ type: 'fullBackupChunk', id, index }));
        setProgress(t('Backup part {0} of {1}', [index + 1, result.parts]));
      }
      // Join before Blob creation so UTF-16 surrogate pairs split across chunks stay intact.
      const blob = new Blob([chunks.join('')], { type: 'application/json' });
      const url = URL.createObjectURL(blob),
        link = document.createElement('a');
      link.href = url;
      link.download = `nested-tabs-full-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setProgress(t('Full backup downloaded. Keep this file private.'));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setProgress('');
    } finally {
      if (id) await release(id);
      setBusy(false);
    }
  }
  async function inspect(file: File) {
    setBusy(true);
    setError('');
    setPreview(null);
    setConfirmed(false);
    setProgress(t('Checking full backup…'));
    if (job.current) {
      await release(job.current);
      job.current = undefined;
    }
    try {
      if (file.size > MAX_FULL_BACKUP_BYTES) throw Error('Full backup exceeds 256 MB.');
      const text = await file.text();
      parseFullBackup(text);
      const parts = Math.ceil(text.length / TRANSFER_CHARS);
      const { id } = await featureRequest<{ id: string }>({
        type: 'fullBackupUpload',
        parts,
        chars: text.length,
      });
      job.current = id;
      for (let index = 0; index < parts; index++)
        await featureRequest({
          type: 'fullBackupUploadChunk',
          id,
          index,
          text: text.slice(index * TRANSFER_CHARS, (index + 1) * TRANSFER_CHARS),
        });
      const value = await featureRequest<Preview>({ type: 'fullBackupPreview', id });
      setPreview({ ...value, id });
      setProgress('');
    } catch (e) {
      if (job.current) await release(job.current);
      job.current = undefined;
      setError(e instanceof Error ? e.message : String(e));
      setProgress('');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (incomingFile) {
      void inspect(incomingFile);
      onConsumed?.();
    }
  }, [incomingFile]);
  async function restore() {
    if (!preview || !confirmed) return;
    setBusy(true);
    setError('');
    setProgress(t('Restoring full backup…'));
    try {
      await featureRequest<{ id: string; preferences: BackupPreferences }>({
        type: 'fullBackupRestore',
        id: preview.id,
        confirmed: true,
        currentPreferences: readBackupPreferences(),
      });
      // Hydrate on the next panel load before React can overwrite restored preferences.
      job.current = undefined;
      setRestored(true);
      setPreview(null);
      setProgress(t('Full backup restored. Reload the panel to continue.'));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setProgress('');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="settings-card space-y-2 px-3 py-2 [&>*]:border-t-0!"
      aria-label={t('Full backup')}
    >
      <div className="space-y-1">
        <h3 className="text-xs font-medium">{t('Full backup')}</h3>
        <p className="text-2xs leading-snug text-muted-foreground">
          {t(
            'Everything in one file: workspaces, tabs, folders, notes, rules, tasks and habits, snapshots, trash, tracker and work day history, AI recaps and settings.',
          )}
        </p>
      </div>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="select-check size-4"
          checked={includeApiKey}
          disabled={busy || restored}
          onChange={(e) => setIncludeApiKey(e.target.checked)}
        />
        {t('Include Gemini API key')}
      </label>
      <p className="text-2xs leading-snug text-muted-foreground">
        {includeApiKey
          ? t(
              'The file is not encrypted. It may contain private URLs, notes and your API key. Keep it private.',
            )
          : t('The file is not encrypted. It may contain private URLs and notes. Keep it private.')}
      </p>
      <div className="grid grid-cols-1 gap-2">
        <Button
          size="xs"
          className="h-7"
          disabled={busy || restored}
          onClick={() => void exportAll()}
        >
          {t('Export everything')}
        </Button>
        <Button
          size="xs"
          variant="outline"
          className="h-7"
          disabled={busy || restored}
          onClick={() => input.current?.click()}
        >
          {t('Restore full backup')}
        </Button>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept="application/json,.json"
        aria-label={t('Full backup file')}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void inspect(file);
        }}
      />
      {preview && (
        <div className="space-y-2 rounded border p-2">
          <p>
            {t('Backup from {0} · v{1}', [
              new Date(preview.createdAt).toLocaleString(readLanguage()),
              preview.appVersion,
            ])}
          </p>
          <p>
            {t('{0} workspaces · {1} folders · {2} tabs · {3} rules', [
              preview.workspaces,
              preview.folders,
              preview.tabs,
              preview.rules,
            ])}
          </p>
          <p>
            {t('{0} snapshots · {1} trash items · {2} undo/redo entries', [
              preview.snapshots,
              preview.trash,
              preview.history,
            ])}
          </p>
          <p>
            {t('{0} tracker intervals · {1} AI recaps', [preview.intervals, preview.summaries])}
          </p>
          {!!preview.tasks && <p>{t('{0} tasks and habits', [preview.tasks])}</p>}
          <p>{preview.hasApiKey ? t('API key included') : t('No API key in this file')}</p>
          <p className="text-muted-foreground">
            {t(
              'Restoring replaces extension data and settings. Current Chrome tabs stay open. Previously open tabs are restored as saved links.',
            )}
          </p>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="select-check size-4"
              checked={confirmed}
              disabled={busy}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            {t('I reviewed this backup and want to replace my extension data.')}
          </label>
          <div className="flex flex-wrap gap-2">
            <Button size="xs" disabled={busy || !confirmed} onClick={() => void restore()}>
              {t('Confirm full restore')}
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() => {
                void release(preview.id);
                job.current = undefined;
                setPreview(null);
              }}
            >
              {t('Cancel')}
            </Button>
          </div>
        </div>
      )}
      {progress && (
        <p role="status" className="text-2xs">
          {progress}
        </p>
      )}
      {error && (
        <p role="alert" className="text-2xs text-destructive-text">
          {errorText(error)}
        </p>
      )}
      {restored && (
        <Button size="xs" onClick={() => location.reload()}>
          {t('Reload panel')}
        </Button>
      )}
      <p className="text-2xs text-muted-foreground">
        {t(
          'Chrome cookies, passwords, page contents and native bookmarks are outside this backup. Chrome permissions must be granted again on a new browser.',
        )}
      </p>
    </section>
  );
}

/** Downloads counts for a bug report; it sits with the other maintenance tools. */
export function DiagnosticsButton() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  return (
    <>
      <Button
        variant="outline"
        size="xs"
        className="h-7"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError('');
          try {
            const data = await featureRequest({ type: 'fullBackupDiagnostics' });
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
            );
            const link = document.createElement('a');
            link.href = url;
            link.download = 'nested-tabs-diagnostics.json';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 60000);
            setNote(
              t(
                'Diagnostics downloaded. Contains counts only, without credentials or browsing content.',
              ),
            );
          } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {t('Download diagnostics')}
      </Button>
      {note && (
        <p role="status" className="text-2xs">
          {note}
        </p>
      )}
      {error && (
        <p role="alert" className="text-2xs text-destructive-text">
          {errorText(error)}
        </p>
      )}
    </>
  );
}
