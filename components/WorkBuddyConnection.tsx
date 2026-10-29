import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useEffect, useState } from 'react';
import { Cloud, MonitorSmartphone, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { featureRequest } from '../shared/features';
import {
  CLOUD_INTERVALS,
  WORK_BUDDY_LOCAL_URL,
  type WorkBuddyRegistry,
  parseWorkBuddyConnection,
  type WorkBuddyConnection as Connection,
} from '../core/workbuddy-sync';
import { Input } from './ui/input';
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
  error: string | null;
  cloudIntervalMinutes: number;
  local: {
    enabled: boolean;
    hasKey: boolean;
    deliveredDays: number;
    lastDeliveredAt: number | null;
    error: string | null;
  };
};
const intervalLabel = (minutes: number) =>
  minutes < 60
    ? t('15 minutes')
    : minutes === 60
      ? t('1 hour')
      : minutes === 180
        ? t('3 hours')
        : t('24 hours');
const when = (at: number | null) => (at ? new Date(at).toLocaleString(readLanguage()) : '—');

/** Work Buddy delivery: over the local bridge on this PC and through the cloud, switched separately. */
export function WorkBuddyConnection() {
  const [registry, setRegistry] = useState<WorkBuddyRegistry>();
  const [pending, setPending] = useState<Connection>();
  const [status, setStatus] = useState<Status>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [accessKey, setAccessKey] = useState('');
  const refresh = () =>
    featureRequest<Status>({ type: 'workBuddyStatus' })
      .then((value) => {
        setStatus(value);
        setError('');
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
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
        )}{' '}
        {t('The two ways below are independent: use either one or both.')}
      </p>

      <section aria-label={t('Work Buddy on this PC')} className="space-y-2 rounded-lg border p-3">
        <div className="flex items-center justify-between gap-2">
          <strong className="flex min-w-0 items-center gap-2">
            <MonitorSmartphone size={14} className="shrink-0" />
            {t('Work Buddy on this PC')}
          </strong>
          <Switch
            aria-label={t('Deliver browser activity to Work Buddy on this PC')}
            checked={!!status?.local.enabled}
            disabled={busy || !status?.local.hasKey}
            onCheckedChange={(enabled) =>
              void run(() =>
                featureRequest({ type: 'workBuddyConfigureLocal', config: { enabled } }),
              )
            }
          />
        </div>
        <Badge variant="secondary" className="gap-1 text-[10px] font-normal">
          <WifiOff className="size-3" />
          {t('Local · no internet')}
        </Badge>
        <p className="text-muted-foreground">
          {t(
            'Paste the access key from Work Buddy → Settings → Browser extension. Activity is delivered over the local bridge while both apps run; nothing leaves this PC and no cloud quota is used.',
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <Input
            type="password"
            autoComplete="off"
            className="h-7 min-w-0 flex-1 basis-40 text-xs"
            aria-label={t('Extension access key')}
            placeholder={status?.local.hasKey ? '••••••••' : t('Extension access key')}
            value={accessKey}
            onChange={(e) => setAccessKey(e.target.value)}
          />
          <Button
            size="xs"
            disabled={busy || (!accessKey.trim() && !status?.local.hasKey)}
            onClick={() => {
              const permission = chrome.permissions.request({
                origins: [`${WORK_BUDDY_LOCAL_URL}/*`],
              });
              void run(async () => {
                if (!(await permission)) throw Error('Allow access to Work Buddy on this PC first');
                await featureRequest({
                  type: 'workBuddyConfigureLocal',
                  config: { enabled: true, ...(accessKey.trim() ? { accessKey } : {}) },
                });
                setAccessKey('');
              });
            }}
          >
            {t('Connect to Work Buddy on this PC')}
          </Button>
        </div>
        {status?.local.hasKey && (
          <p className="text-muted-foreground">
            {t('Last delivered')}: {when(status.local.lastDeliveredAt)}
          </p>
        )}
        {status?.local.error && (
          <p role="alert" className="text-destructive">
            {errorText(status.local.error)}
          </p>
        )}
      </section>

      <section aria-label={t('Cloud sync')} className="space-y-2 rounded-lg border p-3">
        <div className="flex items-center justify-between gap-2">
          <strong className="flex min-w-0 items-center gap-2">
            <Cloud size={14} className="shrink-0" />
            {t('Cloud sync')}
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
            'Reaches Work Buddy through the internet, also on another PC. Convex keeps only a backup copy.',
          )}
        </p>
        {status?.hasKey && (
          <>
            <div className="flex items-center justify-between gap-2">
              <span>{t('Cloud backup every')}</span>
              <Select
                disabled={busy}
                value={String(status.cloudIntervalMinutes)}
                onValueChange={(value) =>
                  void run(() =>
                    featureRequest({
                      type: 'workBuddyConfigure',
                      config: {
                        enabled: status.enabled,
                        siteUrl: status.siteUrl,
                        deviceId: status.deviceId,
                        cloudIntervalMinutes: Number(value),
                      },
                    }),
                  )
                }
              >
                <SelectTrigger className="compact-select w-32" aria-label={t('Cloud backup every')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CLOUD_INTERVALS.map((minutes) => (
                    <SelectItem key={minutes} value={String(minutes)}>
                      {intervalLabel(minutes)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="break-all text-muted-foreground">
              {t('Paired PC')}: {status.deviceId}
              <br />
              {t('Last synced')}: {when(status.lastSyncedAt)}
            </p>
          </>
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
        <p className="text-[10px] text-muted-foreground">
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
