/**
 * Work Buddy sync was removed. Older installs may still hold its alarm, its connection (with the
 * write key), its project cache and access to the Convex site; clear them once at startup.
 */
const CONNECTION = 'workBuddyActivityConnection';

export async function removeWorkBuddy(
  api: Pick<typeof chrome, 'alarms' | 'storage' | 'permissions'> = chrome,
) {
  await api.alarms.clear('workbuddy-sync');
  const stored = await api.storage.local.get(null);
  const keys = Object.keys(stored).filter(
    (key) => key === CONNECTION || key.startsWith('workBuddyProjects:'),
  );
  const siteUrl = (stored[CONNECTION] as { siteUrl?: unknown } | undefined)?.siteUrl;
  if (typeof siteUrl === 'string' && /^https:\/\/[^/]+\.convex\.site$/.test(siteUrl))
    await api.permissions.remove({ origins: [siteUrl + '/*'] }).catch(() => false);
  if (keys.length) await api.storage.local.remove(keys);
}
