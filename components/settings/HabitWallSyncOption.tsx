import { useEffect, useState } from 'react';
import { t } from '../../lib/i18n';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  callHabitWall,
  failure,
  HABIT_WALL_NOW,
  HABIT_WALL_STATUS,
  syncError,
} from '../../core/habit-wall-sync';
import { Switch } from '../ui/switch';
import {
  requestHabitWallAccess,
  setHabitWallSync,
  useHabitWallStatus,
  useHabitWallSync,
} from '../../lib/use-tasks';
import { SettingOption } from './SettingOption';

/**
 * Sync with Habit Wall, the Windows desktop app: a switch, the pairing code from Habit Wall's
 * settings, and how the last sync went. The worker syncs every minute and after each change.
 */
export function HabitWallSyncOption({ setError }: { setError: (message: string) => void }) {
  const sync = useHabitWallSync();
  const status = useHabitWallStatus();
  const [code, setCode] = useState(sync.code);
  const [checking, setChecking] = useState(false);
  useEffect(() => setCode(sync.code), [sync.code]);

  const toggle = async (enabled: boolean) => {
    // Chrome asks once; without access the worker can't reach Habit Wall.
    if (enabled && !(await requestHabitWallAccess().catch(() => false))) {
      setError('Sync with Habit Wall stays off because Chrome did not allow the connection.');
      return;
    }
    await setHabitWallSync({ ...sync, enabled }).catch(() =>
      setError('Could not change Tasks. Please try again.'),
    );
  };
  const saveCode = () => {
    const next = code.trim().toUpperCase();
    if (next === sync.code) return;
    void setHabitWallSync({ ...sync, code: next }).catch(() =>
      setError('Could not change Tasks. Please try again.'),
    );
  };
  /**
   * Checks the connection from this page, where Chrome can ask about the local network, then
   * has the worker sync. The answer shows at once instead of after the next minute.
   */
  const syncNow = async () => {
    saveCode();
    const next = code.trim().toUpperCase();
    setChecking(true);
    try {
      const response = await callHabitWall((input, init) => fetch(input, init), '/ping', next);
      if (!response.ok)
        await chrome.storage.local.set({
          [HABIT_WALL_STATUS]: { error: syncError(response.status) },
        });
      else await chrome.storage.local.set({ [HABIT_WALL_NOW]: Date.now() });
    } catch (e) {
      await chrome.storage.local.set({ [HABIT_WALL_STATUS]: { error: syncError(failure(e)) } });
    } finally {
      setChecking(false);
    }
  };
  const time = status.at
    ? new Date(status.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : undefined;

  return (
    <SettingOption
      id="settings-habit-wall"
      label={t('Sync with Habit Wall')}
      summary={t(
        'Keeps tasks and habits the same here and in Habit Wall, the desktop app for Windows. It connects only to this computer; nothing goes online.',
      )}
      control={
        <Switch
          id="settings-habit-wall"
          checked={sync.enabled}
          onCheckedChange={(value) => void toggle(value)}
        />
      }
    >
      {sync.enabled && (
        <div className="space-y-1.5">
          <label htmlFor="settings-habit-wall-code" className="text-[11px] text-muted-foreground">
            {t('Pairing code from Habit Wall → Settings → Side Buddy sync')}
          </label>
          <div className="flex items-center gap-1.5">
            <Input
              id="settings-habit-wall-code"
              value={code}
              spellCheck={false}
              autoComplete="off"
              className="h-8 font-mono text-xs uppercase"
              onChange={(e) => setCode(e.target.value)}
              onBlur={saveCode}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveCode();
              }}
            />
            <Button
              variant="outline"
              size="sm"
              className="h-8 shrink-0 text-xs"
              disabled={checking || !code.trim()}
              onClick={() => void syncNow()}
            >
              {checking ? t('Checking…') : t('Sync now')}
            </Button>
          </div>
          <p
            className={
              status.error && sync.code
                ? 'text-[11px] leading-snug text-destructive-text'
                : 'text-[11px] leading-snug text-muted-foreground'
            }
            role="status"
          >
            {!sync.code
              ? t('Paste the code to start syncing.')
              : status.error
                ? t(status.error)
                : time
                  ? t('Last synced at {0}. Syncs every minute and after each change.', [time])
                  : t('Connecting to Habit Wall…')}
          </p>
          <div className="flex items-start justify-between gap-3 pt-1.5">
            <div className="min-w-0">
              <label htmlFor="settings-habit-wall-mute" className="text-xs font-medium">
                {t('Leave reminders to Habit Wall')}
              </label>
              <p className="text-[11px] leading-snug text-muted-foreground">
                {t(
                  'Side Buddy shows no task or habit notifications while sync is on, since Habit Wall shows them on Windows.',
                )}
              </p>
            </div>
            <Switch
              id="settings-habit-wall-mute"
              checked={sync.muteReminders}
              onCheckedChange={(muteReminders) =>
                void setHabitWallSync({ ...sync, muteReminders }).catch(() =>
                  setError('Could not change Tasks. Please try again.'),
                )
              }
            />
          </div>
        </div>
      )}
    </SettingOption>
  );
}
