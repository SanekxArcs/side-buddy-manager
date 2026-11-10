import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  downloadSnapshot,
  snapshotDB,
  type PageSnapshot,
} from '../../lib/bookmarks/snapshots';
import { snapshotSize } from '../../lib/bookmarks/snapshot-size';
import { errorText, readLanguage, t } from '../../lib/i18n';
import './style.css';

function Viewer() {
  const [snapshot, setSnapshot] = useState<PageSnapshot>();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    document.title = `${t('Page snapshot')} · Side Buddy Manager`;
    let alive = true;
    let objectUrl = '';
    void (async () => {
      const id = new URLSearchParams(location.search).get('id') ?? '';
      const [meta, file] = await Promise.all([
        snapshotDB.snapshots.get(id),
        snapshotDB.files.get(id),
      ]);
      if (!meta || !file) throw Error(t('Snapshot not found. It may have been deleted.'));
      if (!alive) return;
      objectUrl = URL.createObjectURL(meta.format === 'mhtml' ? file.preview : file.content);
      setSnapshot(meta);
      setUrl(objectUrl);
      document.title = `${meta.title} · ${t('Page snapshot')}`;
    })().catch((e) => {
      if (alive) setError(String(e));
    });
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, []);
  return (
    <main>
      <header>
        <div>
          <p className="brand">Side Buddy Manager · {t('Page snapshot')}</p>
          <h1>{snapshot?.title ?? t('Loading…')}</h1>
          {snapshot && (
            <>
              <p>
                {new Date(snapshot.createdAt).toLocaleString(readLanguage())} · {snapshot.format.toUpperCase()} ·{' '}
                {snapshotSize(snapshot.size)}
              </p>
              <a href={snapshot.capturedUrl} target="_blank" rel="noreferrer">
                {snapshot.capturedUrl}
              </a>
            </>
          )}
        </div>
        {snapshot && (
          <button onClick={() => void downloadSnapshot(snapshot).catch((e) => setError(String(e)))}>
            {t('Download')}
          </button>
        )}
      </header>
      {error && <p role="alert">{errorText(error)}</p>}
      {snapshot?.format === 'mhtml' && (
        <p className="notice">
          {t(
            'Preview captured with the archive. Download the MHTML file and open it in Chrome or Edge to read the full saved page offline.',
          )}
        </p>
      )}
      {url &&
        (snapshot?.format === 'pdf' ? (
          <iframe title={t('PDF snapshot')} src={url} />
        ) : (
          <img alt={snapshot?.title} src={url} />
        ))}
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<Viewer />);
