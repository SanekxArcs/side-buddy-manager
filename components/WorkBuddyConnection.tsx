import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useEffect, useState } from 'react';
import { Cloud, RefreshCw, Wifi } from 'lucide-react';
import { featureRequest } from '../shared/features';
import {
  type WorkBuddyRegistry,
  parseWorkBuddyConnection,
  type WorkBuddyConnection as Connection,
} from '../core/workbuddy-sync';
import { t, errorText, readLanguage } from '../lib/i18n';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Switch } from './ui/switch';

type Status = {
  enabled: boolean;
  siteUrl: string;
  deviceId: string;
  sourceId: string;
  hasKey: boolean;
  syncing: boolean;
  lastSyncedAt: number | null;
  nextCloudAt: number | null;
  error: string | null;
};
const when = (at: number | null) => (at ? new Date(at).toLocaleString(readLanguage()) : '—');

/** Work Buddy backup: a once-a-day copy of recorded activity in your own Convex deployment. */
export function WorkBuddyConnection() {
  const [registry, setRegistry] = useState<WorkBuddyRegistry>();
  const [pending, setPending] = useState<Connection>();
  const [status, setStatus] = useState<Status>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = () =>
    featureRequest<Status>({ type: 'workBuddyStatus' })
      .then((value) => {
        setStatus(value);
        setError('');
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  useEffect(() => {
    void refresh();
    // Status changes only when a sync runs; a slow poll catches the daily upload finishing.
    const timer = setInterval(() => void refresh(), 30000);
    return () => clearInterval(timer);
  }, []);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const importConnection = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      void run(async () => {
        if (file.size > 16384) throw Error('Connection file is too large');
        const config = parseWorkBuddyConnection(await file.text());
        const site = new URL(config.siteUrl);
        if (
          site.protocol !== 'https:' ||
          !/^[a-z0-9-]+(?:\.[a-z0-9-]+)?\.convex\.site$/.test(site.hostname)
        )
          throw Error('Invalid Work Buddy server');
        setPending(config);
      });
    };
    input.click();
  };
  return (
    <section className="space-y-3 text-xs" aria-label={t('Work Buddy connection')}>
      <p className="text-[11px] text-muted-foreground">
        {t(
          'Share recorded browser activity and project labels with your Work Buddy daily timeline. Query strings and fragments are removed. No page content is sent.',
        )}
      </p>

      <section aria-label={t('Cloud backup')} className="space-y-2 rounded-lg border p-3">
        <div className="flex items-center justify-between gap-2">
          <strong className="flex min-w-0 items-center gap-2">
            <Cloud size={14} className="shrink-0" />
            {t('Cloud backup')}
          </strong>
          <Switch
            aria-label={t('Send browser activity to Work Buddy')}
            checked={!!status?.enabled}
            disabled={busy || !status?.hasKey}
            onCheckedChange={(enabled) =>
              void run(() =>
                featureRequest({
                  type: 'workBuddyConfigure',
                  config: { enabled, siteUrl: status!.siteUrl, deviceId: status!.deviceId },
                }),
              )
            }
          />
        </div>
        <Badge variant="secondary" className="gap-1 text-[10px] font-normal">
          <Wifi className="size-3" />
          {t('Internet · Convex')}
        </Badge>
        <p className="text-muted-foreground">
          {t(
            'Once a day, retained activity is copied to your own Convex deployment, where Work Buddy can read it on any PC. Sync now uploads immediately.',
          )}
        </p>
        {status?.hasKey && (
          <p className="break-all text-muted-foreground">
            {t('Paired PC')}: {status.deviceId}
            <br />
            {t('Last synced')}: {when(status.lastSyncedAt)}
            {status.enabled && (
              <>
                <br />
                {t('Next backup')}: {status.syncing ? t('Syncing…') : when(status.nextCloudAt)}
              </>
            )}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="xs" variant="outline" disabled={busy} onClick={importConnection}>
            {t('Import Work Buddy connection')}
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={busy || !status?.enabled}
            onClick={() => void run(() => featureRequest({ type: 'workBuddySync' }))}
          >
            <RefreshCw size={12} />
            {t('Sync now')}
          </Button>
        </div>
        {pending && (
          <div className="space-y-2">
            <p className="break-all">{new URL(pending.siteUrl).hostname}</p>
            <Button
              size="xs"
              disabled={busy}
              onClick={() => {
                const permission = chrome.permissions.request({
                  origins: [new URL(pending.siteUrl).origin + '/*'],
                });
                void run(async () => {
                  if (!(await permission)) throw Error('Server access was not granted');
                  await featureRequest({ type: 'workBuddyConfigure', config: pending });
                  setPending(undefined);
                });
              }}
            >
              {t('Connect and allow server access')}
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setPending(undefined)}>
              {t('Cancel')}
            </Button>
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          {t(
            'Import .env.workbuddy-sync from your PC. Its write key stays in this extension profile; it is not included in the build or backups. Local deletions update the cloud copy on the next successful sync. Cloud retention is at most 90 days.',
          )}
        </p>
        {status?.enabled && (
          <details className="space-y-2">
            <summary className="cursor-pointer font-medium">{t('Shared project links')}</summary>
            <p className="text-muted-foreground">
              {t(
                'Link browser folders to Work Buddy projects. Links are shared across both apps and survive folder renames. Only folder labels are shared.',
              )}
            </p>
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  setRegistry(
                    await featureRequest<WorkBuddyRegistry>({ type: 'workBuddyProjects' }),
                  );
                })
              }
            >
              {t('Refresh projects')}
            </Button>
            {registry && !registry.workProjects.length && (
              <p>{t('Sync Work Buddy on your PC first to share its projects.')}</p>
            )}
            {registry?.browserProjects
              .filter((p) => p.sourceId === status.sourceId && !p.archived)
              .map((p) => {
                const link = registry.links.find(
                  (l) => l.browserSourceId === p.sourceId && l.browserProjectId === p.id,
                );
                return (
                  <div className="space-y-1" key={p.id}>
                    <p className="break-words">{p.name}</p>
                    <Select
                      disabled={busy}
                      value={link?.projectId ?? 'none'}
                      onValueChange={(projectId) =>
                        void run(async () => {
                          setRegistry(
                            await featureRequest<WorkBuddyRegistry>({
                              type: 'workBuddyProjectLink',
                              link: {
                                browserProjectId: p.id,
                                projectId: projectId === 'none' ? null : projectId,
                                expectedRevision: link?.revision ?? 0,
                              },
                            }),
                          );
                        })
                      }
                    >
                      <SelectTrigger
                        className="compact-select w-full"
                        aria-label={t('Work Buddy project')}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t('No shared link')}</SelectItem>
                        {registry.workProjects
                          .filter((p) => !p.archived)
                          .map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
          </details>
        )}
        {status?.error && (
          <p role="alert" className="text-destructive">
            {errorText(status.error)}
          </p>
        )}
      </section>
      {error && (
        <p role="alert" className="text-destructive">
          {errorText(error)}
        </p>
      )}
    </section>
  );
}
