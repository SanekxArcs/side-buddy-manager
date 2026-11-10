type AlarmsApi = Pick<typeof chrome.alarms, 'get' | 'create'>;

/** Creates each periodic alarm only when missing or when its period changed; re-creating resets the timer. */
export async function ensureAlarms(api: AlarmsApi, specs: Record<string, number>) {
  for (const [name, periodInMinutes] of Object.entries(specs)) {
    const existing = await api.get(name);
    if (existing?.periodInMinutes !== periodInMinutes) await api.create(name, { periodInMinutes });
  }
}
